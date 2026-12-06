/**
 * core/training/write.ts — gym mode's writes (V-05). A session in progress
 * is a `session` entry with its start and no end, status planned; its
 * exercises are `session_exercise` children in order; each set is saved the
 * moment it is ticked (a gym has a phone, not always a signal: nothing waits
 * for the end). Finishing marks the session done, with the end and the
 * minutes; an exercise with sets is done, one without is skipped. A finished
 * session can be reopened: it is in progress again. Every write is ownedBy the owner and checks the
 * entry it touches is the right kind, live and theirs.
 * A ticked set is `done`; a set that is not (a planned one from an import)
 * is left out by every read of what he did.
 */
import { EQUIPMENT, type Sides } from "../engines/training/equipment";
import { isPair } from "../engines/training/sides";
import { and, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryValues,
  trainingSets,
} from "../db/schema";
import type { GuideKey } from "../engines/training";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import type { CheckedSet } from "./set-input";

export * from "./set-input";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** A live entry of this owner and kind; its row, or null. */
async function liveEntry(db: Db | Tx, owner: Owner, id: string, kind: string) {
  const [row] = await db
    .select({
      id: entries.id,
      day: entries.day,
      parentId: entries.parentId,
      startAt: entries.startAt,
      status: entries.status,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        eq(entries.kind, kind),
        isNull(entries.deletedAt),
      ),
    );
  return row ?? null;
}

async function setValue(
  tx: Tx,
  owner: Owner,
  entryId: string,
  field: string,
  num: string,
) {
  await tx
    .insert(entryValues)
    .values({ userId: owner.id, entryId, field, num })
    .onConflictDoUpdate({
      target: [entryValues.entryId, entryValues.field],
      set: { num },
    });
}

/** Starts a session on `day` at `startAt` with these exercises in order; returns its id. */
export async function startSession(
  db: Db,
  owner: Owner,
  p: {
    day: IsoDate;
    startAt: Date;
    routineId: string | null;
    exerciseIds: readonly string[];
  },
): Promise<string> {
  return db.transaction(async (tx) => {
    const [s] = await tx
      .insert(entries)
      .values({
        userId: owner.id,
        kind: "session",
        day: p.day,
        status: "planned",
        startAt: p.startAt,
        itemId: p.routineId,
        source: "typed",
      })
      .returning({ id: entries.id });
    for (const [position, exerciseId] of p.exerciseIds.entries())
      await addChild(tx, owner, s!.id, p.day, exerciseId, position);
    return s!.id;
  });
}

async function addChild(
  tx: Tx,
  owner: Owner,
  sessionId: string,
  day: IsoDate,
  exerciseId: string,
  position: number,
) {
  const [x] = await tx
    .insert(entries)
    .values({
      userId: owner.id,
      kind: "session_exercise",
      day,
      status: "planned",
      parentId: sessionId,
      itemId: exerciseId,
      source: "typed",
    })
    .returning({ id: entries.id });
  await setValue(tx, owner, x!.id, "position", String(position));
  return x!.id;
}

/** Adds an exercise at the end of a live session; its entry id, or null. */
export async function addExercise(
  db: Db,
  owner: Owner,
  sessionId: string,
  exerciseId: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const s = await liveEntry(tx, owner, sessionId, "session");
    if (!s) return null;
    const [n] = await tx
      .select({ n: count() })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    return addChild(tx, owner, sessionId, s.day, exerciseId, n!.n);
  });
}

/** Is the row at `position` the sx of a pair (TR-13)? Then its dx is the next row. */
async function hasTwin(db: Db | Tx, owner: Owner, entryId: string, position: number) {
  const rows = await db
    .select({
      position: trainingSets.position,
      side: trainingSets.side,
      warmup: trainingSets.warmup,
      reps: trainingSets.reps,
      durationS: trainingSets.durationS,
    })
    .from(trainingSets)
    .where(
      and(
        ownedBy(trainingSets, owner),
        eq(trainingSets.entryId, entryId),
        inArray(trainingSets.position, [position, position + 1]),
      ),
    );
  const a = rows.find((r) => r.position === position);
  const b = rows.find((r) => r.position === position + 1);
  // a pair, as it reads: what both sides reached (`pairSides`)
  const low = (x: number | null, y: number | null) =>
    x !== null && y !== null ? Math.min(x, y) : (x ?? y);
  return !!a && !!b && isPair(a, b)
    ? { reps: low(a.reps, b.reps), durationS: low(a.durationS, b.durationS) }
    : null;
}
const at2 = (entryId: string, position: number, twin: boolean) =>
  and(
    eq(trainingSets.entryId, entryId),
    twin
      ? inArray(trainingSets.position, [position, position + 1])
      : eq(trainingSets.position, position),
  );

/**
 * Saves a ticked set at its position (replacing what was there); false if not this owner's.
 * With `sides` (TR-13, one side at a time): two rows, sx then dx at the next position, each
 * its own clock — sx from the start to `leftEnd`, dx from `rightStart` to `at` —, the same
 * numbers on both, save each side's own count (its reps, or its seconds) when `left` or `right`
 * says it. Times out of order: one row, as a serie of both sides.
 */
export async function saveSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
  at: Date,
  opts: {
    startedAt?: Date | null;
    sides?: {
      leftEnd: Date;
      rightStart: Date;
      left?: number | null;
      right?: number | null;
    };
  } = {},
): Promise<boolean> {
  const x = await liveEntry(db, owner, exerciseEntryId, "session_exercise");
  if (!x || position < 0 || position > 99) return false;
  const two = opts.sides;
  const paired =
    !!two &&
    position < 99 &&
    (!opts.startedAt || opts.startedAt < two.leftEnd) &&
    two.leftEnd <= two.rightStart &&
    two.rightStart < at;
  // A start is kept only when it is before the end and within two hours of it.
  const startedAt =
    opts.startedAt &&
    opts.startedAt < at &&
    at.getTime() - opts.startedAt.getTime() < 2 * 3600_000
      ? opts.startedAt
      : null;
  const row = {
    reps: set.reps,
    loadKg: set.loadKg,
    loadEntry: set.loadEntry,
    rir: set.rir,
    durationS: set.durationS,
    warmup: set.warmup,
    startedAt,
    endedAt: at,
    done: true,
    side: null as "left" | "right" | null,
  };
  // a side's own count: reps, or seconds on a serie a tempo; whole, 1–999, else the serie's
  const own = (n: number | null | undefined) =>
    typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 999
      ? {}
      : set.reps !== null
        ? { reps: n }
        : set.durationS !== null
          ? { durationS: n }
          : {};
  const rows = paired
    ? [
        { ...row, ...own(two.left), endedAt: two.leftEnd, side: "left" as const },
        { ...row, ...own(two.right), startedAt: two.rightStart, side: "right" as const },
      ]
    : [row];
  await db.transaction(async (tx) => {
    // a serie saved again as one row leaves no dx behind
    if (!paired && (await hasTwin(tx, owner, exerciseEntryId, position)))
      await tx
        .delete(trainingSets)
        .where(
          and(
            ownedBy(trainingSets, owner),
            eq(trainingSets.entryId, exerciseEntryId),
            eq(trainingSets.position, position + 1),
          ),
        );
    for (const [i, r] of rows.entries())
      await tx
        .insert(trainingSets)
        .values({
          userId: owner.id,
          entryId: exerciseEntryId,
          position: position + i,
          ...r,
        })
        .onConflictDoUpdate({
          target: [trainingSets.entryId, trainingSets.position],
          set: r,
        });
  });
  return true;
}

/**
 * Changes a saved set's numbers where it is (ACT-13, PAT-13): its reps, load, RIR, seconds —
 * never its times, so the rests around it stay as measured (TR-06; `saveSet` stamps «now»).
 * A pair's two rows take the same numbers (TR-13) — but a count left as the pair reads (its RIR
 * or load changed) keeps each side's own. False if this owner has no such set in a live exercise.
 */
export async function changeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
  set: CheckedSet,
): Promise<boolean> {
  const x = await liveEntry(db, owner, exerciseEntryId, "session_exercise");
  if (!x) return false;
  const twin = await hasTwin(db, owner, exerciseEntryId, position);
  const changed = await db
    .update(trainingSets)
    .set({
      ...(twin && twin.reps === set.reps ? {} : { reps: set.reps }),
      loadKg: set.loadKg,
      loadEntry: set.loadEntry,
      rir: set.rir,
      ...(twin && twin.durationS === set.durationS ? {} : { durationS: set.durationS }),
      warmup: set.warmup,
    })
    .where(and(ownedBy(trainingSets, owner), at2(exerciseEntryId, position, !!twin)))
    .returning({ id: trainingSets.id });
  return changed.length > 0;
}

/** Takes a set out, a pair's two rows together (TR-13); false if there was none of this owner's. */
export async function removeSet(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  position: number,
): Promise<boolean> {
  const twin = await hasTwin(db, owner, exerciseEntryId, position);
  const gone = await db
    .delete(trainingSets)
    .where(and(ownedBy(trainingSets, owner), at2(exerciseEntryId, position, !!twin)))
    .returning({ id: trainingSets.id });
  return gone.length > 0;
}

/** How many serie he does today of a session's exercise (1–10, Q-379 (a)); null: the proposed ones. */
export async function setExerciseSets(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  value: number | null,
): Promise<boolean> {
  const x = await liveEntry(db, owner, exerciseEntryId, "session_exercise");
  if (!x) return false;
  if (value === null) {
    await db
      .delete(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, exerciseEntryId),
          eq(entryValues.field, "sets"),
        ),
      );
    return true;
  }
  if (!Number.isInteger(value) || value < 1 || value > 10) return false;
  await db.transaction((tx) =>
    setValue(tx, owner, exerciseEntryId, "sets", String(value)),
  );
  return true;
}

/** How ready the person feels at the start (1–5), on the session; null clears it. */
export async function setReadiness(
  db: Db,
  owner: Owner,
  sessionId: string,
  value: number | null,
): Promise<boolean> {
  const s = await liveEntry(db, owner, sessionId, "session");
  if (!s) return false;
  if (value === null) {
    await db
      .delete(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, sessionId),
          eq(entryValues.field, "readiness"),
        ),
      );
    return true;
  }
  if (!Number.isInteger(value) || value < 1 || value > 5) return false;
  await db.transaction((tx) =>
    setValue(tx, owner, sessionId, "readiness", String(value)),
  );
  return true;
}

/** An exercise's own rest and setup delay in seconds (null: learnt / the default; a field
 * left out is not touched — the gym changes the rest alone, TR-07). */
export async function saveExerciseSettings(
  db: Db,
  owner: Owner,
  exerciseId: string,
  settings: { restS?: number | null; setupS?: number | null },
): Promise<boolean> {
  const [item] = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, exerciseId),
        eq(catalogItems.catalog, "exercise"),
        isNull(catalogItems.deletedAt),
      ),
    );
  if (!item) return false;
  for (const [, v, max] of [
    ["restS", settings.restS, 600],
    ["setupS", settings.setupS, 60],
  ] as const) {
    if (v != null && (!Number.isInteger(v) || v < 0 || v > max)) return false;
  }
  await db.transaction(async (tx) => {
    for (const [field, v] of [
      ["restS", settings.restS],
      ["setupS", settings.setupS],
    ] as const) {
      if (v === undefined) continue;
      if (v === null)
        await tx
          .delete(catalogValues)
          .where(
            and(
              ownedBy(catalogValues, owner),
              eq(catalogValues.itemId, exerciseId),
              eq(catalogValues.field, field),
            ),
          );
      else
        await tx
          .insert(catalogValues)
          .values({ userId: owner.id, itemId: exerciseId, field, num: String(v) })
          .onConflictDoUpdate({
            target: [catalogValues.itemId, catalogValues.field],
            set: { num: String(v), source: "typed", confidence: "1" },
          });
    }
  });
  return true;
}

/** Ends a live session at `endAt`: it and its exercises are done, with its minutes. */
export async function finishSession(
  db: Db,
  owner: Owner,
  sessionId: string,
  endAt: Date,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const s = await liveEntry(tx, owner, sessionId, "session");
    if (!s) return false;
    const start = s.startAt && s.startAt < endAt ? s.startAt : null;
    await tx
      .update(entries)
      .set({ status: "done", ...(start ? { endAt } : {}) })
      .where(and(ownedBy(entries, owner), eq(entries.id, sessionId)));
    // An exercise with no set was not done: skipped, so «last time» never points at it.
    const hasSets = sql`exists (select 1 from ${trainingSets} where ${trainingSets.entryId} = ${entries.id})`;
    await tx
      .update(entries)
      .set({ status: sql`case when ${hasSets} then 'done' else 'skipped' end` })
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    if (start)
      await setValue(
        tx,
        owner,
        sessionId,
        "durationMin",
        String(Math.round((endAt.getTime() - start.getTime()) / 60_000)),
      );
    return true;
  });
}

/** «Riprendi»: a finished session is in progress again — no end, no minutes, its exercises open. */
export async function reopenSession(
  db: Db,
  owner: Owner,
  sessionId: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const s = await liveEntry(tx, owner, sessionId, "session");
    if (!s || s.status !== "done") return false;
    await tx
      .update(entries)
      .set({ status: "planned", endAt: null })
      .where(and(ownedBy(entries, owner), eq(entries.id, sessionId)));
    await tx
      .update(entries)
      .set({ status: "planned" })
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    await tx
      .delete(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, sessionId),
          eq(entryValues.field, "durationMin"),
        ),
      );
    return true;
  });
}

export { EQUIPMENT };

/**
 * A new exercise (V-07): its name, unique among the owner's live exercises,
 * and what gym mode reads of it: the movement pattern (E6's guide), the
 * equipment, how its sides work (target.md §7.4). "taken" if the name is.
 */
export async function createExercise(
  db: Db,
  owner: Owner,
  name: string,
  e: {
    pattern: GuideKey | null;
    equipment: (typeof EQUIPMENT)[number] | null;
    sides: Sides;
  },
): Promise<{ id: string } | "taken"> {
  return db.transaction(async (tx) => {
    const [twin] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, "exercise"),
          isNull(catalogItems.deletedAt),
          sql`lower(${catalogItems.name}) = lower(${name})`,
        ),
      )
      .limit(1);
    if (twin) return "taken";
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "exercise", name })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    await tx
      .insert(catalogValues)
      .values([
        ...(e.pattern
          ? [{ userId: owner.id, itemId: id, field: "pattern", text: e.pattern }]
          : []),
        ...(e.equipment
          ? [{ userId: owner.id, itemId: id, field: "equipment", text: e.equipment }]
          : []),
        { userId: owner.id, itemId: id, field: "sides", text: e.sides },
      ]);
    return { id };
  });
}

/**
 * «Salva nella routine» (flows.md:59; session.md §5.2): the session's
 * exercises, in today's order, become its routine's — the ones added today
 * join, each keeps the defaults it had in the routine. A session is not a
 * routine edit: this happens only when asked. False with no routine.
 */
export async function saveRoutineFromSession(
  db: Db,
  owner: Owner,
  sessionId: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [s] = await tx
      .select({ itemId: entries.itemId })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.id, sessionId),
          eq(entries.kind, "session"),
          isNull(entries.deletedAt),
        ),
      );
    const routine = s?.itemId;
    if (!routine) return false;
    const kids = await tx
      .select({ id: entries.id, itemId: entries.itemId, position: entryValues.num })
      .from(entries)
      .leftJoin(
        entryValues,
        and(eq(entryValues.entryId, entries.id), eq(entryValues.field, "position")),
      )
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    const order = [
      ...new Set(
        kids
          .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
          .flatMap((k) => (k.itemId ? [k.itemId] : [])),
      ),
    ];
    if (order.length === 0) return false;
    await writeRoutineParts(tx as unknown as Db, owner, routine, order);
    return true;
  });
}

/** A scheda's exercises written in this order; each kept one keeps its defaults (rest, setup). */
async function writeRoutineParts(
  tx: Db,
  owner: Owner,
  routine: string,
  order: readonly string[],
): Promise<void> {
  const before = await tx
    .select()
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, routine)));
  const kept = new Map(before.map((p) => [p.partItemId, p]));
  await tx
    .delete(catalogParts)
    .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, routine)));
  if (order.length === 0) return;
  await tx.insert(catalogParts).values(
    order.map((partItemId, position) => ({
      userId: owner.id,
      itemId: routine,
      position,
      partItemId,
      quantity: kept.get(partItemId)?.quantity ?? null,
      unit: kept.get(partItemId)?.unit ?? null,
      defaults: kept.get(partItemId)?.defaults ?? {},
    })),
  );
}

/**
 * A scheda composed (PAT-62; change 2026-11-07-exercise-scheda): its exercises, in his order,
 * only his live ones, each once. "gone" when the scheda is not a live one of his, "empty" with
 * no exercise left.
 */
export async function setRoutineExercises(
  db: Db,
  owner: Owner,
  routineId: string,
  exerciseIds: readonly string[],
): Promise<"ok" | "gone" | "empty"> {
  return db.transaction(async (tx) => {
    const [r] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, routineId),
          eq(catalogItems.catalog, "routine"),
          isNull(catalogItems.deletedAt),
        ),
      );
    if (!r) return "gone";
    const ids = [...new Set(exerciseIds)];
    const live = ids.length
      ? await tx
          .select({ id: catalogItems.id })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, owner),
              inArray(catalogItems.id, ids),
              eq(catalogItems.catalog, "exercise"),
              isNull(catalogItems.deletedAt),
            ),
          )
      : [];
    const ok = new Set(live.map((x) => x.id));
    const order = ids.filter((id) => ok.has(id));
    if (order.length === 0) return "empty";
    await writeRoutineParts(tx as unknown as Db, owner, routineId, order);
    return "ok";
  });
}

/**
 * A live session's exercises in a new order (session.md §5.2: «Fai dopo»,
 * and its «Annulla»): positions 0… as given. Every id must be a live exercise
 * of the session; false otherwise, and nothing changes.
 */
export async function reorderExercises(
  db: Db,
  owner: Owner,
  sessionId: string,
  entryIds: readonly string[],
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const s = await liveEntry(tx, owner, sessionId, "session");
    if (!s) return false;
    const kids = await tx
      .select({ id: entries.id })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    const live = new Set(kids.map((k) => k.id));
    if (entryIds.length !== live.size || !entryIds.every((id) => live.has(id)))
      return false;
    for (const [i, id] of entryIds.entries())
      await setValue(tx, owner, id, "position", String(i));
    return true;
  });
}

/**
 * «Cambia» (session.md §5.2, a machine taken): an exercise not begun becomes
 * another of the person's exercises, at the same place. Its id before, for
 * «Annulla»; null if it has sets, is not this owner's, or the exercise is not.
 */
export async function substituteExercise(
  db: Db,
  owner: Owner,
  entryId: string,
  exerciseId: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [x] = await tx
      .select({ itemId: entries.itemId })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.id, entryId),
          eq(entries.kind, "session_exercise"),
          isNull(entries.deletedAt),
        ),
      );
    if (!x) return null;
    const [sets] = await tx
      .select({ n: count() })
      .from(trainingSets)
      .where(and(ownedBy(trainingSets, owner), eq(trainingSets.entryId, entryId)));
    if (sets!.n > 0) return null;
    const [ex] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, exerciseId),
          eq(catalogItems.catalog, "exercise"),
          isNull(catalogItems.deletedAt),
        ),
      );
    if (!ex) return null;
    await tx
      .update(entries)
      .set({ itemId: exerciseId })
      .where(and(ownedBy(entries, owner), eq(entries.id, entryId)));
    return x.itemId;
  });
}

/**
 * «Togli» an esercizio from a sessione (Q-417 (a), W-129 (17)), or put it back: the esercizio
 * leaves with its serie — they stay stored on it, nothing is deleted — and comes back whole.
 * False when it is not his, not a session's esercizio, or already so.
 */
export async function dropExercise(
  db: Db,
  owner: Owner,
  entryId: string,
  drop: boolean,
): Promise<boolean> {
  const rows = await db
    .update(entries)
    .set({ deletedAt: drop ? new Date() : null })
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, entryId),
        eq(entries.kind, "session_exercise"),
        drop ? isNull(entries.deletedAt) : isNotNull(entries.deletedAt),
      ),
    )
    .returning({ id: entries.id });
  return rows.length > 0;
}
