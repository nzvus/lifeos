/**
 * core/food/ways.ts — a dish made in several ways (MOD-21, OBJ-88, Q-565 (b)): its ricette as the
 * marche are a food's. The dish's own row holds its first way; each further one is a row under it,
 * its lines whole. The dish reads their mean by the marche's own function (`brandMean`, FD-02,
 * Q-567 (a)), its uses and its life are their sum. Pure.
 */
import { lifeOf } from "../catalog/disused";
import { brandMean, useWeight } from "./brands";
import { hasFood, type FoodChoice, type RecipeChoice, type RecipeWay } from "./choices";

/**
 * The dishes, each with its ricette when it has a second one, the most used first, then by name: the
 * one on when its box opens and the one a tap on the dish logs, the same everywhere; one with no food
 * left is last, whatever its uses (W-244). A dish made one way is as it was. `choices`: every live
 * meal offered, dishes and ricette alike; `rows`: the dish a ricetta is under.
 */
export function withWays(
  choices: readonly RecipeChoice[],
  rows: readonly { id: string; name: string; dishId: string | null }[],
  /** Its uses in the last 90 days, by id. */
  weigh: ReadonlyMap<string, number>,
  /** The dish's own name for its first way; none: the dish's. */
  firstName: ReadonlyMap<string, string>,
): RecipeChoice[] {
  if (!rows.some((r) => r.dishId !== null)) return [...choices];
  const by = new Map(choices.map((c) => [c.recipeId, c]));
  const under = new Map<string, RecipeChoice[]>();
  for (const r of rows) {
    const c = r.dishId !== null ? by.get(r.id) : undefined;
    if (c) under.set(r.dishId!, [...(under.get(r.dishId!) ?? []), c]);
  }
  return rows
    .filter((r) => r.dishId === null)
    .flatMap((r): RecipeChoice[] => {
      const own = by.get(r.id);
      const more = under.get(r.id) ?? [];
      if (more.length === 0) return own ? [own] : [];
      const ways: RecipeWay[] = [
        ...(own ? [{ ...own, name: firstName.get(r.id) ?? r.name }] : []),
        ...more,
      ]
        .map((w) => ({ ...w, weigh: weigh.get(w.recipeId) ?? 0 }))
        .sort(
          (a, b) =>
            Number(hasFood(b)) - Number(hasFood(a)) ||
            b.weigh - a.weigh ||
            a.name.localeCompare(b.name, "it"),
        );
      const { weigh: _weigh, ...usual } = ways[0]!;
      const life = lifeOf(ways.flatMap((w) => (w.life ? [w.life] : [])));
      return [
        {
          ...usual,
          key: "recipe:" + r.id,
          recipeId: r.id,
          name: r.name,
          uses: ways.reduce((n, w) => n + w.uses, 0),
          ...(life ? { life } : {}),
          ways,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}

/** Every way to make every dish, each its own meal: what an id names (a voce's, a held line's). */
export const everyWay = (recipes: readonly RecipeChoice[]): RecipeChoice[] =>
  recipes.flatMap((r): readonly RecipeChoice[] => r.ways ?? [r]);

/**
 * The same, each further ricetta said with its dish («Torta · mele»): where it stands alone among
 * other things, a list of the add or of «Usato in». The dish's own row is its first way.
 */
export const wayTitle = (
  dish: Pick<RecipeChoice, "name">,
  way: Pick<RecipeChoice, "name">,
) => (way.name === dish.name ? dish.name : dish.name + " · " + way.name);
export const titledWays = (recipes: readonly RecipeChoice[]): RecipeChoice[] =>
  recipes.flatMap((r): RecipeChoice[] =>
    r.ways ? r.ways.map((w) => ({ ...w, name: wayTitle(r, w) })) : [r],
  );

/** What a tap on a dish logs: its most used ricetta (`withWays` puts it first), or itself. */
export const usualWay = (r: RecipeChoice): RecipeChoice => r.ways?.[0] ?? r;

/** The dish an id is of: its own, or one of its ricette's. */
export const dishOf = (recipes: readonly RecipeChoice[], id: string) =>
  recipes.find((r) => r.recipeId === id || r.ways?.some((w) => w.recipeId === id));

/**
 * Some numbers of a dish's ricette as the dish's (FD-02): each the mean of the ways that have it, by
 * use, as a food reads its marche.
 */
export function waysMean(
  ways: readonly { weigh: number; values: Readonly<Record<string, number>> }[],
): Record<string, number> {
  const mean = brandMean(
    ways.map((w) => ({
      uses: w.weigh,
      per100: Object.fromEntries(
        Object.entries(w.values).map(([f, v]) => [f, String(v)]),
      ),
    })),
  );
  return Object.fromEntries(
    Object.entries(mean?.per100 ?? {}).map(([f, v]) => [f, Number(v)]),
  );
}

/**
 * The dish as one portion of the mean way: every ricetta's lines, each at its share of the uses, so
 * whatever is a sum over lines (a macro's kinds, a micro, a limit) comes out as the ways' mean by the
 * one reader of a meal's lines. `eaten` gives a way's choices as its own lines are eaten (its
 * presets): the same food prepared two ways stays two lines. A stima is a line of its totals. A way
 * with no food is unknown, never 0: it has no share (FD-06, W-244).
 */
export function meanPortion(
  all: readonly RecipeWay[],
  eaten: (way: RecipeWay) => ReadonlyMap<string, FoodChoice>,
): { parts: RecipeChoice["parts"]; by: ReadonlyMap<string, FoodChoice> } {
  const ways = all.filter(hasFood);
  const uses = ways.reduce((n, w) => n + useWeight(w.weigh), 0);
  const by = new Map<string, FoodChoice>();
  const grams = new Map<string, number>();
  const add = (key: string, food: FoodChoice, q: number) => {
    by.set(key, food);
    grams.set(key, (grams.get(key) ?? 0) + q);
  };
  for (const w of ways) {
    const share = useWeight(w.weigh) / uses;
    if (w.estimate) {
      add(w.key, estimateFood(w, w.estimate), 100 * share);
      continue;
    }
    const foods = eaten(w);
    for (const p of w.parts) {
      const food = foods.get(p.key);
      if (food)
        add(p.key + "|" + (p.stati ?? []).join("+"), food, Number(p.quantity) * share);
    }
  }
  return {
    parts: [...grams].map(([key, q]) => ({ key, quantity: String(+q.toFixed(6)) })),
    by,
  };
}

/** A stima's totals as a food of 100 g, as its voce's one line is (FOOD-41). */
const estimateFood = (w: RecipeWay, per100: Record<string, string>): FoodChoice => ({
  key: w.key,
  foodId: null,
  productId: null,
  name: w.name,
  brand: null,
  unit: "g",
  per100,
  uses: 0,
  lastQty: null,
});
