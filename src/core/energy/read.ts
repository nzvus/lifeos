/**
 * core/energy/read.ts — what E4 needs for a range of days, and nothing more
 * (dossiers/targets.md §4; Neon bills the bytes): each done meal's kcal
 * (only the `kcal` line values), whether it was an estimate, the closed
 * days, the weigh-ins with what was said about them, steps and time on
 * one's feet, the sessions with their sets and their exercises' patterns,
 * and the body in the settings. Everything `ownedBy` the owner.
 */
import { and, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogValues,
  decisions,
  entries,
  entryLines,
  entryValues,
  settings,
  trainingSets,
} from "../db/schema";
import { CARDIO_MET } from "../engines/expenditure";
import { EATEN_KINDS } from "../kinds";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { lineValues } from "../entries/line-values";

export type EnergyRows = {
  /** `at`: its hour, when it has one — a part of «kcal mangiate» by the hour (OBJ-80). */
  meals: {
    day: IsoDate;
    kcal: number;
    estimated: boolean;
    at?: Date | null;
    /** Its grams of each macro (digerire by macro, Q-190); absent where a line has none. */
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
  }[];
  /** Days closed as «ho segnato tutto»; `partial`: closed as «manca qualcosa» (E4 filter.ts). */
  closed: IsoDate[];
  partial: IsoDate[];
  weighIns: {
    day: IsoDate;
    at: Date | null;
    kg: number;
    fasted: boolean | null;
    afterToilet: boolean | null;
    afterTraining: boolean | null;
  }[];
  /** Each a reading of the phone's count (BD-40): several a day, `at` its hour when he gave one. */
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
/** The passi kind: its burn is the day's, keyed by the kind (BD-40). */
export const isStepsKind = (key: string) => key === STEPS;
const TRIP = "trip";
const SLEEPS = ["sleep", "nap"] as const;

/** The done entries of a kind (or of several, in one read) in the range, with the values of the fields asked. */
async function doneWithValues(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
) {
  const rows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      day: entries.day,
      startAt: entries.startAt,
      endAt: entries.endAt,
      confidence: entries.confidence,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        typeof kind === "string"
          ? eq(entries.kind, kind)
          : inArray(entries.kind, [...kind]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    );
  const ids = rows.map((r) => r.id);
  const values = ids.length
    ? await db
        .select({
          entryId: entryValues.entryId,
          field: entryValues.field,
          num: entryValues.num,
          text: entryValues.text,
          bool: entryValues.bool,
        })
        .from(entryValues)
        .where(
          and(
            ownedBy(entryValues, owner),
            inArray(entryValues.entryId, ids),
            inArray(entryValues.field, [...fields]),
          ),
        )
    : [];
  const byEntry = new Map<string, Map<string, (typeof values)[number]>>();
  for (const v of values) {
    const m = byEntry.get(v.entryId) ?? new Map();
    m.set(v.field, v);
    byEntry.set(v.entryId, m);
  }
  return rows.map((r) => ({ ...r, values: byEntry.get(r.id) ?? new Map() }));
}

const MEAL_FIELDS = ["kcal", "protein", "carbs", "fat"] as const;

async function readMeals(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["meals"]> {
  // An «assunzione» (coffee, creatine) counts with the meals (capture.md §4).
  const meals = (
    await Promise.all(
      EATEN_KINDS.map((k) => doneWithValues(db, owner, k, ["servings"], from, to)),
    )
  ).flat();
  if (meals.length === 0) return [];
  const lines = await db
    .select({
      id: entryLines.id,
      entryId: entryLines.entryId,
      quantity: entryLines.quantity,
    })
    .from(entryLines)
    .where(
      and(
        ownedBy(entryLines, owner),
        inArray(
          entryLines.entryId,
          meals.map((m) => m.id),
        ),
      ),
    );
  const values = await lineValues(
    db,
    owner,
    lines.map((l) => l.id),
    MEAL_FIELDS,
  );
  // per 100 g, by line and field; a meal's total by field, null where no line has it
  const per100 = new Map(values.map((v) => [v.lineId + " " + v.field, Number(v.num)]));
  const total = new Map<string, number>();
  for (const l of lines)
    for (const f of MEAL_FIELDS) {
      const v = per100.get(l.id + " " + f);
      if (v === undefined) continue;
      const key = l.entryId + " " + f;
      total.set(key, (total.get(key) ?? 0) + (v * Number(l.quantity)) / 100);
    }
  return meals.map((m) => {
    const servings = n(m.values.get("servings")?.num) ?? 1;
    const of = (f: (typeof MEAL_FIELDS)[number]) => {
      const v = total.get(m.id + " " + f);
      return v === undefined ? null : v * servings;
    };
    return {
      day: m.day,
      kcal: of("kcal") ?? 0,
      // A meal typed as an estimate (v1's «stima»: confidence 0.6), not weighed.
      estimated: Number(m.confidence) < 1,
      at: m.startAt,
      protein: of("protein"),
      carbs: of("carbs"),
      fat: of("fat"),
    };
  });
}

export async function readSessions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["sessions"]> {
  const sessions = await doneWithValues(db, owner, "session", ["durationMin"], from, to);
  if (sessions.length === 0) return [];
  const children = await db
    .select({ id: entries.id, parentId: entries.parentId, itemId: entries.itemId })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        inArray(
          entries.parentId,
          sessions.map((s) => s.id),
        ),
      ),
    );
  const itemIds = [...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : [])))];
  const [sets, patterns] = await Promise.all([
    children.length
      ? db
          .select({
            entryId: trainingSets.entryId,
            reps: trainingSets.reps,
            loadKg: trainingSets.loadKg,
            rir: trainingSets.rir,
            warmup: trainingSets.warmup,
            durationS: trainingSets.durationS,
            distanceM: trainingSets.distanceM,
            inclinePct: trainingSets.inclinePct,
            startedAt: trainingSets.startedAt,
            endedAt: trainingSets.endedAt,
          })
          .from(trainingSets)
          .where(
            and(
              ownedBy(trainingSets, owner),
              inArray(
                trainingSets.entryId,
                children.map((c) => c.id),
              ),
            ),
          )
      : [],
    itemIds.length
      ? db
          .select({
            itemId: catalogValues.itemId,
            field: catalogValues.field,
            text: catalogValues.text,
          })
          .from(catalogValues)
          .where(
            and(
              ownedBy(catalogValues, owner),
              inArray(catalogValues.field, ["pattern", "kind"]),
              inArray(catalogValues.itemId, itemIds),
            ),
          )
      : [],
  ]);
  const valueOf = (field: string) =>
    new Map(patterns.filter((p) => p.field === field).map((p) => [p.itemId, p.text]));
  const patternOf = valueOf("pattern");
  const kindOf = valueOf("kind");
  return sessions.map((s) => {
    const span =
      s.startAt && s.endAt ? (s.endAt.getTime() - s.startAt.getTime()) / 60_000 : null;
    return {
      id: s.id,
      day: s.day,
      minutes: n(s.values.get("durationMin")?.num) ?? span,
      start: s.startAt,
      end: s.endAt,
      exercises: children
        .filter((c) => c.parentId === s.id)
        .map((c) => {
          const pattern = (c.itemId && patternOf.get(c.itemId)) || null;
          const timed = sets
            .filter((x) => x.entryId === c.id && !x.warmup)
            .reduce((a, x) => a + (x.durationS ?? 0), 0);
          const own = sets.filter((x) => x.entryId === c.id && !x.warmup);
          const metres = own.reduce((a, x) => a + (n(x.distanceM) ?? 0), 0);
          const incline = own.map((x) => n(x.inclinePct)).find((x) => x != null);
          return {
            pattern,
            cardio:
              (c.itemId !== null && kindOf.get(c.itemId) === "cardio") ||
              (pattern !== null && pattern in CARDIO_MET),
            cardioMin: timed > 0 ? timed / 60 : null,
            cardioM: metres > 0 ? metres : null,
            inclinePct: incline ?? null,
            sets: sets
              .filter((x) => x.entryId === c.id && !x.warmup && (x.reps ?? 0) > 0)
              .map((x) => ({
                reps: x.reps!,
                kg: Number(x.loadKg ?? 0),
                rir: x.rir,
                start: x.startedAt?.getTime() ?? null,
                end: x.endedAt?.getTime() ?? null,
              })),
          };
        }),
    };
  });
}

export async function readEnergyRows(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows> {
  const [meals, closed, weighIns, moved, sessions, profile] = await Promise.all([
    readMeals(db, owner, from, to),
    db
      .select({ day: decisions.day, payload: decisions.payload })
      .from(decisions)
      .where(
        and(
          ownedBy(decisions, owner),
          eq(decisions.kind, "day_closed"),
          gte(decisions.day, from),
          lte(decisions.day, to),
        ),
      ),
    doneWithValues(
      db,
      owner,
      "weigh_in",
      ["weightKg", "fasted", "afterToilet", "afterTraining"],
      from,
      to,
    ),
    // passi, tragitti and sleep in one read (PRD-31: the page's reads have a ceiling); the
    // night after `to` is filed on the next day
    doneWithValues(
      db,
      owner,
      [STEPS, TRIP, ...SLEEPS],
      ["steps", "level", "onFeetH", "mode", "walkingM"],
      from,
      addDays(to, 1),
    ),
    readSessions(db, owner, from, to),
    db
      .select({
        sex: settings.sex,
        birthYear: settings.birthYear,
        heightCm: settings.heightCm,
      })
      .from(settings)
      .where(ownedBy(settings, owner))
      .limit(1),
  ]);
  const p = profile[0];
  const steps = moved.filter((m) => m.kind === STEPS && m.day <= to);
  const trips = moved.filter((m) => m.kind === TRIP && m.day <= to);
  const sleeps = moved.filter((m) => (SLEEPS as readonly string[]).includes(m.kind));
  return {
    meals,
    closed: closed.filter((c) => !isPartial(c.payload)).map((c) => c.day),
    partial: closed.filter((c) => isPartial(c.payload)).map((c) => c.day),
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
    steps: steps.map((s) => ({
      day: s.day,
      steps: n(s.values.get("steps")?.num),
      level: s.values.get("level")?.text ?? null,
      onFeetH: n(s.values.get("onFeetH")?.num),
      at: s.startAt,
    })),
    trips: trips.map((t) => ({
      id: t.id,
      day: t.day,
      start: t.startAt,
      end: t.endAt,
      mode: t.values.get("mode")?.text ?? null,
      walkingM: n(t.values.get("walkingM")?.num),
    })),
    sleeps: sleeps.map((s) => ({ day: s.day, start: s.startAt, end: s.endAt })),
    sessions,
    profile:
      p && p.sex && p.birthYear && p.heightCm
        ? { sex: p.sex, birthYear: p.birthYear, heightCm: Number(p.heightCm) }
        : null,
  };
}

/** A closure's state (v1's «complete»/«partial»; none means complete). */
const isPartial = (p: unknown) =>
  typeof p === "object" && p !== null && (p as { state?: unknown }).state === "partial";
