/**
 * core/food/weigh-dish.ts — a ricetta's cooked weight typed in its box (W-159, Q-699 (a), FD-74): two
 * values of it, what the whole dish weighs and what its foods weighed as they went in
 * (`dish-weight.ts`). No day is written: a voce holds its own. Refused as where a cooked dish is made an
 * ingrediente (`weighs`, Q-693 (a)). One verb through the door (PAT-24).
 */
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogValues } from "../db/schema";
import type { Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { lockOwner } from "../sync/list";
import { call, defineVerb } from "../verbs/door";
import { readCookable, type CookRefusal } from "./cook";
import { weighs } from "./cooked";
import { DISH_WEIGHT_FIELDS, weightRows } from "./dish-weight";

export const weighDishVerb = defineVerb({
  name: "weighDish",
  input: z.object({ id: z.uuid(), grams: z.number().finite(), today: isoDay }),
  /** Why not; null: written. */
  write: async (w, { id, grams, today }): Promise<CookRefusal | null> => {
    await lockOwner(w.db, w.owner);
    const r = (await readCookable(w.db, w.owner, today, [id])).get(id);
    if (!r) return "gone";
    // a typed pasto among its lines has no weight of its own to add up
    if (!r.pot || r.parts.some((p) => p.mealEstimate)) return "empty";
    if (!weighs(r.pot, grams)) return "weight";
    await w.drop(
      catalogValues,
      and(
        eq(catalogValues.itemId, id),
        inArray(catalogValues.field, [...DISH_WEIGHT_FIELDS]),
      )!,
    );
    const two = (n: number) => +n.toFixed(2);
    const weight = { grams: two(grams), from: two(r.pot.raw) };
    await w.add(
      catalogValues,
      weightRows(weight).map((v) => ({ itemId: id, ...v })),
    );
    return null;
  },
});

export const weighDish = (
  db: Db,
  owner: Owner,
  p: z.infer<typeof weighDishVerb.input>,
): Promise<CookRefusal | null> => call(db, owner, weighDishVerb, p);
