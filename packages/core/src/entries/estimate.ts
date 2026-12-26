/**
 * core/entries/estimate.ts — a meal «stima» typed in its box (FD-92, Q-277 (a)): its one line with
 * no food holds the label numbers per 100 of its amount. A verb through the door (PAT-24).
 */
import { and, eq, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entries, entryLines, entryLineValues, entryValues } from "../db/schema";
import { mealEstimateFits } from "../food/meal-estimate";
import { ownedBy, type Owner } from "../identity/owner";
import { isEaten } from "../kinds";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { lockedKind } from "./values";

/** A meal's one line with no food, its row locked with the entry; null: not a live «stima». */
export async function mealEstimateOf(w: Writer, id: string) {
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
 * its price (`MEAL_ESTIMATE_FIELDS`, W-55, W-56): the entry's one line with no food holds it per
 * 100 of its amount. `value` is the meal's total, as its box shows it: the line holds one serving,
 * so it is divided by the porzioni here (estimates-3). Answers the total it had (null: unknown);
 * undefined when not an estimate or one serving is out of bounds.
 */
export const setEstimateNumVerb = defineVerb({
  name: "setEstimateNum",
  input: z.object({ id: z.string(), field: z.string(), value: z.number().nullable() }),
  write: async (w, { id, field, value }) => {
    const l = await mealEstimateOf(w, id);
    if (!l) return undefined;
    const [s] = await w.db
      .select({ num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, w.owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, "servings"),
        ),
      );
    // none stored is one (FOOD-38)
    const servings = Number(s?.num) || 1;
    if (!mealEstimateFits(field, value === null ? 1 : value / servings)) return undefined;
    // what a number per 100 is multiplied by to be the total shown
    const times = (Number(l.q) / 100) * servings;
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
          // the column's 4 decimals: a third of a total comes back as the total typed
          num: String(+(value / times).toFixed(4)),
        },
      ]);
    return was ? +(Number(was.num) * times).toFixed(2) : null;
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

/** The name a live eaten entry has of its own, none of a saved one; undefined: it has none. */
async function ownLabel(w: Writer, id: string): Promise<string | undefined> {
  const kind = await lockedKind(w.db, w.owner, id);
  if (!kind || !isEaten(kind)) return undefined;
  const [row] = await w.db
    .select({ text: entryValues.text })
    .from(entryValues)
    .innerJoin(entries, eq(entries.id, entryValues.entryId))
    .where(
      and(
        ownedBy(entryValues, w.owner),
        eq(entryValues.entryId, id),
        eq(entryValues.field, "label"),
        isNull(entries.itemId),
      ),
    );
  return row?.text ?? undefined;
}

/** The longest name a «stima» logged by its name takes (`logEstimate`). */
const NAME_MAX = 120;

/**
 * A meal «stima» renamed on its voce (W-56: «non c'è modo di modificare il titolo di una stima una
 * volta che lo metti»): its line's name and the voce's own label, so it wins over the saved stima
 * it came from, which keeps its own. With foods in its place, or beside it, the name is the voce's
 * own label, of no saved meal. Answers the name it had; undefined when nothing changed.
 */
export const setEstimateNameVerb = defineVerb({
  name: "setEstimateName",
  input: z.object({ id: z.string(), name: z.string() }),
  write: async (w, { id, name: typed }): Promise<string | undefined> => {
    const name = typed.trim().replace(/\s+/g, " ");
    if (!name || name.length > NAME_MAX) return undefined;
    const l = await mealEstimateOf(w, id);
    const label = and(eq(entryValues.entryId, id), eq(entryValues.field, "label"))!;
    const was = l?.name ?? (await ownLabel(w, id));
    if (was === undefined) return undefined;
    if (l) await w.change(entryLines, eq(entryLines.id, l.id), { name });
    await w.drop(entryValues, label);
    await w.add(entryValues, [{ entryId: id, field: "label", text: name }]);
    return was;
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
