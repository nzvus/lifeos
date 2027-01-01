/**
 * core/food/cooked-circle.ts — no circle through a cooked dish (W-286 (2b), MOD-23): an ingrediente made
 * of a ricetta is never put in that ricetta, nor in one it holds, at any depth.
 */
import { sql, type SQL } from "drizzle-orm";
import { catalogItems, catalogParts } from "../db/schema";
import type { Owner } from "../identity/owner";
import { madeOf } from "../kinds/traits";
import type { RecipeChoice } from "./choices";

/**
 * Whether one of these things, put in the pasto, would hold it: asked inside another read, as a column.
 * What the pasto holds already is not asked, so an old circle never stops a change of its other lines.
 */
export function circles(
  owner: Owner,
  mealId: string,
  putIn: readonly string[],
): SQL<boolean> {
  if (putIn.length === 0) return sql<boolean>`false`;
  const [ids, meals] = [putIn, madeOf("food")].map((xs) =>
    sql.join(
      xs.map((x) => sql`${x}`),
      sql`, `,
    ),
  );
  return sql<boolean>`exists (
    with recursive holds(id, part) as (
      select item_id, part_item_id from ${catalogParts} where user_id = ${owner.id}
      union all
      select f.id, f.based_on_id from ${catalogItems} f join ${catalogItems} d
        on d.id = f.based_on_id and d.user_id = f.user_id and d.catalog in (${meals})
        where f.user_id = ${owner.id} and f.catalog = 'food'
    ), reached(id) as (
      select i.id from ${catalogItems} i where i.user_id = ${owner.id} and i.id in (${ids})
        and not exists (select from holds h where h.id = ${mealId}::uuid and h.part = i.id)
      union select h.part from holds h join reached r on r.id = h.id
    ) select from reached where id = ${mealId}::uuid)`;
}

/** What a pasto's «+» does not offer: the foods and pasti that hold it, through a cooked one. Pure. */
export function holdCooked(
  mealId: string,
  /** Every ricetta, each its own (`titledWays`). */
  meals: readonly Pick<RecipeChoice, "recipeId" | "parts" | "parents">[],
  /** Each cooked food's ricetta. */
  cooked: ReadonlyMap<string, { recipeId: string }>,
): string[] {
  if (cooked.size === 0) return [];
  const holds = new Map<string, string[]>(
    meals.map((m) => [
      m.recipeId,
      [
        ...(m.parents ?? []).map((p) => p.id),
        ...m.parts.map((p) => p.key.split(":")[0]!),
      ],
    ]),
  );
  for (const [food, { recipeId }] of cooked) holds.set(food, [recipeId]);
  const out = new Set([mealId]);
  for (let n = 0; n !== out.size;) {
    n = out.size;
    for (const [id, its] of holds) if (its.some((x) => out.has(x))) out.add(id);
  }
  out.delete(mealId);
  return [...out];
}
