/**
 * core/food/ways.ts — a dish made in several ways (MOD-21, OBJ-88, Q-565 (b)): its ricette as the
 * marche are a food's. The dish's own row holds its first way; each further one is a row under it,
 * its lines whole. The dish reads their mean by the marche's own function (`brandMean`, FD-02,
 * Q-567 (a)), its uses and its life are their sum. Pure.
 */
import { lifeOf } from "../catalog/disused";
import { brandMean, useWeight } from "./brands";
import { MEAL_ESTIMATE_GRAMS, mealEstimateFood } from "./meal-estimate";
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

/** A ricetta with its foods, as its short name reads them. */
export type NamedWay = {
  id: string;
  name: string;
  foods: readonly { id: string; name: string; quantity: number; unit: string }[];
};

/**
 * What each ricetta is called beside its dish's title, which says the dish already: its own name
 * less the dish's («Insalata di riso, Mela» → «Mela»); where nothing or a number is left
 * («Insalata di riso 2»), the foods the others have not, two at most, else the first one all the
 * others have and it has not («Senza mandorle», Q-695 (a)), else its first amount that differs. By
 * id. Pure; nothing is written.
 */
export function wayLabels(dish: string, ways: readonly NamedWay[]): Map<string, string> {
  const big = (s: string) => s.charAt(0).toLocaleUpperCase("it") + s.slice(1);
  // one alone has no other to differ from
  if (ways.length === 1 && ways[0]!.foods.length > 0)
    return new Map([[ways[0]!.id, ways[0]!.name]]);
  return new Map(
    ways.map((w) => {
      const under = w.name.toLowerCase().startsWith(dish.toLowerCase());
      const left = (under ? w.name.slice(dish.length) : w.name).replace(
        /^[\s,·:–-]+/,
        "",
      );
      if (left && !/^\d+$/.test(left)) return [w.id, big(left)];
      const others = ways.filter((o) => o.id !== w.id).map((o) => o.foods);
      const own = w.foods.filter(
        (f) => !others.some((o) => o.some((x) => x.id === f.id)),
      );
      if (own.length)
        return [
          w.id,
          own
            .slice(0, 2)
            .map((f) => f.name)
            .join(", "),
        ];
      const without = others[0]?.find(
        (f) =>
          !w.foods.some((x) => x.id === f.id) &&
          others.every((o) => o.some((x) => x.id === f.id)),
      );
      // «TVP» keeps its capitals
      if (without)
        return [
          w.id,
          "Senza " +
            without.name.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLocaleLowerCase("it")),
        ];
      const moved = w.foods.find((f) =>
        others.some((o) => o.some((x) => x.id === f.id && x.quantity !== f.quantity)),
      );
      return [
        w.id,
        moved
          ? `${moved.name} ${String(moved.quantity).replace(".", ",")} ${moved.unit}`
          : w.name,
      ];
    }),
  );
}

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
 * The numbers of a dish's row: only those every ricetta with a number says. One that a ricetta lacks is
 * «at least» in the box (`meanPortion`), and a row has no place to say so: none, never too low or
 * too high (FD-06, W-56). Pure.
 */
export function saidByAll(
  ways: readonly Readonly<Record<string, number>>[],
  mean: Readonly<Record<string, number>>,
): Record<string, number> {
  const known = ways.filter((w) => Object.keys(w).length > 0);
  return Object.fromEntries(
    Object.entries(mean).filter(([f]) => known.every((w) => w[f] !== undefined)),
  );
}

/**
 * The dish as one portion of the mean way: every ricetta's lines, each at its share of the uses, so
 * whatever is a sum over lines (a macro's kinds, a micro, a limit) comes out as the ways' mean by the
 * one reader of a meal's lines. `eaten` gives a line's choice as it is eaten (its presets):
 * the same food prepared two ways stays two lines, in one ricetta too (W-260). A stima is a line of its totals. A way
 * with no food is unknown, never 0: it has no share (FD-06, W-244).
 */
export function meanPortion(
  all: readonly RecipeWay[],
  eaten: (line: RecipeWay["parts"][number]) => FoodChoice | undefined,
): { parts: RecipeChoice["parts"]; by: ReadonlyMap<string, FoodChoice> } {
  const ways = all.filter(hasFood);
  const uses = ways.reduce((n, w) => n + useWeight(w.weigh), 0);
  const by = new Map<string, FoodChoice>();
  const grams = new Map<string, number>();
  // the lines of typed numbers: what one does not say is a floor in the mean, never 0 (FD-06, W-56)
  const typed = new Map<string, FoodChoice>();
  const add = (key: string, food: FoodChoice, q: number) => {
    by.set(key, food);
    if (!food.foodId) typed.set(key, food);
    grams.set(key, (grams.get(key) ?? 0) + q);
  };
  for (const w of ways) {
    const share = useWeight(w.weigh) / uses;
    if (w.estimate) {
      add(w.key, mealEstimateFood(w, w.estimate), MEAL_ESTIMATE_GRAMS * share);
      continue;
    }
    for (const p of w.parts) {
      const food = eaten(p);
      if (food)
        add(p.key + "|" + (p.stati ?? []).join("+"), food, Number(p.quantity) * share);
    }
  }
  return {
    parts: [...grams].map(([key, q]) => {
      const mealEstimate = typed.get(key);
      return {
        key,
        quantity: String(+q.toFixed(6)),
        ...(mealEstimate ? { mealEstimate } : {}),
      };
    }),
    by,
  };
}
