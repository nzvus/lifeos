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
import { EQUIPMENT, SIDES, type Sides } from "../engines/training/equipment";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryValues,
} from "../db/schema";
import { GUIDES, type GuideKey } from "../engines/training";
import { ownedBy, type Owner } from "../identity/owner";
import { liveItem, liveTwin } from "../catalog/live";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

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
      itemId: entries.itemId,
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

export { addSet, changeSet, removeSet, saveSet } from "./sets";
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

const SETTINGS_MAX = { restS: 600, setupS: 60 } as const;
const seconds = (max: number) => z.number().int().min(0).max(max).nullable().optional();

/**
 * An exercise's own rest and setup delay in seconds (null: learnt / the default; a field left
 * out is not touched — the gym changes the rest alone, TR-07). A verb through the door (PAT-24);
 * false when it is not a live exercise of his.
 */
export const saveExerciseSettingsVerb = defineVerb({
  name: "saveExerciseSettings",
  input: z.object({
    exerciseId: z.string(),
    restS: seconds(SETTINGS_MAX.restS),
    setupS: seconds(SETTINGS_MAX.setupS),
  }),
  write: async (w, { exerciseId, restS, setupS }) => {
    if (!(await liveItem(w.db, w.owner, exerciseId, "exercise"))) return false;
    for (const [field, v] of [
      ["restS", restS],
      ["setupS", setupS],
    ] as const) {
      if (v === undefined) continue;
      if (v === null)
        await w.drop(
          catalogValues,
          and(eq(catalogValues.itemId, exerciseId), eq(catalogValues.field, field))!,
        );
      else
        await w.put(
          catalogValues,
          { itemId: exerciseId, field, num: String(v) },
          { num: String(v), source: "typed", confidence: "1" },
        );
    }
    return true;
  },
});

export function saveExerciseSettings(
  db: Db,
  owner: Owner,
  exerciseId: string,
  settings: { restS?: number | null; setupS?: number | null },
): Promise<boolean> {
  // a value out of its bounds answers «nothing changed», as before (a command with it: invalid)
  for (const k of ["restS", "setupS"] as const) {
    const v = settings[k];
    if (v != null && (!Number.isInteger(v) || v < 0 || v > SETTINGS_MAX[k]))
      return Promise.resolve(false);
  }
  return call(db, owner, saveExerciseSettingsVerb, { exerciseId, ...settings });
}

export { EQUIPMENT };

/**
 * A new exercise (V-07): its name, unique among the owner's live exercises,
 * and what gym mode reads of it: the movement pattern (E6's guide), the
 * equipment, how its sides work (target.md §7.4). "taken" if the name is.
 * A verb through the door (PAT-24); takes the id it is given (ADR-0070).
 */
export const createExerciseVerb = defineVerb({
  name: "createExercise",
  input: z.object({
    name: z.string(),
    pattern: z.enum(Object.keys(GUIDES) as [GuideKey, ...GuideKey[]]).nullable(),
    equipment: z.enum(EQUIPMENT).nullable(),
    sides: z.enum(SIDES),
  }),
  write: async (w, e, given): Promise<{ id: string } | "taken"> => {
    if (await liveTwin(w.db, w.owner, "exercise", e.name)) return "taken";
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "exercise", name: e.name },
    ]);
    const id = row!.id;
    await w.add(catalogValues, [
      ...(e.pattern ? [{ itemId: id, field: "pattern", text: e.pattern }] : []),
      ...(e.equipment ? [{ itemId: id, field: "equipment", text: e.equipment }] : []),
      { itemId: id, field: "sides", text: e.sides },
    ]);
    return { id };
  },
});

export function createExercise(
  db: Db,
  owner: Owner,
  name: string,
  e: {
    pattern: GuideKey | null;
    equipment: (typeof EQUIPMENT)[number] | null;
    sides: Sides;
  },
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<{ id: string } | "taken"> {
  return call(db, owner, createExerciseVerb, { name, ...e }, undefined, id);
}

/**
 * «Salva nella routine» (flows.md:59; session.md §5.2): the session's
 * exercises, in today's order, become its routine's — the ones added today
 * join, each keeps the defaults it had in the routine. A session is not a
 * routine edit: this happens only when asked. False with no routine.
 * A verb through the door (PAT-24).
 */
export const saveRoutineFromSessionVerb = defineVerb({
  name: "saveRoutineFromSession",
  input: z.object({ sessionId: z.string() }),
  write: async (w, { sessionId }) => {
    const [s] = await w.db
      .select({ itemId: entries.itemId })
      .from(entries)
      .where(
        and(
          ownedBy(entries, w.owner),
          eq(entries.id, sessionId),
          eq(entries.kind, "session"),
          isNull(entries.deletedAt),
        ),
      );
    const routine = s?.itemId;
    if (!routine) return false;
    const kids = await w.db
      .select({ id: entries.id, itemId: entries.itemId, position: entryValues.num })
      .from(entries)
      .leftJoin(
        entryValues,
        and(eq(entryValues.entryId, entries.id), eq(entryValues.field, "position")),
      )
      .where(
        and(
          ownedBy(entries, w.owner),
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
    await writeRoutineParts(w, routine, order);
    return true;
  },
});

export function saveRoutineFromSession(
  db: Db,
  owner: Owner,
  sessionId: string,
): Promise<boolean> {
  return call(db, owner, saveRoutineFromSessionVerb, { sessionId });
}

/** A routine's exercises written in this order; each kept one keeps its defaults (rest, setup). */
async function writeRoutineParts(
  w: Writer,
  routine: string,
  order: readonly string[],
): Promise<void> {
  const before = await w.db
    .select()
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, routine)));
  const kept = new Map(before.map((p) => [p.partItemId, p]));
  await w.drop(catalogParts, eq(catalogParts.itemId, routine));
  // the last one taken off leaves it empty (`changeRoutineExercise`)
  await w.add(
    catalogParts,
    order.map((partItemId, position) => ({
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
 * A live routine of his, its row held until the write is done: one change at a time on a scheda, so
 * the second waits here, then reads the exercises the first left.
 */
async function holdRoutine(w: Writer, id: string): Promise<boolean> {
  const [row] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, "routine"),
        isNull(catalogItems.deletedAt),
      ),
    )
    .for("update");
  return !!row;
}

/**
 * A routine's exercises after one change (W-42): `id` at the place `to` (from 1) among the ones
 * shown, at the end, or off (null). The ones not `shown` (archived) keep their place. Null: it is not
 * in it, so it has no place to change. Pure.
 */
export function withExercise(
  order: readonly string[],
  shown: ReadonlySet<string>,
  id: string,
  to: number | "end" | null,
): string[] | null {
  if (to === "end") return order.includes(id) ? [...order] : [...order, id];
  if (!order.includes(id)) return null;
  const rest = order.filter((x) => x !== id);
  if (to === null) return rest;
  const next = rest.filter((x) => shown.has(x))[to - 1];
  const at = next === undefined ? rest.length : rest.indexOf(next);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/**
 * One exercise of a routine added at the end, moved to a place (from 1) or taken off (null), from
 * its box (W-42, PAT-13). Only the change is asked, never the whole order, and it is made on what
 * the routine holds then (`holdRoutine`), so two at once lose no exercise. The sessions done are
 * their own rows: none changes. "gone": the routine, or the exercise, is not a live one of his, or
 * is no longer in it. A verb through the door (PAT-24).
 */
export const changeRoutineExerciseVerb = defineVerb({
  name: "changeRoutineExercise",
  input: z.object({
    routineId: z.string(),
    exerciseId: z.string(),
    to: z.union([z.number().int().min(1), z.literal("end"), z.null()]),
  }),
  write: async (w, { routineId, exerciseId, to }): Promise<"ok" | "gone"> => {
    if (!(await holdRoutine(w, routineId))) return "gone";
    if (to === "end" && !(await liveItem(w.db, w.owner, exerciseId, "exercise")))
      return "gone";
    const parts = await w.db
      .select({
        id: catalogParts.partItemId,
        away: sql<boolean>`${catalogItems.archivedAt} is not null or ${catalogItems.deletedAt} is not null`,
      })
      .from(catalogParts)
      .innerJoin(catalogItems, eq(catalogItems.id, catalogParts.partItemId))
      .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, routineId)))
      .orderBy(catalogParts.position);
    const was = parts.map((p) => p.id);
    const shown = new Set(parts.flatMap((p) => (p.away ? [] : [p.id])));
    const order = withExercise(was, shown, exerciseId, to);
    if (!order) return "gone";
    // as it was: nothing written, nothing for «Annulla»
    if (order.join() !== was.join()) await writeRoutineParts(w, routineId, order);
    return "ok";
  },
});

export function changeRoutineExercise(
  db: Db,
  owner: Owner,
  change: { routineId: string; exerciseId: string; to: number | "end" | null },
): Promise<"ok" | "gone"> {
  return call(db, owner, changeRoutineExerciseVerb, change);
}

/**
 * A routine composed (PAT-62; change 2026-11-07-exercise-scheda): its exercises, in his order,
 * only his live ones, each once. "gone" when the routine is not a live one of his, "empty" with
 * no exercise left. A verb through the door (PAT-24).
 */
export const setRoutineExercisesVerb = defineVerb({
  name: "setRoutineExercises",
  input: z.object({ routineId: z.string(), exerciseIds: z.array(z.string()) }),
  write: async (w, { routineId, exerciseIds }): Promise<"ok" | "gone" | "empty"> => {
    if (!(await holdRoutine(w, routineId))) return "gone";
    const ids = [...new Set(exerciseIds)];
    const live = ids.length
      ? await w.db
          .select({ id: catalogItems.id })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, w.owner),
              inArray(catalogItems.id, ids),
              eq(catalogItems.catalog, "exercise"),
              isNull(catalogItems.deletedAt),
            ),
          )
      : [];
    const ok = new Set(live.map((x) => x.id));
    const order = ids.filter((id) => ok.has(id));
    if (order.length === 0) return "empty";
    await writeRoutineParts(w, routineId, order);
    return "ok";
  },
});

export function setRoutineExercises(
  db: Db,
  owner: Owner,
  routineId: string,
  exerciseIds: readonly string[],
): Promise<"ok" | "gone" | "empty"> {
  return call(db, owner, setRoutineExercisesVerb, {
    routineId,
    exerciseIds: [...exerciseIds],
  });
}
