/**
 * core/food/choices.ts — the composer's choices (V-04), pure so the browser
 * can search them: each live food, and each of its products, with its
 * values per 100 g (or ml) resolved as ADR-0055 says: a product holds only
 * what its label says differently from its food, so its values are the
 * food's with its own on top. Each carries how often it was eaten in the
 * last 90 days and the quantity of the last time, for the ranking (find.md
 * §2) and the line's starting quantity. Its price per 100 (core/food/cost,
 * a product's or else its food's) rides in `per100` as `cents`, so a logged
 * line keeps it in its snapshot (dossiers/costs.md §4). `catalog.ts` reads them.
 */
import type { Life } from "../catalog/disused";
import { standardOf, type Standard, type Use } from "../engines/standard";
import { formatDate } from "../engines/time";
import type { MealRole } from "../kinds";
import { brandMean } from "./brands";
import { intakeOf, type IntakeOf } from "./intake";
import { COMPOUND_FIELDS } from "./compounds";
import { COOKED_WEIGHT } from "./cooked-source";
import type { DishWeight } from "./dish-weight";
import { PRICE_FIELD } from "./cost";
import { asWeighed, EDIBLE_FIELD } from "./edible";
import { FIBRE_TYPES, GRAMS_FIELD, KIND_FIELDS, lineEstimates } from "./kinds";
import { overFood, typedKindsOf, typedMark } from "./typed-kinds";
import {
  eatenWith,
  ownFactorOf,
  presetPreps,
  RS_OWN,
  OFF_OWN,
  START_FIELD,
  startOf,
  measuredFor,
  ownOver,
  type OwnFactors,
  type Start,
} from "./states";
import { MEAL_ESTIMATE_GRAMS, mealEstimateFood, mealEstimateKey } from "./meal-estimate";
import { levelOf } from "../kinds/traits";
import { isTyped } from "./source";

/** The values a meal line keeps: the nutrients parity compares, and NOVA. */
export const SNAPSHOT_FIELDS = [
  "kcal",
  "protein",
  "carbs",
  "sugars",
  "fat",
  "saturatedFat",
  "fibre",
  "salt",
  "nova",
] as const;

export type FoodChoice = {
  /** The food's id, or "<food>:<product>". */
  key: string;
  /** Null only for an already logged line whose food was never known. */
  foodId: string | null;
  productId: string | null;
  /** A brand whose price is its own (typed on it, or from its packs' purchases), not its food's. */
  ownPrice?: true;
  name: string;
  /** The product's name (its brand), when the choice is a product. */
  brand: string | null;
  /** Its food is archived and a pasto holds it: read for that pasto, offered nowhere (`isOffered`, MOD-20). */
  archived?: true;
  unit: string;
  /** Per 100 g (or ml) eaten, as its label or source gives them: what its box shows and edits. */
  per100: Record<string, string>;
  /**
   * Its «parte edibile» in % (FD-09): the share eaten of what he weighs, a brand's own over its
   * food's; absent = all of it. A line's values are `weighed(c)`, never `per100` alone.
   */
  edible?: string;
  /** The food's estimates per 100 ("fat_mufa", "vitD"): kinds' shares and micros. */
  estimates?: Record<string, string>;
  uses: number;
  /** Its own life in his log — uses ever, the newest's day, the day it was made (MOD-20). */
  life?: Life;
  lastQty: string | null;
  /** His newest uses (≤ 24) with their meal's role, for the standard (MOD-51, PAT-107). */
  recent?: Use<MealRole>[];
  /** His own quantity, set on the food («dose»): it wins in every meal (Q-50 (a)). */
  set?: number;
  /** What picks its drawing (icons.md §2: food group, dish, fine group); a product has its food's. */
  drawing?: Record<string, string>;
  /** An «assunzione» (FOOD-44): what one tap logs; only on the food's own choice. */
  intake?: IntakeOf;
  /**
   * It was a typed pasto (`turn.ts`): what that portion weighs, and whether its kcal are still that
   * guess, so a voce of it is one too (MOD-12); only on the food's own choice.
   */
  portion?: { grams: number; guess: boolean };
  /** A cooked dish (`cooked.ts`): what the whole of it weighed, in grams; only on the food's own choice. */
  cooked?: number;
  /** Its own factors per prep (Q-331 (a), FD-95 folded): only on the food's own choice. */
  own?: OwnFactors;
  /** A food with brands, no brand chosen (ADR-0060): its values are their weighted mean. */
  brands?: {
    count: number;
    spread: Record<string, [number, number]>;
    uncertain: string[];
  };
};

/** Whether a list may offer it: every search and list of foods asks this (MOD-20, W-286 (2)). */
export const isOffered = (c: Pick<FoodChoice, "archived">): boolean => !c.archived;

/** Its values per 100 g as he weighs it (FD-09): what a line of it is, snapshot and totals. */
export const weighed = (
  c: Pick<FoodChoice, "per100" | "edible">,
): Record<string, string> => asWeighed(c.per100, c.edible);

/**
 * The quantity a new line of it starts from (MOD-51, Q-50 (a)): his own, else the median of his
 * last 8 at this meal (`role`), else of his last 8, else the last; null with no use.
 */
export const usualQty = (c: FoodChoice, role?: MealRole | null): Standard | null =>
  standardOf({
    set: c.set,
    uses: c.recent ?? (c.lastQty ? [{ value: Number(c.lastQty), ctx: null }] : []),
    ctx: role ?? null,
  });

/** What a food he never used starts from: the type's default (MOD-51's last step). */
export const NEW_LINE_GRAMS = 100;

/**
 * The grams a meal's new line starts from when he typed none (MOD-51, PAT-107; W-153 (1)): the
 * «Di solito» of the choice picked (`food` or `food:product`), else of its food, else the default.
 */
export const newLineQty = (choices: FoodChoice[], key: string): number => {
  const of = (k: string | undefined) => {
    const c = choices.find((x) => x.key === k);
    return c ? usualQty(c)?.value : undefined;
  };
  const q = of(key) ?? of(key.split(":")[0]);
  return q !== undefined && q > 0 ? q : NEW_LINE_GRAMS;
};

/** The catalog fields Glyph reads to draw a food (icons.md §2). */
// … and how it is bought, his own (`START_FIELD`, W-141 M2), and where it comes from (FD-94): read
// with them, no drawing of their own
export const FOOD_DRAWING_FIELDS = ["group", "dish", "fine", "start", "origin"] as const;
const DRAWING = new Set<string>(FOOD_DRAWING_FIELDS);

export type ItemRow = {
  id: string;
  catalog: string;
  name: string;
  parentId: string | null;
  /** When it was made: with its uses ever, its life (MOD-20 «disusato»). */
  createdAt?: Date;
  /** A food in the archive, read because a pasto holds it. */
  archived?: boolean;
};
export type ValueRow = {
  itemId: string;
  field: string;
  num: string | null;
  text: string | null;
  bool?: boolean | null;
  /** Only for a food's own factors (`stato.*`) and a kind typed by hand («typed»). */
  source?: string | null;
};
export type UseRow = {
  itemId: string;
  productId: string | null;
  uses: number;
  lastQty: string | null;
  recent?: Use<MealRole>[];
  /** Its uses ever and the newest's day, whatever the window `uses` counts. */
  all?: number;
  last?: string | null;
  /** The days of the preferito's window he logged it on (MOD-20). */
  days?: string[] | null;
};

export const USE_DAYS = 90;

/** An item's life from its row and its use row; none when the reader gave no day it was made. */
const lived = (i: ItemRow, u: UseRow | undefined): { life?: Life } =>
  i.createdAt
    ? {
        life: {
          uses: u?.all ?? u?.uses ?? 0,
          last: u?.last ?? null,
          made: formatDate(i.createdAt),
          recent: u?.days ?? [],
        },
      }
    : {};
/** What the read says in place of a source: kcal guessed by eye. */
export const GUESS = "guess";
const FIELDS = new Set<string>(SNAPSHOT_FIELDS);
const KIND = new Set<string>(KIND_FIELDS);

/** Pure: the choices from the rows, foods first by name, each followed by its products. */
export function foodChoices(
  items: readonly ItemRow[],
  values: readonly ValueRow[],
  uses: readonly UseRow[],
  /** Cents per 100 by choice key (`choicePrices`). */
  prices: ReadonlyMap<string, string> = new Map(),
): FoodChoice[] {
  const per = new Map<string, Record<string, string>>();
  const kinds = new Map<string, Record<string, string>>();
  const unit = new Map<string, string>();
  const drawing = new Map<string, Record<string, string>>();
  const stored = new Map<string, Record<string, string | boolean>>();
  const compounds = new Map<string, Record<string, string>>();
  const typed = new Map<string, string>();
  const edible = new Map<string, string>();
  const portions = new Map<string, number>();
  const guessed = new Set<string>();
  const cooked = new Map<string, number>();
  const own = new Map<
    string,
    Record<
      string,
      { kept: Record<string, number>; rs?: number; source?: string; off?: true }
    >
  >();
  for (const v of values) {
    const o = ownFactorOf(v.field);
    if (o && v.num !== null) {
      const by = own.get(v.itemId) ?? {};
      const [key, micro] = o;
      // his share of resistant starch apart from the micros' kept (Q-338 (a))
      const rs = micro === RS_OWN ? Number(v.num) : by[key]?.rs;
      const off = micro === OFF_OWN || by[key]?.off;
      by[key] = {
        kept: {
          ...by[key]?.kept,
          ...(micro === RS_OWN || micro === OFF_OWN ? {} : { [micro]: Number(v.num) }),
        },
        ...(rs !== undefined ? { rs } : {}),
        ...(off ? { off: true as const } : {}),
        ...(v.source
          ? { source: v.source }
          : by[key]?.source
            ? { source: by[key]!.source! }
            : {}),
      };
      own.set(v.itemId, by);
    }
    if (v.field === "unit" && v.text) unit.set(v.itemId, v.text);
    if (DRAWING.has(v.field) && v.text)
      drawing.set(v.itemId, { ...drawing.get(v.itemId), [v.field]: v.text });
    if (KIND.has(v.field) && v.num !== null) {
      const had = kinds.get(v.itemId);
      const hand = isTyped(v.source) ? [...typedKindsOf(had), v.field] : [];
      kinds.set(v.itemId, { ...had, [v.field]: v.num, ...typedMark(hand) });
    }
    if (v.field === FIBRE_TYPES && v.text)
      kinds.set(v.itemId, { ...kinds.get(v.itemId), [v.field]: v.text });
    if (FIELDS.has(v.field) && v.num !== null)
      per.set(v.itemId, { ...per.get(v.itemId), [v.field]: v.num });
    // its own price, typed (his §221): over what purchases say
    if (v.field === PRICE_FIELD && v.num !== null) typed.set(v.itemId, v.num);
    if (v.field === GRAMS_FIELD && v.num !== null) portions.set(v.itemId, Number(v.num));
    if (v.field === COOKED_WEIGHT && v.num !== null) cooked.set(v.itemId, Number(v.num));
    if (v.source === GUESS) guessed.add(v.itemId);
    if (v.field === EDIBLE_FIELD && v.num !== null) edible.set(v.itemId, v.num);
    if (v.field === "intake" && typeof v.bool === "boolean")
      stored.set(v.itemId, { ...stored.get(v.itemId), intake: v.bool });
    if (v.field === "dose" && v.num !== null)
      stored.set(v.itemId, { ...stored.get(v.itemId), dose: v.num });
    if (v.field === "doseName" && v.text)
      stored.set(v.itemId, { ...stored.get(v.itemId), doseName: v.text });
    if ((COMPOUND_FIELDS as readonly string[]).includes(v.field) && v.num !== null)
      compounds.set(v.itemId, { ...compounds.get(v.itemId), [v.field]: v.num });
  }
  const dose = (id: string) => {
    const d = Number(stored.get(id)?.["dose"]);
    return d > 0 ? d : null;
  };
  const used = new Map(uses.map((u) => [u.itemId + ":" + (u.productId ?? ""), u]));
  const foods = items
    .filter((i) => levelOf(i.catalog) === 0)
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
  const products = items.filter((i) => levelOf(i.catalog) === 1);
  const out: FoodChoice[] = [];
  for (const f of foods) {
    const fp = typed.get(f.id) ?? prices.get(f.id);
    const base = { ...per.get(f.id), ...(fp ? { [PRICE_FIELD]: fp } : {}) };
    const u = used.get(f.id + ":");
    const at = out.length;
    const away = f.archived ? { archived: true as const } : {};
    out.push({
      key: f.id,
      foodId: f.id,
      productId: null,
      name: f.name,
      brand: null,
      ...away,
      unit: unit.get(f.id) ?? "g",
      per100: base,
      ...(edible.has(f.id) ? { edible: edible.get(f.id)! } : {}),
      ...(kinds.has(f.id) ? { estimates: kinds.get(f.id)! } : {}),
      ...(drawing.has(f.id) ? { drawing: drawing.get(f.id)! } : {}),
      uses: u?.uses ?? 0,
      ...lived(f, u),
      lastQty: u?.lastQty ?? null,
      ...(u?.recent ? { recent: u.recent } : {}),
      ...(dose(f.id) ? { set: dose(f.id)! } : {}),
      ...(own.has(f.id) ? { own: own.get(f.id)! } : {}),
      ...(cooked.has(f.id) ? { cooked: cooked.get(f.id)! } : {}),
      ...(portions.has(f.id)
        ? { portion: { grams: portions.get(f.id)!, guess: guessed.has(f.id) } }
        : {}),
    });
    // An intake's dose: his own, else his usual (MOD-51), no longer the last one alone.
    const usual = out[at] ? usualQty(out[at]) : null;
    const intake = intakeOf({
      // per dose as weighed (FD-09)
      ...(compounds.has(f.id)
        ? { compounds: asWeighed(compounds.get(f.id)!, edible.get(f.id)) }
        : {}),
      stored: stored.get(f.id) ?? {},
      lastQty: usual ? String(usual.value) : null,
    });
    if (intake) out[at] = { ...out[at]!, intake };
    for (const p of products.filter((p) => p.parentId === f.id)) {
      const pu = used.get(f.id + ":" + p.id);
      out.push({
        key: f.id + ":" + p.id,
        foodId: f.id,
        productId: p.id,
        name: f.name,
        brand: p.name,
        ...away,
        unit: unit.get(p.id) ?? unit.get(f.id) ?? "g",
        ...(typed.has(p.id) || prices.has(f.id + ":" + p.id)
          ? { ownPrice: true as const }
          : {}),
        per100: {
          ...base,
          ...per.get(p.id),
          ...(typed.has(p.id) || prices.has(f.id + ":" + p.id)
            ? // his Q-52 (a): its packs' prices first, its typed one when no pack has a price
              { [PRICE_FIELD]: prices.get(f.id + ":" + p.id) ?? typed.get(p.id)! }
            : {}),
        },
        // its own share eaten over its food's (FD-09, FD-01)
        ...(edible.has(p.id) || edible.has(f.id)
          ? { edible: edible.get(p.id) ?? edible.get(f.id)! }
          : {}),
        // its own kinds over its food's (his §224: a value typed on a brand stays on it)
        ...(kinds.has(f.id) || kinds.has(p.id)
          ? { estimates: overFood(kinds.get(f.id), kinds.get(p.id) ?? {}) }
          : {}),
        ...(drawing.has(f.id) ? { drawing: drawing.get(f.id)! } : {}),
        uses: pu?.uses ?? 0,
        ...lived(p, pu),
        lastQty: pu?.lastQty ?? null,
        ...(pu?.recent ? { recent: pu.recent } : {}),
        ...(dose(f.id) ? { set: dose(f.id)! } : {}),
      });
    }
    // No brand chosen: the mean of its brands weighted by his use (ADR-0060, brands.ts);
    // lines he logged with no brand count as one more «brand», the food's own values.
    const mine = out.slice(at + 1);
    if (mine.length > 0) {
      const generic = out[at]!;
      const m = brandMean([
        ...mine.map((c) => ({ per100: c.per100, uses: c.uses })),
        ...(generic.uses > 0 ? [{ per100: generic.per100, uses: generic.uses }] : []),
      ])!;
      out[at] = {
        ...generic,
        per100: m.per100,
        brands: { count: mine.length, spread: m.spread, uncertain: m.uncertain },
      };
    }
  }
  return out;
}

/** "Caffè" and "caffe" are the same word to a search. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Pure: the choices whose name and brand hold every word typed, most eaten
 * first; with nothing typed, the most eaten.
 */
export function searchFoods(
  choices: readonly FoodChoice[],
  query: string,
  limit = 8,
): FoodChoice[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return choices
    .filter((c) => {
      if (!isOffered(c)) return false;
      if (words.length === 0) return c.uses > 0;
      const hay = fold(c.name + " " + (c.brand ?? ""));
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "it"))
    .slice(0, limit);
}

/**
 * Pure: a logged meal's lines as choices keyed "line:<id>", each with its
 * own snapshot (ADR-0007): editing a meal changes its quantities, never the
 * values it was logged with, even after the catalog changed or the food
 * left it.
 */
export function lineChoices(
  lines: readonly {
    id: string;
    name: string;
    itemId: string | null;
    productId: string | null;
    unit: string;
    values: Record<string, string>;
  }[],
  /** The foods' kind estimates, so a logged line still splits into kinds. */
  kinds: ReadonlyMap<string, Record<string, string>> = new Map(),
): FoodChoice[] {
  return lines.map((l) => ({
    key: "line:" + l.id,
    foodId: l.itemId,
    productId: l.productId,
    name: l.name,
    brand: null,
    unit: l.unit,
    per100: l.values,
    ...(lineEstimates(l, kinds) ? { estimates: lineEstimates(l, kinds)! } : {}),
    uses: 0,
    lastQty: null,
  }));
}

/** A saved meal (a recipe) the composer can add whole: its foods at their quantities. */
export type RecipeChoice = {
  key: string;
  recipeId: string;
  name: string;
  /** Each food, its quantity, and the pack named on it (his Q-53 (a)). */
  parts: {
    key: string;
    quantity: string;
    format?: string;
    /** Its preset preps (Q-410 (a)): a day's line starts as eaten after them. */
    stati?: string[];
    /** The marca it stores, no longer offered: shown as its plain food (W-252), a line of its own. */
    gone?: string;
    /** A stima it holds (W-56, MOD-23): its totals as a cibo of 100 g, no cibo of his behind it. */
    mealEstimate?: FoodChoice;
  }[];
  uses: number;
  /** Its life in his log — uses ever, the newest's day, the day it was made (MOD-20). */
  life?: Life;
  /** A saved estimate's typed totals, its price and micros too (`MEAL_ESTIMATE_FIELDS`); absent for a recipe of foods. */
  estimate?: Record<string, string>;
  /** What the whole of it weighs cooked, once weighed (W-159, `dish-weight.ts`). */
  cooked?: DishWeight;
  /** The meals it holds as lines, each × k (MOD-23, ADR-0065); its parts are expanded. */
  parents?: { id: string; k: number }[];
  /**
   * A dish made in several ways (MOD-21, Q-565 (b)): each ricetta its own choice, the most used
   * first, whose lines are the dish's here. Absent for a dish made one way: it is its own.
   */
  ways?: RecipeWay[];
};

/** One ricetta of a dish: its uses in the last 90 days weigh it in the dish's means (FD-02). */
export type RecipeWay = Omit<RecipeChoice, "ways"> & { weigh: number };

/**
 * Something to log in it: a food, or a stima's totals. A pasto left with none stays in the Elenco, to
 * be filled again or binned (W-244), and is offered nowhere else.
 */
export const hasFood = (r: Pick<RecipeChoice, "parts" | "estimate">): boolean =>
  r.parts.length > 0 || r.estimate !== undefined;

export type PartRow = {
  itemId: string;
  position: number;
  partItemId: string;
  quantity: string | null;
  defaults: Record<string, unknown>;
};

/**
 * Pure: the live recipes as choices. Each part names its food's choice, or
 * its preferred product's when that product is still a choice; a part whose
 * food left the catalog, or with no quantity, is not added. A saved estimate
 * (in `estimates`, by recipe) carries its totals instead of parts. A recipe left with neither
 * (`hasFood`) is no choice, unless asked for (`empty`: the Elenco, W-244).
 */
export function recipeChoices(
  recipes: readonly { id: string; name: string }[],
  parts: readonly PartRow[],
  uses: ReadonlyMap<string, number>,
  foods: readonly FoodChoice[],
  estimates: ReadonlyMap<string, Record<string, string>> = new Map(),
  /** Each recipe's life, when the reader counted it (MOD-20 «disusato»). */
  lives: ReadonlyMap<string, Life> = new Map(),
  empty = false,
  /** The names of the stime a pasto may hold, by id. */
  names: ReadonlyMap<string, string> = new Map(recipes.map((r) => [r.id, r.name])),
): RecipeChoice[] {
  const known = new Set(foods.map((f) => f.key));
  // the stime some pasto holds, archived ones too (MOD-23)
  const mealEstimates = new Map(
    [...estimates].map(([id, totals]) => {
      const key = mealEstimateKey(id);
      return [id, mealEstimateFood({ key, name: names.get(id) ?? "" }, totals)] as const;
    }),
  );
  return recipes
    .map((r) => ({
      key: "recipe:" + r.id,
      recipeId: r.id,
      name: r.name,
      parts: parts
        .filter((p) => p.itemId === r.id && p.quantity !== null)
        .sort((a, b) => a.position - b.position)
        .flatMap((p): RecipeChoice["parts"] => {
          const mealEstimate = mealEstimates.get(p.partItemId);
          if (mealEstimate) {
            const grams = String(+(Number(p.quantity) * MEAL_ESTIMATE_GRAMS).toFixed(2));
            return [{ key: mealEstimate.key, quantity: grams, mealEstimate }];
          }
          const product = p.defaults["preferredProduct"];
          const withProduct =
            typeof product === "string" ? p.partItemId + ":" + product : null;
          const key =
            withProduct && known.has(withProduct)
              ? withProduct
              : known.has(p.partItemId)
                ? p.partItemId
                : null;
          const pack = p.defaults["preferredFormat"];
          const preps = presetPreps(p.defaults);
          return key
            ? [
                {
                  key,
                  quantity: p.quantity!,
                  ...(typeof pack === "string" && key === withProduct
                    ? { format: pack }
                    : {}),
                  ...(preps ? { stati: preps } : {}),
                  ...(withProduct && key !== withProduct
                    ? { gone: product as string }
                    : {}),
                },
              ]
            : [];
        }),
      uses: uses.get(r.id) ?? 0,
      ...(lives.has(r.id) ? { life: lives.get(r.id)! } : {}),
      ...(estimates.has(r.id) ? { estimate: estimates.get(r.id)! } : {}),
    }))
    .filter((r) => empty || hasFood(r))
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}

/**
 * What the preps's chain reads of a choice (FD-96): its group and share (a brand's own over its
 * food's), how the food is bought — said by its name, else «crudo» — and the food's own factors.
 */
export function prepsFood(
  c: Pick<FoodChoice, "name" | "drawing" | "edible">,
  food?: Pick<FoodChoice, "name" | "drawing" | "own">,
): {
  group: string | undefined;
  edible: string | null;
  start: Start;
  own: OwnFactors | undefined;
} {
  const group = c.drawing?.["group"] ?? food?.drawing?.["group"];
  const name = food?.name ?? c.name;
  // his own on the food, else its name's (W-141 M2)
  const start = startOf(name, (food ?? c).drawing?.[START_FIELD]);
  return {
    group,
    edible: c.edible ?? null,
    start,
    // a study's factors for this very food under his own (Q-449 (a))
    own: ownOver(measuredFor(name, group, start), food?.own),
  };
}

/**
 * A saved line's choice as it is eaten (pure; Q-410 (a): «the pasto's voto and values in the
 * Elenco read after them»): with a preset, per 100 g as eaten after its preps — the share inside,
 * so no part edibile left to apply, each prep a number as on a day's line (`lineEstimates` then
 * reads its micros after them); else its choice as it is. A preset the chain no longer allows is
 * left out, as when the meal is logged. A stima it holds is its own choice (W-56).
 */
export function eatenLine(
  p: Pick<RecipeChoice["parts"][number], "key" | "stati" | "mealEstimate">,
  by: ReadonlyMap<string, FoodChoice>,
): FoodChoice | undefined {
  if (p.mealEstimate) return p.mealEstimate;
  const c = by.get(p.key);
  if (!p.stati || !c) return c;
  const eaten = eatenWith(
    c.per100,
    prepsFood(c, c.foodId ? by.get(c.foodId) : undefined),
    p.stati,
  );
  if (!eaten) return c;
  const { edible: _share, ...rest } = c;
  void _share;
  return { ...rest, per100: eaten };
}

/**
 * A meal's lines and their choices by key, each as eaten (`eatenLine`), for what reads lines by
 * their key. Two lines of one food, one on a gone marca, share its key (W-252): when their presets
 * differ, the later one gets a key of its own, so each counts after its own (W-260). A stima it
 * holds is among them (W-56). Totals = parts.
 */
export function presetChoices(
  parts: RecipeChoice["parts"],
  by: ReadonlyMap<string, FoodChoice>,
): { parts: RecipeChoice["parts"]; by: ReadonlyMap<string, FoodChoice> } {
  if (!parts.some((p) => p.stati || p.mealEstimate)) return { parts, by };
  const out = new Map(by);
  const first = new Map<string, string>();
  const lines = parts.map((p) => {
    if (p.mealEstimate) {
      out.set(p.key, p.mealEstimate);
      return p;
    }
    const pick = (p.stati ?? []).join("+");
    const had = first.get(p.key) ?? pick;
    first.set(p.key, had);
    const line = had === pick ? p : { ...p, key: p.key + "|" + pick };
    const eaten = eatenLine(p, by);
    if (eaten) out.set(line.key, eaten);
    return line;
  });
  return { parts: lines, by: out };
}

/** Pure: the recipes whose name holds every word typed, most used first; none typed, the most used. */
export function searchRecipes(
  recipes: readonly RecipeChoice[],
  query: string,
  limit = 5,
): RecipeChoice[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return recipes
    .filter((r) =>
      words.length === 0 ? r.uses > 0 : words.every((w) => fold(r.name).includes(w)),
    )
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "it"))
    .slice(0, limit);
}
