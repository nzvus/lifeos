/**
 * features/library/library.ts — Libreria's lists (V-07, first part): foods
 * and products per 100, saved meals per serving (their parts' totals), each
 * a row searched by its words and sorted by use, name, or a nutrient alone
 * or per 100 kcal (v1's metrics). Pure, so the list sorts as you tap.
 */
import type { Doubt } from "@/core/food/plausible";
import { F, type BoxDetails, type NutrientsData } from "@lifeos/kit";
import { fold, usualQty, type FoodChoice, type RecipeChoice } from "@/core/food/choices";
import { standardsByContext } from "@/core/engines/standard";
import { MEAL_ROLES, type MealRole } from "@/core/kinds/builtins";
import { lineTotals } from "@/core/food/totals";
import type { ExerciseSession } from "@/core/training";
import { LABEL_FIELDS } from "@/core/kinds/catalog";
import { objects } from "@/i18n/objects";
import type { MealKin } from "./kin";

/** A marca of a cibo as its open box shows it; `box` from the page, when the list is judged. */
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
  }[];
  name: string;
  uses: number;
  perKg: number | null;
  /** Its label per 100: a cibo's values with its own on top. */
  values: Record<string, number>;
  box?: { score?: LibraryRow["score"]; data: NutrientsData; nova?: number };
  /** Its own usual quantity (PAT-107); his own value is the cibo's. */
  usual?: LibraryRow["usual"];
};

/**
 * The marca a cibo's box shows first (his 20 Nov, §130): the most used; if none was ever used,
 * the best voto; on a tie, the first made (the list keeps that order).
 */
export function pickProduct(ps: readonly Product[]): Product | undefined {
  let best: Product | undefined;
  const voto = (p: Product) => p.box?.score?.value ?? -1;
  for (const p of ps)
    if (
      !best ||
      p.uses > best.uses ||
      (p.uses === best.uses && best.uses === 0 && voto(p) > voto(best))
    )
      best = p;
  return best;
}

export type LibraryRow = {
  key: string;
  /** Its page, when it has one. */
  href?: string;
  /** A food's id in the catalog, for «+» on its marche (§197). */
  foodId?: string;
  /** A food's unit, g or ml. */
  unit?: string;
  name: string;
  /** A food's products, or a saved meal's foods. */
  sub: string;
  /** Words it is found by and not shown: the names merged into it («Unisci»). */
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
  /** An esercizio: its best e1RM per session, oldest first, and its facts in words (§130 next). */
  exercise?: {
    trend: { d: string; v: number }[];
    facts: string[];
    /** Its own values, each a tile changed in place (his §311, Q-51 (a)); null = not set. */
    set?: ExerciseSet;
  };
  /** An «assunzione» (FD-64): no kcal shown on its row (his §240). */
  intake?: true;
  /** A cibo's usual quantity (MOD-51, PAT-107): his own, else learnt; each meal with 3 of its own. */
  usual?: { value: number; set: boolean; roles: { role: MealRole; value: number }[] };
  /** A cibo's marche, most used first: listed in its open box (his 20 Nov, §129). */
  products?: Product[];
  /** A cibo: what its box holds when it opens in place (PAT-30 level 1), 100 g of it. */
  food?: {
    data: NutrientsData;
    nova?: number;
    /** The pasti with it (or one of its marche), and how much in each (his §217). */
    usedIn?: { key: string; name: string; quantity: number; href: string }[];
    /** Values that cannot sit together, marked «da controllare» (FD-08). */
    doubts?: Doubt[];
  };
  /** Its object, for the verbs of its box's actions row (PAT-101, MOD-20). */
  obj?: { type: string; id: string; verbs: string[]; newHref: string; typeName: string };
  /** A saved pasto: what its box holds when it opens in place (PAT-43), from the page. */
  meal?: {
    id: string;
    estimate: boolean;
    data: NutrientsData;
    details: BoxDetails;
    parts: MealPart[];
    /** Its parents and children (MOD-23, PAT-103). */
    kin?: MealKin;
    /** Its foods for the «Ingredienti» band (§169): each parent's, then its own, edited in place. */
    ingredients?: {
      parents: { id: string; name: string; k: number; foods: MealFood[] }[];
      own: MealFood[];
    };
  };
};

/** A food of a pasto in its «Ingredienti» band: the choice's key, its words and its amount. */
export type MealFood = {
  key: string;
  name: string;
  brand: string | null;
  /** The pack named on the line, its id and name (his Q-53 (a)). */
  pack?: { id: string; name: string };
  quantity: number;
  unit: string;
  /** Its ingrediente's page, when it has one (§241 (g)). */
  href?: string;
};

/** One cibo of a pasto, as its row says it. */
export type MealPart = {
  name: string;
  brand: string;
  quantity: string;
  unit: string;
  href: string | null;
  /** What picks its drawing (VIS-30): the food's group. */
  of: Record<string, string>;
};

/** Libreria's lists by their `?vista=` (the index when absent). */
export const LIBRARY_VIEWS = {
  cibi: "foods",
  pasti: "meals",
  esercizi: "exercises",
} as const;
export type LibraryView = (typeof LIBRARY_VIEWS)[keyof typeof LIBRARY_VIEWS];

/** Each shelf's line on the index (the board: counts and what is used most). */
export function shelfLines(
  foods: readonly FoodChoice[],
  meals: readonly LibraryRow[],
  exercises: readonly LibraryRow[],
): Record<LibraryView, string> {
  const products = foods.filter((f) => f.productId !== null).length;
  const top = [...meals]
    .sort((a, b) => b.uses - a.uses)
    .slice(0, 2)
    .map((m) => m.name.toLowerCase());
  const trained = exercises.filter((e) => e.uses > 0).length;
  return {
    foods: "ciò che mangi · " + (products === 1 ? "1 marca" : products + " marche"),
    meals: top.length
      ? "più usati: " + top.join(", ")
      : "i pasti che salvi dal compositore",
    exercises: trained + " con sessioni · record ed e1RM",
  };
}

export const SORTS = {
  uses: "Più usati",
  name: "Nome",
  kcal: "Kcal",
  protein: "Proteine",
  proteinPerKcal: "Proteine per 100 kcal",
  fibre: "Fibre",
  score: "Voto",
  e1rm: "e1RM",
} as const;
export type SortKey = keyof typeof SORTS;

const nums = (v: Record<string, string>) =>
  Object.fromEntries(Object.entries(v).map(([f, x]) => [f, Number(x)]));

/** A cibo's «Di solito» (PAT-107): his own value hides the learnt meals (it wins in every one). */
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

/** The foods, each once: its products (ADR-0055) are counted under it, their uses added. */
export function foodRows(foods: readonly FoodChoice[]): LibraryRow[] {
  const products = foods.filter((f) => f.productId !== null);
  return foods
    .filter((f) => f.productId === null)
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
        values: nums(f.per100),
        ...(f.intake ? { intake: true as const } : {}),
        ...usualOf(f),
        ...(own.length
          ? {
              // In the order they were made (his «la prima inserita»); the box picks the first shown.
              products: own.map((p) => {
                // Its own price only (PRD-22): typed on it or from its packs, never its cibo's. It
                // was «differs from the cibo's», so a cibo priced by its one marca hid it (§317).
                const mine = p.ownPrice === true;
                const c = Number(p.per100["cents"]);
                return {
                  key: p.key,
                  ...(p.productId ? { id: p.productId } : {}),
                  name: p.brand ?? p.name,
                  uses: p.uses,
                  // cents per 100 g → € per kg
                  perKg: mine && Number.isFinite(c) && c > 0 ? c / 10 : null,
                  values: nums(p.per100),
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
    const parts = r.parts.flatMap((p) => {
      const f = by.get(p.key);
      return f ? [{ quantity: p.quantity, values: f.per100, name: f.name }] : [];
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

/** The sort's number for a row; null when the row has no value for it. */
export function sortValue(r: LibraryRow, s: SortKey): number | null {
  if (s === "proteinPerKcal") {
    const k = r.values["kcal"];
    const p = r.values["protein"];
    return k && p !== undefined ? (p / k) * 100 : null;
  }
  if (s === "uses" || s === "name") return null;
  if (s === "score") return r.score?.value ?? null;
  return r.values[s] ?? null;
}

const UNITS: Partial<Record<SortKey, string>> = {
  kcal: "kcal",
  protein: "g",
  proteinPerKcal: "g",
  fibre: "g",
  e1rm: "kg",
};

/** The days «Più usati» counts in the Elenco (his §241 (k): «il conto negli ultimi 30 giorni»). */
export const ELENCO_USE_DAYS = 30;

/** The number in a row's tile for the sort (PAT-42): the sort's own number, never one the row
 *  shows elsewhere — by voto it is the kcal, the chip has the voto (his §241 (c)); «Più usati»
 *  shows the count of the last 30 days on cibi and pasti (§241 (k)); an assunzione no kcal (§240). */
export function headValue(
  r: LibraryRow,
  sort: SortKey,
  tab: "foods" | "meals" | "exercises",
): string | null {
  if (sort === "uses" && tab !== "exercises") return F.plural(r.uses, "volta", "volte");
  const s =
    sort === "uses" || sort === "name" || sort === "score"
      ? tab === "exercises"
        ? "e1rm"
        : "kcal"
      : sort;
  if (r.intake && s === "kcal") return null;
  const v = sortValue(r, s);
  return v === null
    ? "—"
    : F.num(v, UNITS[s] ?? "") +
        (s === "proteinPerKcal" || tab !== "foods" ? "" : "/100");
}

/** Rows holding every word typed, in the sort's order (highest first; no value last). */
export function listRows(
  rows: readonly LibraryRow[],
  query: string,
  s: SortKey,
): LibraryRow[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const byName = (a: LibraryRow, b: LibraryRow) => a.name.localeCompare(b.name, "it");
  return rows
    .filter((r) =>
      words.every((w) => fold(r.name + " " + r.sub + " " + (r.also ?? "")).includes(w)),
    )
    .sort((a, b) => {
      // The one whose name is exactly what was typed comes first (a kin's name tapped, §160).
      const exact = (r: LibraryRow) => (fold(r.name) === fold(query.trim()) ? 0 : 1);
      if (exact(a) !== exact(b)) return exact(a) - exact(b);
      if (s === "name") return byName(a, b);
      if (s === "uses") return b.uses - a.uses || byName(a, b);
      const x = sortValue(a, s);
      const y = sortValue(b, s);
      if (x === null || y === null)
        return (x === null ? 1 : 0) - (y === null ? 1 : 0) || byName(a, b);
      return y - x || byName(a, b);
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
  if (!food) return null;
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
  /** Its family (ADR-0060): the base it is a variant of, with what it changes; its variants. */
  base: { id: string; name: string; changes: string[] } | null;
  variants: { id: string; name: string; uses: number }[];
};

/**
 * What a variant changes from its base, in words, by food (resolved parts
 * on both sides): «+ 40 g Crema 100% pistacchi», «Whey 15 → 20 g», «senza Latte».
 */
export function variantChanges(
  base: readonly { key: string; quantity: string }[],
  mine: readonly { key: string; quantity: string }[],
  name: (key: string) => { name: string; unit: string },
): string[] {
  const food = (k: string) => k.split(":")[0]!;
  const out: string[] = [];
  for (const m of mine) {
    const b = base.find((x) => food(x.key) === food(m.key));
    const n = name(m.key);
    if (!b) out.push("+ " + F.num(Number(m.quantity), n.unit) + " " + n.name);
    else if (Number(b.quantity) !== Number(m.quantity))
      out.push(
        n.name +
          " " +
          F.n(Number(b.quantity), 0) +
          " → " +
          F.num(Number(m.quantity), n.unit),
      );
    else if (b.key !== m.key) out.push(n.name + ": un’altra marca");
  }
  for (const b of base)
    if (!mine.some((m) => food(m.key) === food(b.key)))
      out.push("senza " + name(b.key).name);
  return out;
}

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
    base: (() => {
      const b = r.baseId ? recipes.find((x) => x.recipeId === r.baseId) : undefined;
      if (!b) return null;
      const name = (k: string) => {
        const f = by.get(k) ?? by.get(k.split(":")[0]!);
        return { name: f?.name ?? "un ingrediente", unit: f?.unit ?? "g" };
      };
      return {
        id: b.recipeId,
        name: b.name,
        changes: variantChanges(b.parts, r.parts, name),
      };
    })(),
    variants: recipes
      .filter((x) => x.baseId === r.recipeId)
      .map((x) => ({ id: x.recipeId, name: x.name, uses: x.uses })),
  };
}

/** The exercises, each with its sessions (uses), its last day and the latest e1RM it has. */
/** An esercizio's own values the Elenco shows as tiles (MOD-01 fields; TR-02, TR-13). */
export type ExerciseSet = {
  pattern: string | null;
  equipment: string | null;
  sides: string | null;
  loadStepKg: number | null;
  restS: number | null;
};

export function exerciseRows(
  exercises: readonly {
    id: string;
    name: string;
    pattern?: string | null;
    equipment?: string | null;
    sides?: string | null;
    loadStepKg?: number | null;
    restS?: number | null;
    aliases?: readonly string[];
  }[],
  log: ReadonlyMap<string, readonly ExerciseSession[]>,
  dayWords: (day: string) => string,
  /** Its facts' words (movimento, attrezzo), from the caller's catalogue (PAT-81). */
  factWords: (x: {
    pattern?: string | null;
    equipment?: string | null;
  }) => string[] = () => [],
): LibraryRow[] {
  return exercises.map((x) => {
    const sessions = log.get(x.id) ?? [];
    const last = sessions[0];
    const latest = sessions.find((s) => s.best !== null)?.best;
    // The last 12 sessions with a best, oldest first: its trend (ATT-43).
    const trend = sessions
      .flatMap((s) => (s.best !== null ? [{ d: s.day, v: s.best }] : []))
      .slice(0, 12)
      .reverse();
    return {
      key: x.id,
      href: "/corpo/esercizio/" + x.id,
      name: x.name,
      sub: last ? "ultima " + dayWords(last.day) : "mai fatto",
      ...(x.aliases?.length ? { also: x.aliases.join(" ") } : {}),
      uses: sessions.length,
      values: latest ? { e1rm: latest } : {},
      exercise: {
        trend,
        facts: factWords(x),
        set: {
          pattern: x.pattern ?? null,
          equipment: x.equipment ?? null,
          sides: x.sides ?? null,
          loadStepKg: x.loadStepKg ?? null,
          restS: x.restS ?? null,
        },
      },
      of: {
        ...(x.pattern ? { pattern: x.pattern } : {}),
        ...(x.equipment ? { equipment: x.equipment } : {}),
      },
    };
  });
}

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
  if (!me) return [];
  const mine = meaningful(me.name);
  if (mine.length === 0) return [];
  return foods
    .filter((f) => f.productId === null && f.foodId && f.foodId !== foodId)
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
    .filter((f) => f.productId === null && f.foodId)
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
