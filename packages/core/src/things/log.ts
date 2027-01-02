/**
 * core/things/log.ts — one verb to log any thing (PAT-60 «one way, for every type»; Q-264 (a),
 * his W-57; Q-178 (a): each kind logged in one tap before its form goes). A pick becomes an entry
 * at once — done now, or at the minute of the spot it came from (MOD-15 decides done or
 * planned) — with what he usually takes (MOD-51, PAT-107), or the amount he typed. Its undo is
 * the rows it wrote (PAT-21, Q-544 (a): «Annulla» reverts them). Before it, each type had its own server action
 * (`addWater`, `logIntake`, …: proposal §12).
 *
 * Built so far: a kind logged by itself (water, weight, steps: what `repeated` says of the last
 * one, never a measure or an answer of another moment, MOD-12; the amount on its main number), an intake (its dose), a food alone (a meal of one line at his «Di solito»),
 * a meal saved (its lines at their saved amounts, the amount its porzioni; a saved estimate
 * its totals), a route (its trip, or its run: `tripNow`'s rule, ACT-18, TRAIN-37).
 * A count that runs through the day (steps, ACT-19) is a reading: the amount is the count now,
 * and a second reading at the same minute replaces the first (`was`: what it held).
 * A kind that spans time (sleep, pisolino, attività…; Q-508 (a)) is logged again as the last
 * one: the same clock times, ending on the day shown and never after now; never logged, it
 * starts at the spot with no end yet. A number never logged is left empty, typed on its «—»
 * tile in the box (Q-509 (a)); only a required one still asks first.
 * Not here: a routine now (the gym's start, until its redo, W-34; later today it is planned,
 * W-283; on a day gone it is done with no hour, W-219), an esercizio on a day gone (it is its serie,
 * and none is said), a planned ticked (its status, not a new entry).
 * What only the user can measure or say (`saidThen`), planned or by its blocco's ring, is its hour
 * alone: the number is asked when it is done, never the last one said again (W-283, MOD-12).
 * A day to come (Q-438 (a), Q-440 (a)): every thing is saved planned at the spot's time (none:
 * no time, MOD-15) — a routine or an exercise too, its session planned, the gym not started;
 * only a count read now (steps) is refused there (`future`).
 */
import { and, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { readTiming } from "../account/timing";
import { DEVICE } from "../band/said";
import { NAP_UNDER_MS } from "../band/which";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { checkEntry, type CheckedLine } from "../entries/check";
import { onceById } from "../entries/once";
import { stateAt } from "../entries/timing";
import { createEntry, readingOf, setEntryNum } from "../entries/write";
import {
  isOffered,
  NEW_LINE_GRAMS,
  usualQty,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "../food/choices";
import type { DishWeight } from "../food/dish-weight";
import { ESTIMATE_CONFIDENCE, recipeLines, mealEstimateLine } from "../food/meal";
import { onUsualBrand } from "../food/usual-brand";
import { everyWay } from "../food/ways";
import { readingTotal } from "../engines/signals";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { logTrip, readRoutes, tripEnd } from "../movement/routes";
import {
  logActivity,
  readExercises,
  readRoutineExercises,
  readRoutines,
  startSession,
} from "../training";
import { runExercise, usualMinutes } from "../training/run";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind, type KindRegistry } from "../kinds";
import { mainField, repeated } from "../kinds/traits";
import { dayMinute } from "../day/timeline";
import { saidThen } from "../plans/repeat-kind";
import type { Undo } from "../verbs";
import type { Change } from "../verbs/writer";

export type LogAsk = {
  /** The thing's key (`core/things`): «item:<id>» or «kind:<key>». */
  key: string;
  day: IsoDate;
  /** The local clock minute of the spot; null: now on today, no hour on a day gone. */
  minute: number | null;
  /**
   * The page was drawn when `day` was today: a tap with no minute is done now, on the day it is
   * now, not on the day the page still shows (a page left open over the night).
   */
  drawnToday?: boolean;
  /** What he typed on its chip or tile (PAT-107); none: what he usually takes. */
  amount?: number;
  /** A running count (steps): so many more than the count shown, or stored since if larger. */
  more?: { by: number; shown: number };
  /** Values the spot fixes, over his last ones: a blocco's defaults (PL-01, its category). */
  given?: Readonly<Record<string, string>>;
  /** The ring of a planned row with no entry yet: done now, what it measures still asked (W-283). */
  ring?: boolean;
};

type LogRefusal = "unknown" | "future" | "needs_value" | "invalid" | "not_yet";

/**
 * Logged: its `undo` the rows it wrote (Q-544 (a): «Annulla» reverts them). `was`: a reading
 * that replaced the one at its minute, what that one held.
 */
export type Logged = (Written & { undo: Undo }) | { ok: false; refused: LogRefusal };
/** `count`: what a running count is now. */
type Written = {
  ok: true;
  id: string;
  kind: string;
  was?: number | null;
  count?: number;
};
type Wrote = Written | { ok: false; refused: LogRefusal };

export type LogContext = {
  clock: DayClock;
  now: Date;
  today: IsoDate;
  /** His foods as the composer reads them (`readFoodChoices`), for an «item:» of food. */
  choices: readonly FoodChoice[];
  /** His meals saved (`readRecipeChoices`), for an «item:» that is one. */
  recipes?: readonly RecipeChoice[];
  kinds?: KindRegistry;
  /**
   * The new entry's id, made by the screen for its tap: an add whose answer was lost is asked
   * again with the same one, and is stored once (`onceById`).
   */
  id?: string;
};

const no = (refused: LogRefusal): Wrote => ({ ok: false, refused });

/**
 * What `fn` wrote through the door is its undo: each verb it calls adds its rows to one list
 * (`call`'s `into`), not Node's async storage, so a device runs it too (PAT-24; change
 * `2026-12-18-acqua-local`, premise 4). The door's `onRun` still tells a server's `recorded`.
 */
async function withUndo(fn: (into: Change[]) => Promise<Wrote>): Promise<Logged> {
  const into: Change[] = [];
  const value = await fn(into);
  return value.ok ? { ...value, undo: into } : value;
}

/** An add tried again after its answer was lost: no undo, the rows are not this ask's. */
const addOnce = (
  db: Db,
  owner: Owner,
  { id: made, ...rest }: LogContext,
  log: (ctx: LogContext) => Promise<Logged>,
): Promise<Logged> =>
  onceById(
    db,
    owner,
    made,
    (id) => log(id ? { ...rest, id } : rest),
    (id, kind) => ({ ok: true, id, kind, undo: [] }),
  );

/** The day a tap is for (`drawnToday`). */
export const tapDay = (
  ask: Pick<LogAsk, "day" | "minute" | "drawnToday">,
  today: IsoDate,
): IsoDate =>
  ask.drawnToday && ask.minute === null && ask.day < today ? today : ask.day;

/** The spot's minute: its own, else now on today, else none (a day gone). */
const spotMinute = (ask: { day: IsoDate; minute: number | null }, ctx: LogContext) =>
  ask.minute !== null
    ? ask.minute
    : ask.day === ctx.today
      ? dayMinute(ctx.now, ask.day, ctx.clock)
      : null;

/** Whether an entry of that day, at that hour, is planned: a day to come, or past the slack (MOD-15). */
const comesLater = async (
  db: Db,
  owner: Owner,
  day: IsoDate,
  startAt: Date | null,
  ctx: LogContext,
) =>
  day > ctx.today ||
  (startAt !== null &&
    stateAt("done", startAt, (await readTiming(db, owner)).slackMin, ctx.now) ===
      "planned");

const numText = (n: number) => String(Math.round(n * 1000) / 1000);

export function logThing(
  db: Db,
  owner: Owner,
  ask: LogAsk,
  ctx: LogContext,
): Promise<Logged> {
  const day = tapDay(ask, ctx.today);
  // the count shown was another day's
  const more = ask.more && day !== ask.day ? { ...ask.more, shown: 0 } : ask.more;
  const now = { ...ask, day, ...(more ? { more } : {}) };
  return addOnce(db, owner, ctx, (c) =>
    withUndo((into) => logOne(db, owner, now, c, into)),
  );
}

async function logOne(
  db: Db,
  owner: Owner,
  ask: LogAsk,
  ctx: LogContext,
  into: Change[],
): Promise<Wrote> {
  if (ask.amount !== undefined && !(Number.isFinite(ask.amount) && ask.amount > 0))
    return no("invalid");
  const kinds = ctx.kinds ?? kindRegistry();
  const startMin = spotMinute(ask, ctx);
  const [what, id] = splitKey(ask.key);
  if (what === "kind") {
    if (!kinds.has(id)) return no("unknown");
    return logKind(db, owner, kinds.get(id), ask, startMin, ctx, into);
  }
  if (what !== "item") return no("unknown");
  const tap = foodTap(id, ctx.choices, ctx.recipes ?? [], ask.amount);
  if (tap === null) {
    const planned = await planTraining(db, owner, id, ask, ctx, into);
    if (planned) return planned;
    const along = await logRoute(db, owner, id, ask, ctx, into);
    return along ?? (await doneTraining(db, owner, id, ask, ctx, into)) ?? no("not_yet");
  }
  if (typeof tap === "string") return no(tap);
  return write(
    db,
    owner,
    kinds.get(tap.kind),
    ask.day,
    startMin,
    tap.values,
    ctx,
    into,
    // a new line starts on the brand · confezione he uses most (Q-302 (a)), a meal's as
    // eaten after its preset preps (Q-410 (a))
    {
      lines: await onUsualBrand(db, owner, ctx.today, tap.lines, ctx.choices, tap.stati),
      of: tap.of,
      weight: tap.weight,
    },
  );
}

/** What one tap on a food or a meal saved writes; null: neither (a route, or unknown). */
type FoodTap = {
  kind: "meal" | "intake";
  values: Record<string, string>;
  lines: CheckedLine[];
  /** A meal's lines's preset preps, by line (Q-410 (a)); the lines here are as weighed. */
  stati?: (readonly string[] | undefined)[];
  /** What the ricetta weighs cooked, once weighed (W-159). */
  weight?: DishWeight;
  of?: { itemId?: string; confidence?: string };
};

/**
 * The lines one tap writes (pure; the verb writes them, the add's row says their kcal, Q-269
 * (a)): an intake at its dose, a food alone a meal of one line at his «Di solito» (never
 * used: 100 g, MOD-51); a meal
 * saved its lines at the amounts saved with it, × the porzioni typed (none: one), a saved
 * estimate its typed totals, one line at the estimate's confidence (FOOD-41). A dish with several
 * ricette: the way `id` names (the dish's own id, its first), so the voce names what he ate.
 */
export function foodTap(
  id: string,
  choices: readonly FoodChoice[],
  recipes: readonly RecipeChoice[],
  amount?: number,
): FoodTap | LogRefusal | null {
  const r = everyWay(recipes).find((x) => x.recipeId === id);
  if (r) {
    const servings = amount === undefined || amount === 1 ? "" : numText(amount);
    if (r.estimate)
      return {
        kind: "meal",
        values: { servings, estimated: "true" },
        lines: [mealEstimateLine(r.name, r.estimate)],
        of: { itemId: r.recipeId, confidence: ESTIMATE_CONFIDENCE },
      };
    // each line on the pack its ingredient names (Q-302 (a)); the rest: `onUsualBrand`
    const recipeRows = recipeLines(r, new Map(choices.map((x) => [x.key, x])));
    if (!recipeRows) return "invalid";
    const guessed = new Set(choices.flatMap((x) => (x.portion?.guess ? [x.foodId] : [])));
    // a stima among its lines makes the voce one too (W-56, MOD-12)
    const mealEstimate = r.parts.some((p) => p.mealEstimate);
    return {
      kind: "meal",
      values: {
        servings,
        ...(mealEstimate ? { estimated: "true" } : {}),
      },
      ...(r.cooked ? { weight: r.cooked } : {}),
      lines: recipeRows.lines,
      ...(recipeRows.stati.some((x) => x) ? { stati: recipeRows.stati } : {}),
      of: {
        itemId: r.recipeId,
        ...(mealEstimate || recipeRows.lines.some((l) => guessed.has(l.itemId))
          ? { confidence: ESTIMATE_CONFIDENCE }
          : {}),
      },
    };
  }
  const c = choices.find((x) => x.key === id && x.foodId === id && isOffered(x));
  if (!c) return null;
  const intake = !!c.intake;
  // a food he never used starts from the type's default (MOD-51's last step): never refused
  const quantity =
    amount ?? (intake ? Number(c.intake!.dose) : (usualQty(c)?.value ?? NEW_LINE_GRAMS));
  if (quantity === undefined || !(quantity > 0)) return "needs_value";
  return {
    kind: intake ? "intake" : "meal",
    values: {},
    lines: [
      {
        itemId: c.foodId,
        productId: null,
        name: c.name,
        quantity: numText(quantity),
        unit: c.unit,
        per100: weighed(c),
      },
    ],
    ...(c.portion?.guess ? { of: { confidence: ESTIMATE_CONFIDENCE } } : {}),
  };
}

/**
 * A routine or an exercise picked on a day to come (Q-440 (a)), or at an hour of today still to
 * come (W-283): its session saved planned at the spot's time (none: no time), the gym not started;
 * null: now, an hour or a day gone (the gym's start, `startThing`), or neither of the two. No
 * slack (MOD-15): a session is never done by its hour, and one asked for later is not one begun.
 */
async function planTraining(
  db: Db,
  owner: Owner,
  id: string,
  ask: LogAsk,
  ctx: LogContext,
  into: Change[],
): Promise<Wrote | null> {
  const startAt = ask.minute === null ? null : instantAt(ask.day, ask.minute, ctx.clock);
  const later = ask.day === ctx.today && startAt !== null && startAt > ctx.now;
  if (ask.day <= ctx.today && !later) return null;
  const exercises = await readExercises(db, owner);
  const routine = (await readRoutines(db, owner, ctx.today, exercises)).find(
    (r) => r.id === id,
  );
  if (!routine && !exercises.some((x) => x.id === id)) return null;
  const entry = await startSession(
    db,
    owner,
    {
      day: ask.day,
      startAt,
      routineId: routine?.id ?? null,
      exerciseIds: routine ? routine.exercises.map((e) => e.exerciseId) : [id],
    },
    into,
    ctx.id,
  );
  return { ok: true, id: entry, kind: "session" };
}

/**
 * A routine put on a day gone (W-219): its session done, with no hour and no serie, for neither is
 * known (PRD-22). It counts as one of the routine's and as its ciclo's turn; nothing is judged on it
 * and no advice moves. Null: any other day, at an hour, or no routine. An esercizio is not here: its
 * session is its serie, everywhere it is counted.
 */
async function doneTraining(
  db: Db,
  owner: Owner,
  id: string,
  ask: LogAsk,
  ctx: LogContext,
  into: Change[],
): Promise<Wrote | null> {
  if (ask.day >= ctx.today || ask.minute !== null) return null;
  const exerciseIds = await readRoutineExercises(db, owner, id);
  if (!exerciseIds.length) return null;
  const entry = await startSession(
    db,
    owner,
    { day: ask.day, startAt: null, routineId: id, exerciseIds, done: true },
    into,
    ctx.id,
  );
  return { ok: true, id: entry, kind: "session" };
}

/**
 * A route: its trip, ending now or lasting from the spot's minute (BD-43); a run's
 * route is a run on it, never a trip too (TRAIN-37, ADR-0060). Null: no route.
 * Later today, or on a day to come, it is planned (MOD-15, Q-440 (a)); with no spot, at this
 * minute of that day, but on a day gone with no hour (`tripEnd`).
 */
async function logRoute(
  db: Db,
  owner: Owner,
  id: string,
  ask: LogAsk,
  ctx: LogContext,
  into: Change[],
): Promise<Wrote | null> {
  const route = (await readRoutes(db, owner, addDays(ctx.today, -90))).find(
    (r) => r.id === id,
  );
  if (!route) return null;
  const run = route.mode === "run" ? await runExercise(db, owner) : undefined;
  const minutes = route.durationMin ?? usualMinutes(!!run);
  const end = tripEnd({
    day: ask.day,
    today: ctx.today,
    at: ask.minute,
    minutes,
    now: ctx.now,
    clock: ctx.clock,
  });
  // MOD-15 as every kind (`createEntry`): the hour it starts at decides; with none it ends now
  const at =
    ask.minute === null || !end ? null : new Date(end.getTime() - minutes * 60_000);
  const status = (await comesLater(db, owner, ask.day, at, ctx)) ? "planned" : "done";
  const entry = run
    ? await logActivity(
        db,
        owner,
        {
          day: ask.day,
          exerciseId: run.id,
          label: run.name,
          end,
          activity: { minutes, km: route.distanceKm, rpe: null },
          routeId: route.id,
          status,
        },
        into,
        ctx.id,
      )
    : await logTrip(db, owner, route, ask.day, end, minutes, status, into, ctx.id);
  const kind = run ? "session" : "trip";
  return { ok: true, id: entry, kind };
}

async function logKind(
  db: Db,
  owner: Owner,
  kind: Kind,
  ask: LogAsk,
  startMin: number | null,
  ctx: LogContext,
  into: Change[],
): Promise<Wrote> {
  // a kind made of lines or children is logged from its things
  if (kind.composite || kind.child) return no("unknown");
  const main = mainField(kind);
  const running = kind.fields.some((f) => f.key === main && f.running);
  // a running count is what he reads now: never on a day to come (Q-440 (a)), never repeated
  if (running && ask.day > ctx.today) return no("future");
  const at = startMin === null ? null : instantAt(ask.day, startMin, ctx.clock);
  const asks =
    saidThen(kind) && (!!ask.ring || (await comesLater(db, owner, ask.day, at, ctx)));
  const last = running || asks ? null : await lastOf(db, owner, kind.key);
  const keep = repeated(kind);
  const values = {
    ...Object.fromEntries(
      Object.entries(last?.values ?? {}).filter(([k]) => keep.includes(k)),
    ),
    ...(ask.given ?? {}),
  };
  if (ask.more) {
    const { by, shown } = ask.more;
    if (!running || !main || !(by > 0) || !(shown >= 0)) return no("invalid");
    const stored = await countOn(db, owner, kind.key, main, ask.day);
    values[main] = numText(Math.max(shown, stored) + by);
  } else if (ask.amount !== undefined) {
    if (!main) return no("invalid");
    values[main] = numText(ask.amount);
  }
  // Q-509 (a): a number never logged stays empty, typed on its tile; a required one asks, a
  // required choice starts on its first state (changed on its tile)
  for (const f of kind.fields) {
    if (asks || !f.required || values[f.key] !== undefined) continue;
    if (f.type !== "choice" || !f.choices?.length) return no("needs_value");
    values[f.key] = f.choices[0]!;
  }
  if (kind.shape !== "interval")
    return write(db, owner, kind, ask.day, startMin, values, ctx, into, { asks });
  const span = spanAgain(last?.span ?? null, ask.day, startMin, ctx);
  if (!span) return no("needs_value");
  return write(db, owner, kind, ask.day, span.start, values, ctx, into, {
    endMin: span.end,
  });
}

/**
 * Q-508 (a): a span again as his last one — its clock times, ending on the day shown, never
 * after now (else ending now, the same length); none before: from the spot, no end yet.
 */
function spanAgain(
  last: { day: IsoDate; startAt: Date; endAt: Date } | null,
  day: IsoDate,
  spot: number | null,
  ctx: Pick<LogContext, "clock" | "now" | "today">,
): { start: number; end: number | null } | null {
  if (!last) return spot === null ? null : { start: spot, end: null };
  const own = dayMinute(last.endAt, last.day, ctx.clock);
  // by the clock, not by the hours slept: the two differ on the night the clock changes; in its
  // repeated hour the clock may read backwards, then the hours
  const byClock = own - dayMinute(last.startAt, last.day, ctx.clock);
  const length =
    byClock > 0
      ? byClock
      : Math.round((last.endAt.getTime() - last.startAt.getTime()) / 60_000);
  const end = day === ctx.today ? Math.min(own, dayMinute(ctx.now, day, ctx.clock)) : own;
  return { start: end - length, end };
}

async function write(
  db: Db,
  owner: Owner,
  kind: Kind,
  day: IsoDate,
  startMin: number | null,
  values: Record<string, string>,
  ctx: LogContext,
  into: Change[],
  {
    lines,
    of,
    weight,
    endMin = null,
    asks = false,
  }: {
    lines?: NonNullable<Parameters<typeof createEntry>[2]["lines"]>;
    of?: { itemId?: string; confidence?: string } | undefined;
    weight?: DishWeight | undefined;
    endMin?: number | null;
    /** What it must have is still to be measured (`checkEntry`). */
    asks?: boolean;
  } = {},
): Promise<Wrote> {
  // MOD-15: at the spot's minute — now or before is done, later today planned (PAT-60); a
  // day to come is planned whole, with or without a time (Q-438 (a))
  const later =
    day > ctx.today ||
    (startMin !== null &&
      day === ctx.today &&
      startMin > dayMinute(ctx.now, day, ctx.clock));
  const checked = checkEntry(
    kind,
    {
      ...{ day, status: later ? "planned" : "done", startMin, endMin, values, note: "" },
      ...{ asks, weight },
    },
    ctx.clock,
    ctx.now,
  );
  if (!checked.ok) return no("invalid");
  const main = mainField(kind);
  if (
    !lines &&
    main &&
    values[main] !== undefined &&
    kind.fields.some((f) => f.key === main && f.running)
  ) {
    // a reading is the count at its minute: a second one at the same minute (or on a day gone,
    // with no minute: the closing one) replaces what that reading held
    // shortcut: such a second reading keeps no id of its own, so its answer lost and «+500»
    // tapped again in that minute counts twice; a mark on the reading when it is seen to happen
    const count = Number(values[main]);
    const same = await readingOf(db, owner, kind.key, day, checked.entry.startAt);
    // the tap tried again within its minute: this reading is its own
    if (same && same === ctx.id) return { ok: true, id: same, kind: kind.key };
    if (same) {
      const was = await setEntryNum(db, owner, same, main, count, into);
      return was === undefined
        ? no("invalid")
        : { ok: true, id: same, kind: kind.key, was, count };
    }
    const id = await createEntry(db, owner, checked.entry, ctx.now, into, ctx.id);
    return { ok: true, id, kind: kind.key, count };
  }
  const id = await createEntry(
    db,
    owner,
    { ...checked.entry, ...(lines ? { lines } : {}), ...(of ?? {}) },
    ctx.now,
    into,
    ctx.id,
  );
  return { ok: true, id, kind: kind.key };
}

/** The day's running count as its readings say it (BD-40), a device's too; 0: none. */
async function countOn(
  db: Db,
  owner: Owner,
  kind: string,
  field: string,
  day: IsoDate,
): Promise<number> {
  const rows = await db
    .select({ at: entries.startAt, num: entryValues.num })
    .from(entries)
    .innerJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.field, field)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        ownedBy(entryValues, owner),
        eq(entries.kind, kind),
        eq(entries.day, day),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
      ),
    );
  const read = rows.flatMap((r) =>
    r.num === null ? [] : [{ at: r.at?.getTime() ?? null, amount: Number(r.num) }],
  );
  return readingTotal(read, []) ?? 0;
}

/**
 * An unknown thing named in the add (FD-92, PAT-60 «an unknown thing becomes a stima object at
 * once»; Q-277 (a)): a meal «stima» at the spot's minute, one line of that name with no value
 * yet (100 g, nothing per 100: unknown, never 0, FOOD-41), at the estimate's confidence. Its box
 * then takes the kcal or its lines.
 */
export function logEstimate(
  db: Db,
  owner: Owner,
  ask: { name: string } & Pick<LogAsk, "day" | "minute" | "drawnToday">,
  ctx: LogContext,
): Promise<Logged> {
  const now = { ...ask, day: tapDay(ask, ctx.today) };
  return addOnce(db, owner, ctx, (c) =>
    withUndo((into) => estimateOne(db, owner, now, c, into)),
  );
}

async function estimateOne(
  db: Db,
  owner: Owner,
  ask: { name: string; day: IsoDate; minute: number | null },
  ctx: LogContext,
  into: Change[],
): Promise<Wrote> {
  const name = ask.name.trim();
  if (!name || name.length > 120) return no("invalid");
  const kinds = ctx.kinds ?? kindRegistry();
  const startMin = spotMinute(ask, ctx);
  return write(
    db,
    owner,
    kinds.get("meal"),
    ask.day,
    startMin,
    { estimated: "true" },
    ctx,
    into,
    {
      lines: [mealEstimateLine(name, {})],
      of: { confidence: ESTIMATE_CONFIDENCE },
    },
  );
}

/**
 * The newest entry first, one order for what a row shows (`readUses`, `lastNumbers`) and what its
 * tap logs again (`lastOf`): the latest by its time, of two in one minute the last made; the id
 * only settles rows made in one go; one with no time is never the newest (W-257).
 */
export const newestFirst = () => [
  sql`${entries.startAt} desc nulls last`,
  desc(entries.createdAt),
  desc(entries.id),
];

/** The last done of a kind: its values as typed text (`repeated`: which a tap takes), a span's times. */
async function lastOf(
  db: Db,
  owner: Owner,
  kind: string,
): Promise<{
  values: Record<string, string>;
  span: { day: IsoDate; startAt: Date; endAt: Date } | null;
} | null> {
  const [last] = await db
    .select({
      id: entries.id,
      day: entries.day,
      startAt: entries.startAt,
      endAt: entries.endAt,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        // a nap a device wrote is no night to repeat (BD-44)
        or(
          ne(entries.source, DEVICE),
          sql`${entries.endAt} - ${entries.startAt} >= make_interval(secs => ${NAP_UNDER_MS / 1000})`,
        ),
      ),
    )
    .orderBy(...newestFirst())
    .limit(1);
  if (!last) return null;
  const rows = await db
    .select({
      field: entryValues.field,
      num: entryValues.num,
      text: entryValues.text,
      bool: entryValues.bool,
    })
    .from(entryValues)
    .where(and(ownedBy(entryValues, owner), inArray(entryValues.entryId, [last.id])));
  const values: Record<string, string> = {};
  for (const r of rows) {
    const v = r.num ?? r.text ?? (r.bool === null ? null : String(r.bool));
    if (v !== null) values[r.field] = String(v);
  }
  const span =
    last.startAt && last.endAt && last.endAt > last.startAt
      ? { day: last.day as IsoDate, startAt: last.startAt, endAt: last.endAt }
      : null;
  return { values, span };
}

const splitKey = (key: string): [string, string] => {
  const i = key.indexOf(":");
  return i < 0 ? ["", ""] : [key.slice(0, i), key.slice(i + 1)];
};
