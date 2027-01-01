/**
 * features/library/library.ts — Library's lists (V-07, first part): foods
 * and products per 100, saved meals per serving (their parts' totals), each
 * a row searched by its words and sorted by use, name, or a nutrient alone
 * or per 100 kcal (v1's metrics). Pure, so the list sorts as you tap.
 */
import type { PrepsOf } from "@/features/box/preps-row";
import { disusedChips } from "@lifeos/core/catalog/disused";
import type { Compound } from "@lifeos/core/food/compounds";
import type { Doubt } from "@lifeos/core/food/plausible";
import { F, type BoxDetails, type BoxEntry, type NutrientsData } from "@lifeos/kit";
import {
  eatenLine,
  fold,
  isOffered,
  usualQty,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "@lifeos/core/food/choices";
import { standardsByContext } from "@lifeos/core/engines/standard";
import { MEAL_ROLES, type MealRole } from "@lifeos/core/kinds/builtins";
import { lineTotals } from "@lifeos/core/food/totals";
import type { ExerciseRecords } from "@lifeos/core/training";
import type { ExerciseSet } from "./exercise-rows";
import { LABEL_FIELDS, type SortKey } from "@lifeos/core/kinds/catalog";
import { objects } from "@/i18n/objects";

/** A brand of a food as its open box shows it; `box` from the page, when the list is judged. */
export type Product = {
  key: string;
  /** Its id in the catalog, for «+» from it (§197). */
  id?: string;
  /** Its packs («500 g»; his §217), each with its size (§221) and price in cents (Q-52 (a)). */
  packs?: {
    id: string;
    name: string;
    size: number | null;
    cents?: number | null;
    /** Its «Valore per euro», 0–100, from its own price (his Q-55 (a)). */
    value?: number;
    /** Its barcode (FD-03), shown in the band when it is the one picked (W-40). */
    code?: string;
  }[];
  name: string;
  uses: number;
  perKg: number | null;
  /** Its label per 100: a food's values with its own on top. */
  values: Record<string, number>;
  /** Its score per 100 kcal, when the list is judged: which brand shows first (§130). */
  voto?: number;
  /** The score a meal's line would have with it, by the line's preps (`brandScores`, W-214). */
  scores?: Record<string, number>;
  /** Its own usual quantity (PAT-107); his own value is the food's. */
  usual?: LibraryRow["usual"];
};

/**
 * The brand a food's box shows first (his 20 Nov, §130): the most used; if none was ever used,
 * the best score; on a tie, the first made (the list keeps that order).
 */
export function pickProduct(ps: readonly Product[]): Product | undefined {
  let best: Product | undefined;
  const score = (p: Product) => p.voto ?? -1;
  for (const p of ps)
    if (
      !best ||
      p.uses > best.uses ||
      (p.uses === best.uses && best.uses === 0 && score(p) > score(best))
    )
      best = p;
  return best;
}

/** A food's open box (PAT-30 level 1), 100 g of it, read when it opens (`foodView`, W-10). */
export type FoodView = {
  food: {
    data: NutrientsData;
    nova?: number;
    /** The meals with it (or one of its brands), and how much in each (his §217). */
    usedIn?: { key: string; name: string; quantity: number; href: string }[];
    /** Values that cannot sit together, marked «da controllare» (FD-08). */
    doubts?: Doubt[];
    /** Its preps, each with its factors: a tap shows one, a hold sets its own (Q-336 (a)). */
    stati?: PrepsOf;
    /** The fields its brands hold: read from them, not edited on the food (ADR-0068, W-188). */
    held?: string[];
    /** An assunzione's own (FD-64): what a dose is called, its compounds per 100 (FD-65). */
    intake?: { doseName: string | null; per100: Partial<Record<Compound, number>> };
  };
  /** Each brand's own box, by its key (§130). */
  products: Record<
    string,
    {
      score?: LibraryRow["score"];
      data: NutrientsData;
      nova?: number;
      /** Its packs with their own label values, each judged as its own box (Q-153 (a)). */
      packs?: Record<string, { score?: LibraryRow["score"]; data: NutrientsData }>;
    }
  >;
};

export type LibraryRow = {
  key: string;
  /** Its page, when it has one. */
  href?: string;
  /** A food's id in the catalog, for «+» on its brands (§197). */
  foodId?: string;
  /** A food's unit, g or ml. */
  unit?: string;
  name: string;
  /** A food's products, or a saved meal's foods. */
  sub: string;
  /** Words it is found by and not shown: the names merged into it («Unisci»), and those of the
   *  meals it holds (Q-630 (a)): searching one shows every meal it is in. */
  also?: string;
  uses: number;
  /** Field → number: per 100 for a food, per serving for a saved meal. */
  values: Record<string, number>;
  /** What picks its drawing: a food's group or dish, an exercise's pattern and equipment. */
  of?: Record<string, string>;
  /** A food's score per 100 kcal (E7), when the page could judge it. */
  score?: {
    value: number | null;
    parts: { name: string; score: number; weight: number }[];
    missing: string[];
  };
  /** A saved meal whose voto is not known: its criteria, for the shut row (Q-636 (a)). */
  unscored?: { name: string; score: number; weight: number; unknown?: true }[];
  /** An exercise: its best e1RM per session, oldest first, and its facts in words (§130 next). */
  exercise?: {
    trend: { d: string; v: number }[];
    facts: string[];
    /** Its own values, each a tile changed in place (his §311, Q-51 (a)); null = not set. */
    set?: ExerciseSet;
    /** Its progress (TR-24, OBJ-45): the e1RM's state, and its change a month when known. */
    progress?: {
      state: "few" | "stable" | "rising" | "falling";
      n: number;
      perMonthPct?: number;
    };
    /** Its records (OBJ-63, TR-23), from its 3rd session; null before. */
    records?: ExerciseRecords | null;
    /** «Di solito» (PAT-107, MOD-51): sets, reps and load per session; the load per routine
     * only where it differs from the whole. */
    usual?: {
      sets: number | null;
      reps: number | null;
      load: number | null;
      byRoutine: { key: string; name: string; load: number }[];
    };
    /** The routines it is in (REL-22), most used first. */
    routines?: { key: string; name: string; uses: number }[];
    /** Its sessions, newest first (REL-20): day, routine, sets in words, best e1RM. */
    sessions?: {
      key: string;
      day: string;
      routine: string | null;
      sets: string;
      best: number | null;
      href: string | null;
      /** The session's id: what its tile picks (his 27 Nov). */
      id: string | null;
    }[];
    /** How to do it, his words (the catalog's guide). */
    guide?: string;
  };
  /** An ingrediente that was a typed pasto: it may be one again (W-56). */
  turns?: true;
  /** A cooked dish (Q-693 (a)): its ricetta, a way to it while it is live, and what it all weighed. */
  cooked?: { name: string; href?: string; grams: number; changed?: true };
  /** An «assunzione» (FD-64): no kcal shown on its row (his §240). */
  intake?: true;
  /** A food's usual quantity (MOD-51, PAT-107): his own, else learnt; each meal with 3 of its own. */
  usual?: { value: number; set: boolean; roles: { role: MealRole; value: number }[] };
  /** A food's brands, most used first: listed in its open box (his 20 Nov, §129). */
  products?: Product[];
  /** A food: shut, its strip per 100 g (his §236); open, `FoodView`, read then (W-10). */
  food?: { strip: { w: number; c: string }[] };
  /** A food whose box has a row of preps: its place is kept while the box reads (W-251). */
  prepped?: true;
  /** He hardly uses it (MOD-20, Q-300 (a)): under «Disusati», found by its name. */
  disused?: true;
  /** One of his preferiti by use (MOD-20, Q-313 (a)): a star on its row. */
  fav?: true;
  /**
   * Archived (Q-465 (D1), MOD-20): under «Disusati» too, the bin in the star's place; its box
   * opens to «Ripristina» and «Elimina» only — no values read, it is not offered to log.
   */
  archived?: true;
  /** What was archived of it, each its own such row: its marche and confezioni, its ricette. */
  gone?: LibraryRow[];
  /** Its object, for the verbs of its box's actions row (PAT-101, MOD-20). */
  obj?: { type: string; id: string; verbs: string[]; newHref: string; typeName: string };
  /** A saved meal: what its box holds when it opens in place (PAT-43), from the page. */
  meal?: MealInBox & {
    /**
     * A dish made in several ways (MOD-21, Q-565 (b)): its ricette, the most used first, each its
     * own box; the dish's is their mean (Q-567 (a)), with what they cost on average.
     */
    ways?: MealWay[];
    cents?: number;
  };
};

/** One ricetta of a dish, as its chip and the box it redraws need it. */
export type MealWay = Pick<LibraryRow, "values" | "score" | "unscored"> & {
  name: string;
  meal: MealInBox;
  /** Its own uses, where they are known: said while it is being joined. */
  uses?: number;
  /** In the dish once joined, not yet (2026-12-24-recipe-rough, R1). */
  planned?: true;
};

export type MealInBox = {
  id: string;
  estimate: boolean;
  data: NutrientsData;
  details: BoxDetails;
  parts: MealPart[];
  /** Its lines for the «Ingredienti» band (§169): each meal it holds × k with the foods it
   *  brings (MOD-23, Q-630 (a)), then its own foods, edited in place. */
  ingredients?: {
    held: { id: string; name: string; k: number; foods: MealFood[] }[];
    own: MealFood[];
  };
  /** What holds it, at any depth, through a cooked dish too: never offered inside it (no loop). */
  heldIn?: string[];
  /** A stima's «Usato in», as a food's: each pasto whose line it is, `quantity` its × k (W-56). */
  usedIn?: NonNullable<FoodView["food"]["usedIn"]>;
};

/** Whether «Registra» has something to log: a food or a stima's totals, in its usual ricetta (W-244). */
export const canLog = (m: NonNullable<LibraryRow["meal"]>): boolean => {
  const usual = m.ways?.[0]?.meal ?? m;
  return usual.estimate || usual.parts.length > 0;
};

/** A food of a meal in its «Ingredienti» band: the choice's key, its words and its amount. */
export type MealFood = {
  key: string;
  name: string;
  brand: string | null;
  /** The pack named on the line, its id and name (his Q-53 (a)). */
  pack?: { id: string; name: string };
  quantity: number;
  unit: string;
  /** Its ingredient's page, when it has one (§241 (g)). */
  href?: string;
  /** Its price in cents per 100 g or ml: its pack's, else its brand's or food's (FD-81). */
  centsPer100?: number;
  /** Its food's (or brand's) own score, as the day's rows (Q-184 (a), his 1 Dec). */
  score?: BoxEntry["score"];
  /** Its preset preps, the pick's keys (Q-410 (a)); none: the line as weighed. */
  stati?: string[];
  /** The marca it stores, no longer offered: which line it is (`lineAt`, W-260). */
  gone?: string;
};

/** One food of a meal, as its row says it. */
export type MealPart = {
  name: string;
  brand: string;
  quantity: string;
  unit: string;
  href: string | null;
  /** What picks its drawing (VIS-30): the food's group. */
  of: Record<string, string>;
};

/** Library's lists by their `?vista=`. */
export const LIBRARY_VIEWS = {
  cibi: "foods",
  pasti: "meals",
  esercizi: "exercises",
} as const;
export type LibraryView = (typeof LIBRARY_VIEWS)[keyof typeof LIBRARY_VIEWS];

/** The sort keys' words (PAT-42); which keys a type has is its registry entry's `list.sort`. */
export const SORTS: Record<SortKey, string> = {
  use: "Uso",
  score: "Voto",
  name: "Nome",
  kcal: "Kcal",
  protein: "Proteine",
  proteinPerKcal: "Proteine per 100 kcal",
  fibre: "Fibre",
};
export type { SortKey };
/** A sort's way: `down` from the highest (or from Z), `up` from the lowest (or from A). */
export type SortDir = "down" | "up";
/** The way a key starts on: a name from A, a number from the highest (his W-21: both ways). */
export const firstDir = (s: SortKey): SortDir => (s === "name" ? "up" : "down");

const nums = (v: Record<string, string>) =>
  Object.fromEntries(Object.entries(v).map(([f, x]) => [f, Number(x)]));

/** A food's «Di solito» (PAT-107): his own value hides the learnt meals (it wins in every one). */
function usualOf(f: FoodChoice): Pick<LibraryRow, "usual"> {
  const u = usualQty(f);
  if (!u || u.source === "default") return {};
  const set = u.source === "set";
  const roles = set
    ? []
    : standardsByContext(f.recent ?? [], MEAL_ROLES).map((r) => ({
        role: r.ctx,
        value: r.standard.value,
      }));
  // a meal's tile only where it differs from the usual: never the same number twice (his 24 Nov,
  // grow in place, no repeats; on his 25 Nov export every meal tile repeated it otherwise)
  const differ = roles.filter((r) => r.value !== u.value);
  return { usual: { value: u.value, set, roles: differ } };
}

/** The name today of the row with this object id (`?apri=`, his §369), or of the dish whose
 *  ricetta it is; or undefined. */
export const nameOfId = (rows: readonly LibraryRow[], id: string) =>
  rows.find((r) => r.obj?.id === id || r.meal?.ways?.some((w) => w.meal.id === id))?.name;

/** The foods, each once: its products (ADR-0055) are counted under it, their uses added. */
export function foodRows(foods: readonly FoodChoice[]): LibraryRow[] {
  const products = foods.filter((f) => f.productId !== null);
  return foods
    .filter((f) => f.productId === null && isOffered(f))
    .map((f) => {
      const own = products.filter((p) => p.foodId === f.foodId);
      return {
        key: f.key,
        ...(f.foodId ? { href: "/cibo/cibo/" + f.foodId, foodId: f.foodId } : {}),
        unit: f.unit,
        name: f.name,
        sub:
          own.length === 0 ? "" : own.length === 1 ? "1 marca" : own.length + " marche",
        uses: f.uses + own.reduce((n, p) => n + p.uses, 0),
        values: nums(withEdible(f)),
        ...(f.intake ? { intake: true as const } : {}),
        ...(f.portion ? { turns: true as const } : {}),
        ...usualOf(f),
        ...(own.length
          ? {
              // In the order they were made (his «la prima inserita»); the box picks the first shown.
              products: own.map((p) => {
                // Its own price only (PRD-22): typed on it or from its packs, never its food's. It
                // was «differs from the cibo's», so a food priced by its one brand hid it (§317).
                const mine = p.ownPrice === true;
                const c = Number(p.per100["cents"]);
                return {
                  key: p.key,
                  ...(p.productId ? { id: p.productId } : {}),
                  name: p.brand ?? p.name,
                  uses: p.uses,
                  // cents per 100 g → € per kg
                  perKg: mine && Number.isFinite(c) && c > 0 ? c / 10 : null,
                  values: nums(withEdible(p)),
                  ...usualOf(p),
                };
              }),
            }
          : {}),
        ...(f.drawing ? { of: f.drawing } : {}),
      };
    });
}

export function recipeRows(
  recipes: readonly RecipeChoice[],
  foods: readonly FoodChoice[],
): LibraryRow[] {
  const by = new Map(foods.map((f) => [f.key, f]));
  return recipes.map((r) => {
    if (r.estimate)
      return {
        key: r.key,
        href: "/cibo/pasto/" + r.recipeId,
        name: r.name,
        sub: "stima",
        uses: r.uses,
        values: nums(r.estimate),
      };
    // a line with a preset counts as eaten after it, as the box reads it (Q-410 (a))
    const parts = r.parts.flatMap((p) => {
      const f = eatenLine(p, by);
      return f ? [{ quantity: p.quantity, values: weighed(f), name: f.name }] : [];
    });
    return {
      key: r.key,
      href: "/cibo/pasto/" + r.recipeId,
      name: r.name,
      sub: parts.map((p) => p.name).join(", "),
      uses: r.uses,
      values: nums(lineTotals(parts)),
    };
  });
}

/** What a list sorts and searches: a row of any type has a name and a use; the rest when it has it. */
export type SortRow = Pick<LibraryRow, "name" | "uses"> &
  Partial<Pick<LibraryRow, "sub" | "also" | "values" | "score" | "disused">>;

/** The sort's number for a row; null when the row has no value for it. */
export function sortValue(r: SortRow, s: SortKey): number | null {
  const values = r.values ?? {};
  if (s === "proteinPerKcal") {
    const k = values["kcal"];
    const p = values["protein"];
    return k && p !== undefined ? (p / k) * 100 : null;
  }
  if (s === "use" || s === "name") return null;
  if (s === "score") return r.score?.value ?? null;
  return values[s] ?? null;
}

const UNITS: Partial<Record<SortKey, string>> = {
  kcal: "kcal",
  protein: "g",
  proteinPerKcal: "g",
  fibre: "g",
};

/** The days «Più usati» counts in the Library (his §241 (k): «il conto negli ultimi 30 giorni»). */
export const LIBRARY_USE_DAYS = 30;

/** The number in a row's tile for the sort (PAT-42): the sort's own number, never one the row
 *  shows elsewhere — by score it is the kcal, the chip has the score (his §241 (c)); «Più usati»
 *  shows the count of the last 30 days on foods and meals (§241 (k)); an intake no kcal (§240). */
export function headValue(
  r: LibraryRow,
  sort: SortKey,
  tab: "foods" | "intakes" | "meals" | "exercises",
): string | null {
  if (sort === "use") return F.plural(r.uses, "volta", "volte");
  // an exercise has no number of its own beside its score (his 27 Nov: «non mi serve a nulla
  // sapere i kg»): by name or by score, the chip alone
  if (tab === "exercises") return null;
  const s = sort === "name" || sort === "score" ? "kcal" : sort;
  if (r.intake && s === "kcal") return null;
  const v = sortValue(r, s);
  return v === null
    ? "—"
    : F.num(v, UNITS[s] ?? "") +
        (s === "proteinPerKcal" || tab !== "foods" ? "" : "/100");
}

/**
 * Rows holding every word typed, in the sort's order and way (PAT-42; his W-21: «sia in modo
 * crescente che decrescente»). Whatever the way: the name typed exactly comes first, a row with
 * no value for the key last, and equal rows go by name.
 */
/** A list's pick before he taps: its type's first key, that key's first way, no chip on. */
export const firstPick = (keys: readonly SortKey[]) => ({
  sort: keys[0]! as string,
  way: firstDir(keys[0]!),
  chips: [] as string[],
});

/**
 * The Library's rows for the one collection (MOD-66): searched by their name, what the line
 * shows (brands, foods) and the names merged in; their number for each declared key.
 */
export function collectionRows<R extends SortRow & { key: string }, N>(
  rows: readonly R[],
  keys: readonly SortKey[],
  nodeOf: (r: R) => N,
) {
  return rows.map((r) => ({
    id: r.key,
    name: r.name,
    words: [r.sub ?? "", r.also ?? ""].filter(Boolean),
    uses: r.uses,
    ...disusedChips(r),
    values: Object.fromEntries(keys.map((k) => [k, sortValue(r, k)])),
    node: nodeOf(r),
  }));
}

export function listRows<R extends SortRow>(
  rows: readonly R[],
  query: string,
  s: SortKey,
  dir: SortDir = firstDir(s),
): R[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const byName = (a: R, b: R) => a.name.localeCompare(b.name, "it");
  const way = dir === "down" ? 1 : -1;
  return rows
    .filter((r) =>
      words.every((w) =>
        fold(r.name + " " + (r.sub ?? "") + " " + (r.also ?? "")).includes(w),
      ),
    )
    .sort((a, b) => {
      // The one whose name is exactly what was typed comes first (a kin's name tapped, §160).
      const exact = (r: R) => (fold(r.name) === fold(query.trim()) ? 0 : 1);
      if (exact(a) !== exact(b)) return exact(a) - exact(b);
      if (s === "name") return -way * byName(a, b);
      if (s === "use") return way * (b.uses - a.uses) || byName(a, b);
      const x = sortValue(a, s);
      const y = sortValue(b, s);
      if (x === null || y === null)
        return (x === null ? 1 : 0) - (y === null ? 1 : 0) || byName(a, b);
      return way * (y - x) || byName(a, b);
    });
}

/** A food's values per 100, in the label's order: [field, words, unit]. */
export const FOOD_FIELDS: [string, string, string][] = LABEL_FIELDS.map((f) => [
  f.key,
  objects.fields["food"]![f.key]!,
  "unit" in f ? f.unit : "",
]);

export type FoodPage = {
  name: string;
  unit: string;
  per100: Record<string, string>;
  products: {
    id: string;
    brand: string;
    uses: number;
    /** Its label values that differ from the food's mean, in words («proteine 14 g»). */
    differs: string[];
    /** Price per kg (or l) of its prices, when any. */
    perKg: number | null;
  }[];
  /** No brand chosen: the mean of how many brands, the spread per field, the uncertain ones. */
  brands: FoodChoice["brands"] | null;
  /** The saved meals with it, and how much of it each has. */
  meals: { id: string; name: string; quantity: string }[];
};

/** Its values per 100 g eaten with its «parte edibile» beside them, for its tile (FD-09). */
const withEdible = (c: FoodChoice): Record<string, string> =>
  c.edible ? { ...c.per100, edible: c.edible } : c.per100;

/** Cents per 100 g/ml → euro per kg/l. */
export const perKg = (centsPer100: string | undefined | null): number | null =>
  centsPer100 == null || centsPer100 === "" ? null : Number(centsPer100) / 10;

/** A food's page (V-07, first part): its values, its products, the saved meals that use it. */
export function foodPage(
  foods: readonly FoodChoice[],
  recipes: readonly RecipeChoice[],
  foodId: string,
): FoodPage | null {
  const food = foods.find((f) => f.foodId === foodId && f.productId === null);
  if (!food || !isOffered(food)) return null;
  const keys = new Set(foods.filter((f) => f.foodId === foodId).map((f) => f.key));
  return {
    name: food.name,
    unit: food.unit,
    per100: food.per100,
    products: foods
      .filter((f) => f.foodId === foodId && f.productId !== null)
      .map((f) => ({
        id: f.productId!,
        brand: f.brand ?? "",
        uses: f.uses,
        differs: FOOD_FIELDS.flatMap(([k, words, unit]) =>
          k !== "nova" &&
          f.per100[k] !== undefined &&
          food.brands &&
          food.brands.count > 1 &&
          Number(f.per100[k]) !== Number(food.per100[k])
            ? [words.toLowerCase() + " " + F.num(Number(f.per100[k]), unit)]
            : [],
        ),
        perKg: perKg(f.per100["cents"]),
      })),
    brands: food.brands ?? null,
    meals: recipes.flatMap((r) => {
      const part = r.parts.find((p) => keys.has(p.key));
      return part ? [{ id: r.recipeId, name: r.name, quantity: part.quantity }] : [];
    }),
  };
}

export type MealPage = {
  name: string;
  uses: number;
  /** A saved estimate: typed totals, no foods. */
  estimate: boolean;
  parts: MealPart[];
  totals: Record<string, number>;
};

/** A saved meal's page (V-07, first part): its foods and quantities, its totals per serving. */
export function mealPage(
  foods: readonly FoodChoice[],
  recipes: readonly RecipeChoice[],
  recipeId: string,
): MealPage | null {
  const r = recipes.find((x) => x.recipeId === recipeId);
  if (!r) return null;
  const by = new Map(foods.map((f) => [f.key, f]));
  return {
    name: r.name,
    uses: r.uses,
    estimate: r.estimate !== undefined,
    parts: r.parts.flatMap((p) => {
      const f = by.get(p.key);
      return f
        ? [
            {
              name: f.name,
              brand: f.brand ?? "",
              quantity: p.quantity,
              unit: f.unit,
              href: f.foodId ? "/cibo/cibo/" + f.foodId : null,
              of: f.drawing ?? {},
            },
          ]
        : [];
    }),
    totals: recipeRows([r], foods)[0]!.values,
  };
}

export {
  exerciseRows,
  exerciseUsual,
  setsWords,
  type ExerciseSet,
} from "./exercise-rows";

/** Words too common in food names to say two foods are the same. */
const COMMON = new Set([
  "con",
  "senza",
  "alla",
  "allo",
  "alle",
  "agli",
  "del",
  "della",
  "dei",
  "delle",
  "fresco",
  "fresca",
  "fresche",
  "freschi",
  "intero",
  "intera",
  "light",
  "bio",
]);
const meaningful = (name: string) =>
  fold(name)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !COMMON.has(w));

/**
 * Foods that may be the same as this one («Unisci», capture.md §4): another
 * food (not a product) whose name holds the head word of this one's, or the
 * other way round. Italian food names start with what the food is («Caffè
 * macinato», «Capsula Caffè», «Latte scremato»): an adjective in common
 * («macinato») is not enough. The person decides; most alike first.
 */
export function foodTwins(
  foods: readonly FoodChoice[],
  foodId: string,
): { id: string; name: string }[] {
  const me = foods.find((f) => f.foodId === foodId && f.productId === null);
  if (!me || !isOffered(me)) return [];
  const mine = meaningful(me.name);
  if (mine.length === 0) return [];
  return foods
    .filter(
      (f) => f.productId === null && f.foodId && f.foodId !== foodId && isOffered(f),
    )
    .map((f) => {
      const theirs = meaningful(f.name);
      const head = theirs.includes(mine[0]!) || (!!theirs[0] && mine.includes(theirs[0]));
      return {
        id: f.foodId!,
        name: f.name,
        head,
        // Same first word («Latte …» and «Latte …») before a name that only holds it.
        same: theirs[0] === mine[0],
        shared: theirs.filter((w) => mine.includes(w)).length,
      };
    })
    .filter((f) => f.head)
    .sort(
      (a, b) =>
        Number(b.same) - Number(a.same) ||
        b.shared - a.shared ||
        a.name.localeCompare(b.name, "it"),
    )
    .map(({ id, name }) => ({ id, name }));
}

/**
 * The person's foods a scanned product is likely a brand of (ADR-0060 «È una
 * marca di un tuo cibo?»): the share of the product name's words (4+ letters,
 * accents ignored) that the food's name has, best first; at most 4, none under
 * half the words.
 */
export function likelyFoods(
  name: string,
  foods: readonly FoodChoice[],
): { foodId: string; name: string }[] {
  const words = (x: string) =>
    fold(x)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);
  const want = new Set(words(name));
  if (want.size === 0) return [];
  return foods
    .filter((f) => f.productId === null && f.foodId && isOffered(f))
    .map((f) => {
      const have = words(f.name);
      const hit = have.filter((w) =>
        [...want].some((x) => x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5))),
      ).length;
      return {
        foodId: f.foodId!,
        name: f.name,
        score: hit / Math.max(want.size, have.length),
      };
    })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ foodId, name: n }) => ({ foodId, name: n }));
}
