/** core/food/test-turn.ts — what the tests of «Tipo» compare: a day as its numbers read. */
import { readDays } from "../day/read";
import type { Db } from "../db/db";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { readFoodChoices, readFoodEstimates } from "./catalog";
import { lineEstimates, macroKinds } from "./kinds";
import { dayMicros } from "./micros";
import { lineTotals } from "./totals";

/** Each voce of the day as its numbers read: totals, micros, kinds. */
export async function dayNumbers(db: Db, a: Owner, day: IsoDate) {
  const [d] = await readDays(db, a, day, day);
  const est = await readFoodEstimates(
    db,
    a,
    d!.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
    await readFoodChoices(db, a, day),
  );
  return d!.entries.map((e) => {
    const lines = d!.lines
      .filter((l) => l.entryId === e.id)
      .map((l) => {
        const values = Object.fromEntries(
          d!.lineValues.filter((v) => v.lineId === l.id).map((v) => [v.field, v.num]),
        );
        const estimates = lineEstimates({ ...l, values }, est);
        return { quantity: l.quantity, values, ...(estimates ? { estimates } : {}) };
      });
    const near = (o: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(o).map(([k, v]) => [
          k,
          // sodium is the salt × 400: whole mg
          Number(Number(v).toFixed(k === "na" ? 0 : 2)),
        ]),
      );
    return {
      id: e.id,
      totals: near(lineTotals(lines)),
      micros: near(dayMicros([{ servings: null, lines }]) as never),
      kinds: Object.values(macroKinds(lines)).map(near),
    };
  });
}
