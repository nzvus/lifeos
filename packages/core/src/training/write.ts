/**
 * core/training/write.ts — gym mode's writes (V-05). A session in progress
 * is a `session` entry with its start and no end, status planned; its
 * exercises are `session_exercise` children in order; each set is saved the
 * moment it is ticked (a gym has a phone, not always a signal: nothing waits
 * for the end). Finishing marks the session done, with the end and the
 * minutes; an exercise with sets is done, one without is skipped. A finished
 * session can be reopened: it is in progress again. Every write is ownedBy the owner and checks the
 * entry it touches is the right kind, live and theirs.
 * The session's and the serie's writes are verbs through the door (PAT-24), in `session.ts` and
 * `sets.ts`, re-exported here; the catalog things' writes (an exercise, a routine) are here.
 * A ticked set is `done`; a set that is not (a planned one from an import)
 * is left out by every read of what he did.
 */
import { EQUIPMENT, type Sides } from "../engines/training/equipment";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryValues,
} from "../db/schema";
import type { GuideKey } from "../engines/training";
import { ownedBy, type Owner } from "../identity/owner";

export * from "./set-input";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** A live entry of this owner and kind; its row, or null. */
export async function liveEntry(db: Db | Tx, owner: Owner, id: string, kind: string) {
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

export { changeSet, removeSet, saveSet } from "./sets";
export {
  addExercise,
  dropExercise,
  finishSession,
  reopenSession,
  reorderExercises,
  setExerciseSets,
  setReadiness,
  startSession,
  substituteExercise,
} from "./session";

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

/** A routine's exercises written in this order; each kept one keeps its defaults (rest, setup). */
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
 * A routine composed (PAT-62; change 2026-11-07-exercise-scheda): its exercises, in his order,
 * only his live ones, each once. "gone" when the routine is not a live one of his, "empty" with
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
