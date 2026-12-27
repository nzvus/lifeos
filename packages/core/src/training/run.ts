/**
 * core/training/run.ts — a run along a percorso (TRAIN-37, ADR-0060): a session of one cardio
 * esercizio that names its percorso, its minutes and km on one set. Planned, it has no set, so
 * nothing says it was run, nor that it is running; the tick writes it, with the percorso's km as
 * they are then (W-283), and taking the tick off takes away a set nobody has changed since.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { itemValues } from "../catalog/item-values";
import type { Db } from "../db/db";
import { entries, entryValues, trainingSets } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { RUN_OF } from "../plans/repeat-thing";
import type { Writer } from "../verbs/writer";
import { readExercises } from "./read";

/** The minutes one lasts when its percorso does not say. */
export const usualMinutes = (run: boolean) => (run ? 30 : 15);

/** Whether an esercizio is the one a run is logged as, by its name. */
const isRun = (e: { name: string }) =>
  ["corsa", "run"].includes(e.name.trim().toLowerCase());

/**
 * The esercizio a run is logged as; undefined: the user has none, a run is then a tragitto.
 * shortcut: reads every esercizio for one; asked only when a run is added or its day is written.
 */
export const runExercise = async (db: Db, owner: Owner) =>
  (await readExercises(db, owner)).find(isRun);

/** What its one set says: how long, how far. */
export function runSet(minutes: number, km: number | null) {
  return {
    durationS: Math.round(minutes * 60),
    distanceM: km !== null ? String(Math.round(km * 1000)) : null,
    speedKmh: km !== null ? String(Math.round((km / (minutes / 60)) * 100) / 100) : null,
  };
}

const number = (s: string | null | undefined) => (s == null ? null : Number(s));

/** A run's state changed (`setEntryStatus`): its set follows. Any other session: nothing. */
export async function runMoved(w: Writer, id: string, status: "planned" | "done") {
  const { db, owner } = w;
  const its = (field: string, column: "text" | "num") => sql<string | null>`(
    select v.${sql.raw(column)} from ${entryValues} v
    where v.entry_id = "entries"."id" and v.user_id = "entries"."user_id"
      and v.field = ${field})`;
  const live = and(ownedBy(entries, owner), isNull(entries.deletedAt));
  const [run] = await db
    .select({
      ...{ startAt: entries.startAt, endAt: entries.endAt },
      ...{ along: its(RUN_OF, "text"), lasts: its("durationMin", "num") },
    })
    .from(entries)
    .where(and(live, eq(entries.id, id)));
  if (!run?.along) return;
  const [part, ...more] = await db
    .select({ id: entries.id })
    .from(entries)
    .where(and(live, eq(entries.parentId, id)));
  // another esercizio joined it in the gym: it is the gym's from then on
  if (!part || more.length) return;
  const span =
    run.startAt && run.endAt
      ? (run.endAt.getTime() - run.startAt.getTime()) / 60_000
      : null;
  const minutes = number(run.lasts) ?? span ?? usualMinutes(true);
  const km = number(
    (await itemValues(db, owner, [run.along])).find((v) => v.field === "distanceKm")?.num,
  );
  const said = runSet(minutes, km);
  const sets = await db
    .select()
    .from(trainingSets)
    .where(and(ownedBy(trainingSets, owner), eq(trainingSets.entryId, part.id)));
  if (status === "done" && !sets.length)
    await w.add(trainingSets, [
      {
        // its esercizio's own id: ticked on a phone and on the server, it is one set (DT-66)
        ...{ id: part.id, entryId: part.id, position: 0, ...said, done: true },
        ...{ startedAt: run.startAt, endedAt: run.endAt },
      },
    ]);
  if (status === "planned" && sets.length) {
    const [set, second] = sets;
    const same =
      !second &&
      set!.durationS === said.durationS &&
      number(set!.distanceM) === number(said.distanceM) &&
      [set!.reps, set!.loadKg, set!.rir, set!.inclinePct].every((v) => v === null);
    // one the user typed on stays, with what was typed
    if (!same) return;
    await w.drop(trainingSets, eq(trainingSets.id, set!.id));
  }
  await w.change(entries, eq(entries.id, part.id), { status });
}
