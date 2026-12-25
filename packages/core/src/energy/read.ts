/**
 * core/energy/read.ts — what E4 needs for a range of days, and nothing more
 * (dossiers/targets.md §4; Neon bills the bytes): each done meal's kcal
 * (only the `kcal` line values), whether it was an estimate, the closed
 * days, the weigh-ins with what was said about them, steps and time on
 * one's feet, the sessions with their sets and their exercises' patterns,
 * and the body in the settings. Everything `ownedBy` the owner.
 */
import { and, gte, inArray, lte } from "drizzle-orm";
import { SEAL } from "../band/said";
import { sleepRead, stepsRead } from "../band/which";
import type { Db } from "../db/db";
import { isPartial } from "../day/closure";
import { roughIn } from "../day/rough";
import { decisions, settings } from "../db/schema";
import { CARDIO_MET } from "../engines/expenditure";
import { EATEN_KINDS, isEaten } from "../kinds";
import { addDays, daysBetween, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { remembers } from "../db/kept";
import { entryRows, type Narrow } from "../read/rows";
import { daysByWeek } from "../read/weeks";
import type { Whole } from "../read/whole";
import { placed } from "../training/history";
import type { Body } from "../day/read";
import type { RoughDay } from "../engines/body";

export type EnergyRows = {
  /** `at`: its hour, when it has one — a part of «kcal mangiate» by the hour (OBJ-80). */
  meals: {
    day: IsoDate;
    kcal: number;
    estimated: boolean;
    /** A rough food that does not say its kcal: `kcal` is a floor, never 0 known (FD-06, W-56). */
    atLeast?: true;
    at?: Date | null;
    /** Its grams of each macro (digest by macro, Q-190); absent where a line has none. */
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
  }[];
  /** Days closed as «ho segnato tutto»; `partial`: closed as «manca qualcosa» (E4 filter.ts). */
  closed: IsoDate[];
  partial: IsoDate[];
  /** Days not closed whole whose food was said roughly (BD-46); absent with none. */
  rough?: ReadonlyMap<IsoDate, RoughDay>;
  weighIns: {
    day: IsoDate;
    at: Date | null;
    kg: number;
    fasted: boolean | null;
    afterToilet: boolean | null;
    afterTraining: boolean | null;
  }[];
  /** Each a reading of the day's count (BD-40): several a day, `at` its hour when it has one; a
   * device's day as `stepsRead` gives it, one an hour. */
  steps: {
    day: IsoDate;
    steps: number | null;
    level: string | null;
    onFeetH?: number | null;
    at?: Date | null;
  }[];
  /** Tragitti (BD-43): spans, with their part on foot. */
  trips?: {
    id: string;
    day: IsoDate;
    start: Date | null;
    end: Date | null;
    mode: string | null;
    walkingM: number | null;
  }[];
  /**
   * Sleep and naps as spans (filed on the wake's day; the night after `to` read too): the base
   * runs at its night rate inside them, and no step is placed in them (Q-190).
   */
  sleeps?: { day: IsoDate; start: Date | null; end: Date | null }[];
  sessions: {
    id: string;
    day: IsoDate;
    minutes: number | null;
    start?: Date | null;
    end?: Date | null;
    exercises: {
      pattern: string | null;
      /** An activity (catalog kind «cardio» or a cardio pattern): costs a MET band over its minutes. */
      cardio: boolean;
      /** Its timed minutes (the sets' durations), when it has any. */
      cardioMin: number | null;
      /** Its distance, m (the sets' sum): walking and running go by ACSM. */
      cardioM?: number | null;
      inclinePct?: number | null;
      sets: {
        reps: number;
        kg: number;
        rir: number | null;
        start: number | null;
        end: number | null;
      }[];
    }[];
  }[];
  profile: { sex: "male" | "female"; birthYear: number; heightCm: number } | null;
};

const n = (v: string | null | undefined) => (v == null ? null : Number(v));
const STEPS = "steps";
/** The steps kind: its burn is the day's, keyed by the kind (BD-40). */
export const isStepsKind = (key: string) => key === STEPS;
const TRIP = "trip";
const SLEEPS = ["sleep", "nap"] as const;
const MOVED = [STEPS, TRIP, ...SLEEPS] as const;
const MOVED_FIELDS = ["steps", "level", "onFeetH", "mode", "walkingM", SEAL] as const;
const WEIGH_IN = "weigh_in";
const WEIGH_FIELDS = ["weightKg", "fasted", "afterToilet", "afterTraining"] as const;

/** A row's values, its numbers then its words and yes / no (the door's rows: `read/rows.ts`,
 * PAT-114; slice 3c), keyed by field: each part reads only its own fields from it. */
type Valued = {
  id: string;
  values: Record<string, string>;
  plain: Record<string, string | boolean>;
};
function withValues<R extends Valued>(rows: readonly R[]) {
  return rows.map(({ values, plain, ...r }) => {
    const m = new Map<string, Value>();
    for (const [field, num] of Object.entries(values))
      m.set(field, { entryId: r.id, field, num, text: null, bool: null });
    for (const [field, v] of Object.entries(plain))
      m.set(field, {
        entryId: r.id,
        field,
        num: null,
        text: typeof v === "string" ? v : null,
        bool: typeof v === "boolean" ? v : null,
      });
    return { ...r, values: m };
  });
}
type Value = {
  entryId: string;
  field: string;
  num: string | null;
  text: string | null;
  bool: boolean | null;
};

const MEAL_FIELDS = ["kcal", "protein", "carbs", "fat"] as const;

/** The done meals' energy and macros, from the door's rows of `EATEN_KINDS` (an «assunzione»,
 * coffee or creatine, counts with the meals: capture.md §4) with their lines' `MEAL_FIELDS`. */
function mealsOf(
  meals: readonly Narrow<
    "day" | "startAt" | "confidence" | "values" | "lines",
    "quantity" | "values"
  >[],
): EnergyRows["meals"] {
  return meals.map((m) => {
    // per 100 g, by line and field; a meal's total by field, null where no line has it
    const total = new Map<string, number>();
    for (const l of m.lines)
      for (const f of MEAL_FIELDS) {
        const v = l.values[f];
        if (v === undefined) continue;
        total.set(f, (total.get(f) ?? 0) + (Number(v) * Number(l.quantity)) / 100);
      }
    const servings = n(m.values["servings"]) ?? 1;
    const of = (f: (typeof MEAL_FIELDS)[number]) => {
      const v = total.get(f);
      return v === undefined ? null : v * servings;
    };
    return {
      day: m.day,
      kcal: of("kcal") ?? 0,
      // A meal typed as an estimate (v1's «stima»: confidence 0.6), not weighed.
      estimated: Number(m.confidence) < 1,
      ...(Number(m.confidence) < 1 && m.lines.some((l) => l.values["kcal"] === undefined)
        ? { atLeast: true as const }
        : {}),
      at: m.startAt,
      protein: of("protein"),
      carbs: of("carbs"),
      fat: of("fat"),
    };
  });
}

/** A set's keys a session's cost reads (`priceSession`): its effort, its clock, its cardio. */
const SESSION_SET_KEYS = [
  "warmup",
  "reps",
  "loadKg",
  "rir",
  "durationS",
  "distanceM",
  "inclinePct",
  "startedAt",
  "endedAt",
] as const;

/**
 * The done sessions of the range, each its exercises (any day and status) and their sets, in
 * the session's own order (Q-609 (a)): sets by their place, exercises by `placed`'s rule (as
 * `readTrainingHistory`) — `sessionCost` counts the rests between one set and the next. The
 * door's rows (`read/rows.ts`, PAT-114), one statement.
 */
export async function readSessions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["sessions"]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: ["session"],
    children: ["session_exercise"],
    frame: { from, to },
    fields: SESSION_FIELDS,
    only: { status: ["done"] },
    sets: SESSION_SET_KEYS,
    things: SESSION_THINGS,
    blocks: true,
    columns: [
      "id",
      "day",
      "startAt",
      "endAt",
      "parentId",
      "itemId",
      "createdAt",
      "values",
      "sets",
      "things",
    ],
  });
  return sessionsOf(rows);
}

const SESSION_FIELDS = ["durationMin", "position"] as const;
const SESSION_TYPES = ["session", "session_exercise"] as const;
const SESSION_THINGS = ["pattern", "kind"] as const;
type SessionRow = Narrow<
  | "id"
  | "day"
  | "startAt"
  | "endAt"
  | "parentId"
  | "createdAt"
  | "values"
  | "sets"
  | "things",
  never
>;

/** The sessions and their exercises from the door's rows (`readSessions`' spec). */
function sessionsOf(rows: readonly SessionRow[]): EnergyRows["sessions"] {
  // a session has no parent; its exercises have it
  const kids = placed(
    rows.filter((r) => r.parentId !== null),
    (c) => n(c.values["position"]) ?? undefined,
  );
  const exercisesOf = new Map<string, typeof kids>();
  for (const c of kids)
    exercisesOf.set(c.parentId!, [...(exercisesOf.get(c.parentId!) ?? []), c]);
  return rows
    .filter((s) => s.parentId === null)
    .map((s) => {
      const span =
        s.startAt && s.endAt ? (s.endAt.getTime() - s.startAt.getTime()) / 60_000 : null;
      return {
        id: s.id,
        day: s.day,
        minutes: n(s.values["durationMin"]) ?? span,
        start: s.startAt,
        end: s.endAt,
        exercises: (exercisesOf.get(s.id) ?? [])
          .sort((a, b) => a.position - b.position)
          .map((c) => {
            const pattern = c.things["pattern"] || null;
            const own = c.sets.filter((x) => !x.warmup);
            const timed = own.reduce((a, x) => a + (x.durationS ?? 0), 0);
            const metres = own.reduce((a, x) => a + (n(x.distanceM) ?? 0), 0);
            const incline = own.map((x) => n(x.inclinePct)).find((x) => x != null);
            return {
              pattern,
              cardio:
                c.things["kind"] === "cardio" ||
                (pattern !== null && pattern in CARDIO_MET),
              cardioMin: timed > 0 ? timed / 60 : null,
              cardioM: metres > 0 ? metres : null,
              inclinePct: incline ?? null,
              sets: own
                .filter((x) => (x.reps ?? 0) > 0)
                .map((x) => ({
                  reps: x.reps!,
                  kg: Number(x.loadKg ?? 0),
                  rir: x.rir ?? null,
                  start: x.startedAt?.getTime() ?? null,
                  end: x.endedAt?.getTime() ?? null,
                })),
            };
          }),
      };
    });
}

type Eaten = Parameters<typeof mealsOf>[0][number];
type Other = Narrow<
  "id" | "kind" | "day" | "startAt" | "endAt" | "values" | "plain",
  never
>;
/** The rows a range's energy is made of; the order (day · start · id, Q-608 (a)) is each part's. */
type Parts = {
  eaten: readonly Eaten[];
  /** Weigh-ins, steps, tragitti and sleep. */
  others: readonly Other[];
  sessions: EnergyRows["sessions"];
};
/** `end`: the day after `to`, where its night is filed. */
type Span = { from: IsoDate; to: IsoDate; end: IsoDate };

/** Two requests to the door (PAT-114, Q-602 (a); slice 5a): the meals, and every other part in
 * one, each part filtered back to its types and its end day by `readEnergyRows`. */
async function partsAsked(db: Db, owner: Owner, { from, to, end }: Span): Promise<Parts> {
  const [{ entries: eaten }, { entries: rows }] = await Promise.all([
    entryRows(db, owner, {
      types: EATEN_KINDS,
      frame: { from, to },
      fields: ["servings"],
      only: { status: ["done"] },
      lines: { fields: MEAL_FIELDS, columns: ["quantity", "values"] },
      columns: ["day", "startAt", "confidence", "values", "lines"],
    }),
    // weigh-ins, steps, tragitti, sleep and sessions in one request (PRD-31: the page's reads
    // have a ceiling; the meals apart: with them the 56 days of a week read 2–3 ms slower)
    entryRows(db, owner, {
      types: [WEIGH_IN, ...MOVED, "session"],
      children: ["session_exercise"],
      frame: { from, to },
      // the night after `to` is filed on the next day
      also: { types: SLEEPS, frame: { from: end, to: end }, status: ["done"] },
      fields: [...WEIGH_FIELDS, ...MOVED_FIELDS, ...SESSION_FIELDS],
      plain: [...WEIGH_FIELDS, ...MOVED_FIELDS],
      only: { status: ["done"] },
      sets: SESSION_SET_KEYS,
      things: SESSION_THINGS,
      // each part's own: no weigh-in's sets, no session's words
      for: { plain: [WEIGH_IN, ...MOVED], sets: SESSION_TYPES, things: SESSION_TYPES },
      columns: [
        "id",
        "kind",
        "day",
        "startAt",
        "endAt",
        "parentId",
        "createdAt",
        "values",
        "plain",
        "sets",
        "things",
      ],
    }),
  ]);
  // the sessions of the frame and their exercises, any day (`children`: read by their parent)
  const sessions = sessionsOf(
    rows.filter((r) => (SESSION_TYPES as readonly string[]).includes(r.kind)),
  );
  return { eaten, others: rows, sessions };
}

/** Under so many days a device takes the parts from its weeks read whole. */
const SHORT = 28;
const MOVED_TYPES: readonly string[] = [WEIGH_IN, ...MOVED];
const OTHER_FIELDS: readonly string[] = [...WEIGH_FIELDS, ...MOVED_FIELDS];
/**
 * The same parts on a device that remembers (W-237 A1): Oggi has read those weeks whole for its
 * rows, so they are taken from them, by the conditions of `partsAsked`: the types, done, the
 * days; a number as the database's text, a word or a yes / no as itself. The sessions, whose
 * things' words an entry whole has not, are the statement their week's costs ask.
 */
async function partsOfWeeks(
  db: Db,
  owner: Owner,
  { from, to, end }: Span,
): Promise<Parts> {
  const { entries: rows } = await entryRows(db, owner, {
    types: "all",
    frame: { from, to: end },
    fields: [],
    columns: ["whole"],
  });
  const done = rows.map((r) => r.whole).filter((w) => w.entry.status === "done");
  const numbers = (w: Whole, fields: readonly string[]) =>
    Object.fromEntries(
      w.values.flatMap((v) =>
        v.num !== null && fields.includes(v.field) ? [[v.field, v.num]] : [],
      ),
    );
  const said = (w: Whole) =>
    Object.fromEntries(
      w.values.flatMap((v) => {
        const x = v.text ?? v.bool;
        return x !== null && OTHER_FIELDS.includes(v.field) ? [[v.field, x]] : [];
      }),
    );
  const per100 = (l: Whole["lines"][number]) =>
    Object.fromEntries(
      l.values.flatMap((v) =>
        (MEAL_FIELDS as readonly string[]).includes(v.field) ? [[v.field, v.num]] : [],
      ),
    );
  return {
    eaten: done
      .filter((w) => isEaten(w.entry.kind) && w.entry.day <= to)
      .map((w) => ({
        day: w.entry.day,
        startAt: w.entry.startAt,
        confidence: w.entry.confidence,
        values: numbers(w, ["servings"]),
        lines: w.lines.map((l) => ({ quantity: l.quantity, values: per100(l) })),
      })),
    others: done
      .filter((w) => MOVED_TYPES.includes(w.entry.kind))
      .map((w) => ({
        id: w.entry.id,
        kind: w.entry.kind,
        day: w.entry.day,
        startAt: w.entry.startAt,
        endAt: w.entry.endAt,
        values: numbers(w, OTHER_FIELDS),
        plain: said(w),
      })),
    sessions: await readSessions(db, owner, from, to),
  };
}

export async function readEnergyRows(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  // his body as the page's clock row read it (`readClock`): no second read (PRD-31; 5e)
  body?: Body,
): Promise<EnergyRows> {
  const end = addDays(to, 1);
  const closures = (days: { from: IsoDate; to: IsoDate }) =>
    db
      .select({ kind: decisions.kind, day: decisions.day, payload: decisions.payload })
      .from(decisions)
      .where(
        and(
          ownedBy(decisions, owner),
          inArray(decisions.kind, ["day_closed", "day_rough"]),
          gte(decisions.day, days.from),
          lte(decisions.day, days.to),
        ),
      );
  const parts = async () =>
    remembers(db) && daysBetween(from, to) < SHORT
      ? partsOfWeeks(db, owner, { from, to, end })
      : partsAsked(db, owner, { from, to, end });
  const [{ eaten, others, sessions }, said, profile] = await Promise.all([
    parts(),
    daysByWeek(db, owner, "closures", { from, to }, closures, "blocks"),
    body
      ? [body]
      : db
          .select({
            sex: settings.sex,
            birthYear: settings.birthYear,
            heightCm: settings.heightCm,
          })
          .from(settings)
          .where(ownedBy(settings, owner))
          .limit(1),
  ]);
  const of = (types: readonly string[], last: IsoDate) =>
    others.filter((r) => types.includes(r.kind) && r.day <= last);
  const meals = mealsOf(eaten);
  const weighIns = withValues(of([WEIGH_IN], to));
  // steps, tragitti and sleep (PRD-31: the page's reads have a ceiling)
  const moved = withValues(of(MOVED, end));
  const p = profile[0];
  const closed = said.filter((c) => c.kind === "day_closed");
  const rough = roughIn(said);
  const steps = moved.filter((m) => m.kind === STEPS && m.day <= to);
  const trips = moved.filter((m) => m.kind === TRIP && m.day <= to);
  const sleeps = moved.filter((m) => (SLEEPS as readonly string[]).includes(m.kind));
  return {
    meals,
    closed: closed.filter((c) => !isPartial(c.payload)).map((c) => c.day),
    partial: closed.filter((c) => isPartial(c.payload)).map((c) => c.day),
    ...(rough.size ? { rough } : {}),
    weighIns: weighIns.flatMap((w) => {
      const kg = n(w.values.get("weightKg")?.num);
      return kg === null
        ? []
        : [
            {
              day: w.day,
              at: w.startAt,
              kg,
              fasted: w.values.get("fasted")?.bool ?? null,
              afterToilet: w.values.get("afterToilet")?.bool ?? null,
              afterTraining: w.values.get("afterTraining")?.bool ?? null,
            },
          ];
    }),
    steps: stepsRead(
      steps.map((s) => {
        const band = s.values.get(SEAL)?.text;
        return {
          day: s.day,
          steps: n(s.values.get("steps")?.num),
          level: s.values.get("level")?.text ?? null,
          onFeetH: n(s.values.get("onFeetH")?.num),
          at: s.startAt,
          ...(band ? { band } : {}),
        };
      }),
      // the hours on feet are the row's, said once
      ({ day }, r) => ({ day, ...r, level: null, onFeetH: null }),
    ).map(({ band: _band, ...s }) => s),
    trips: trips.map((t) => ({
      id: t.id,
      day: t.day,
      start: t.startAt,
      end: t.endAt,
      mode: t.values.get("mode")?.text ?? null,
      walkingM: n(t.values.get("walkingM")?.num),
    })),
    sleeps: sleepPieces(sleeps),
    sessions,
    profile:
      p && p.sex && p.birthYear && p.heightCm
        ? { sex: p.sex, birthYear: p.birthYear, heightCm: Number(p.heightCm) }
        : null,
  };
}

/** The sleep rows read, typed against the band's (`sleepRead`); one with an end missing stays. */
function sleepPieces(
  rows: readonly {
    day: IsoDate;
    startAt: Date | null;
    endAt: Date | null;
    values: Map<string, Value>;
  }[],
): NonNullable<EnergyRows["sleeps"]> {
  const all = rows.map((s) => ({
    day: s.day,
    start: s.startAt,
    end: s.endAt,
    band: s.values.get(SEAL)?.text,
  }));
  const spans = all.filter(
    (s): s is typeof s & { start: Date; end: Date } => !!s.start && !!s.end,
  );
  const read = new Set<object>(sleepRead(spans));
  return all.flatMap((s) =>
    s.start && s.end && !read.has(s) ? [] : [{ day: s.day, start: s.start, end: s.end }],
  );
}
