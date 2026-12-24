/**
 * core/entries/estimate.ts — a meal «stima» typed in its box (FD-92, Q-277 (a)): its one line with
 * no food holds the label numbers per 100 of its amount. A verb through the door (PAT-24).
 */
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entryLines, entryLineValues, entryValues } from "../db/schema";
import { mealEstimateFits } from "../food/meal-estimate";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { lockedKind } from "./values";

/** A meal's one line with no food, its row locked with the entry; null: not a live «stima». */
async function mealEstimateOf(w: Writer, id: string) {
  if ((await lockedKind(w.db, w.owner, id)) !== "meal") return null;
  const lines = await w.db
    .select({
      id: entryLines.id,
      itemId: entryLines.itemId,
      name: entryLines.name,
      q: entryLines.quantity,
    })
    .from(entryLines)
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)));
  const [l] = lines;
  return lines.length === 1 && l && l.itemId === null && Number(l.q) > 0 ? l : null;
}

/**
 * One number of a meal «stima» typed in its box (FD-92, Q-277 (a)) — its label, a kind, a micro,
 * its price (`MEAL_ESTIMATE_FIELDS`, W-55, W-56): the entry's one line
 * with no food holds it per 100 of its amount. Answers what it held (null: unknown) for
 * «Annulla»; undefined when not an estimate or out of bounds.
 */
export const setEstimateNumVerb = defineVerb({
  name: "setEstimateNum",
  input: z.object({ id: z.string(), field: z.string(), value: z.number().nullable() }),
  write: async (w, { id, field, value }) => {
    if (!mealEstimateFits(field, value ?? 0)) return undefined;
    const l = await mealEstimateOf(w, id);
    if (!l) return undefined;
    const where = and(
      eq(entryLineValues.lineId, l.id),
      eq(entryLineValues.field, field),
    )!;
    const [was] = await w.db
      .select({ num: entryLineValues.num })
      .from(entryLineValues)
      .where(and(ownedBy(entryLineValues, w.owner), where));
    await w.drop(entryLineValues, where);
    if (value !== null)
      await w.add(entryLineValues, [
        {
          lineId: l.id,
          field,
          num: String(+((value * 100) / Number(l.q)).toFixed(4)),
        },
      ]);
    return was ? +((Number(was.num) * Number(l.q)) / 100).toFixed(4) : null;
  },
});

export async function setEstimateNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number | null,
): Promise<number | null | undefined> {
  // not a number (NaN, ∞): nothing changes, as before the door (the verb refuses it)
  if (value !== null && !Number.isFinite(value)) return undefined;
  return call(db, owner, setEstimateNumVerb, { id, field, value });
}

/** The longest name a «stima» logged by its name takes (`logEstimate`). */
const NAME_MAX = 120;

/**
 * A meal «stima» renamed on its voce (W-56: «non c'è modo di modificare il titolo di una stima una
 * volta che lo metti»): its line's name and the voce's own label, so it wins over the saved stima
 * it came from, which keeps its own. Answers the name it had; undefined when nothing changed.
 */
export const setEstimateNameVerb = defineVerb({
  name: "setEstimateName",
  input: z.object({ id: z.string(), name: z.string() }),
  write: async (w, { id, name: typed }): Promise<string | undefined> => {
    const name = typed.trim().replace(/\s+/g, " ");
    if (!name || name.length > NAME_MAX) return undefined;
    const l = await mealEstimateOf(w, id);
    if (!l) return undefined;
    const label = and(eq(entryValues.entryId, id), eq(entryValues.field, "label"))!;
    await w.change(entryLines, eq(entryLines.id, l.id), { name });
    await w.drop(entryValues, label);
    await w.add(entryValues, [{ entryId: id, field: "label", text: name }]);
    return l.name;
  },
});

export function setEstimateName(
  db: Db,
  owner: Owner,
  id: string,
  name: string,
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
): Promise<string | undefined> {
  return call(db, owner, setEstimateNameVerb, { id, name }, into);
}
