/** One logical day (V-01): read it for an owner, compose it with the kinds. */
import type { Db } from "../db/db";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { readDay, readDaysAnd, type Also, type ClockRead } from "./read";
import { composeDay, type Day } from "./timeline";

export * from "./read";
export * from "./timeline";
export * from "./targets";
export * from "./closure";
export * from "./rough";

export async function loadDay(
  db: Db,
  owner: Owner,
  day: IsoDate,
  known?: ClockRead,
): Promise<Day> {
  const rows = await readDay(db, owner, day, known);
  return composeDay(rows, kindRegistry(rows.userKinds));
}

/** Every day of a range composed, from one set of queries (`readDays`). */
export async function loadDays(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
): Promise<Day[]> {
  return (await loadDaysAnd(db, owner, from, to, known)).days;
}

/** `loadDays`, and in the same statement the entries `also` names (`readDaysAnd`; read-door
 * 5d: «Come valutiamo»'s sleep pieces beside its week). */
export async function loadDaysAnd(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
  also?: Also,
) {
  const read = await readDaysAnd(db, owner, from, to, known, also);
  const registry = kindRegistry(read.days[0]?.userKinds ?? []);
  return { days: read.days.map((rows) => composeDay(rows, registry)), also: read.also };
}
