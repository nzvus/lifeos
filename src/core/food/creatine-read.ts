/**
 * core/food/creatine-read.ts — the creatine eaten in the window before a day
 * (dossiers/compounds.md §4): the done eaten entries' lines whose food has a
 * `creatine` compound, one narrow query. By the compound, never by the name.
 */
import type { Db } from "../db/db";
import { addDays, type IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { readNumbers } from "../goals/read";
import { readCompoundLines } from "./compound-days";
import { CREATINE_WINDOW, creatineOn, dosesByDay, type CreatineState } from "./creatine";

export async function readCreatineDoses(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<Map<IsoDate, number>> {
  const rows = await readCompoundLines(db, owner, addDays(day, -CREATINE_WINDOW), day, [
    "creatine",
  ]);
  return dosesByDay(
    rows.flatMap((r) =>
      r.per100 === null ? [] : [{ ...r, day: r.day as IsoDate, per100: r.per100 }],
    ),
  );
}

/** Without a weigh-in in the 28 days before, the stores are sized for this body. */
export const CREATINE_WEIGHT_KG = 75;

/** The stores on `day` (Oggi, a session): the doses of the window and the last weigh-in's size. */
export async function readCreatine(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<CreatineState | null> {
  const [doses, weights] = await Promise.all([
    readCreatineDoses(db, owner, day),
    readNumbers(db, owner, "weigh_in", "weightKg", addDays(day, -28), day),
  ]);
  if (doses.size === 0) return null;
  const last = [...weights].sort((a, b) => a.day.localeCompare(b.day)).at(-1);
  return creatineOn(doses, day, last?.n ?? CREATINE_WEIGHT_KG);
}
