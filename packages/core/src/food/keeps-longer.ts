/**
 * core/food/keeps-longer.ts — whether a pasto keeps full longer than the person's own ones like it,
 * and why (FD-51, W-268, Q-700 (a)): for the same energy the heavier plate fills more, its water in
 * its weight (Holt 1995: weight r 0.66, water 0.64, the same thing said twice, so one term). Said
 * against their usual alone, never as hours; the voto does not read it. The direction is the
 * source's, the numbers below are the app's picks (*). Pure: the days are the caller's.
 */
import type { DayItem } from "../day";
import { median } from "../engines/stats";
import { storedServings } from "../entries/stored";
import { partOf } from "../kinds/signals";
import { EDIBLE_FIELD } from "./edible";
import { GRAMS_FIELD, lineEstimates } from "./kinds";
import { lineGrams } from "./meal-estimate";
import { hasLinePreps, linePreps, PREP_PREFIX, PREPS } from "./states";
import { WATER_FIELD } from "./water";

/** Alike: the same ruolo, its kcal this near, a share of the pasto's own (*). */
export const ALIKE_KCAL = 0.15;
/** Said when its grams per 100 kcal are more than this many times the median of those alike (*). */
export const HEAVIER = 1.2;
/** The fewest alike: of three the median is a real pasto, no longer the odd one's to set (*). */
export const ALIKE_LEAST = 3;
/** A reason is named from this many grams more per 100 kcal: less is rounding (*). */
export const MORE_G = 0.1;
/** Under this a pasto is a coffee (the voto's floor), and 100 g of a drink have no energy (*). */
const MIN_KCAL = 5;

type Estimates = ReadonlyMap<string, Record<string, string>>;
type Line = DayItem["lines"][number];
type Eaten = Pick<DayItem, "lines" | "values" | "source">;
/** Why it keeps longer: what it has more of; neither, only its weight. */
export type KeepsLonger = { water: boolean; fibre: boolean };

const mealPart = partOf("kcal_eaten", "meals");

/** A line whose numbers are typed, with no food to read: a rough one, or one turned into one (W-56). */
const isRough = (l: Line) =>
  (!l.itemId && !l.productId) || l.values[GRAMS_FIELD] !== undefined;

/**
 * Its food's values before its cottura: its group and its share eaten are the same after any, and
 * this read is one for every line of a food (`lineEstimates` computes each line with its preps).
 */
const plain = (l: Line, estimates: Estimates) =>
  lineEstimates(
    {
      ...l,
      values: Object.fromEntries(
        Object.entries(l.values).filter(([f]) => !f.startsWith(PREP_PREFIX)),
      ),
    },
    estimates,
  );

/** Water, coffee, tea: no energy of their own, drunk beside the food (Rolls 1999: no effect). */
const isEmptyDrink = (l: Line, food: Readonly<Record<string, string>> | undefined) =>
  Number(l.values["kcal"]) < MIN_KCAL && (food?.["group"] ?? "drinks") === "drinks";

/**
 * Grams eaten of a line: after the peel, then each cottura's yield as the food's water takes it
 * (`applyPreps`); a cottura with no yield leaves the weight as logged, an empty drink weighs
 * nothing. Null: not known, never guessed.
 */
function gramsEaten(
  l: Line,
  source: DayItem["source"],
  estimates: Estimates,
): number | null {
  if (isRough(l)) return lineGrams(l, source);
  const food = plain(l, estimates);
  if (!food || l.values["kcal"] === undefined) return null;
  if (isEmptyDrink(l, food)) return 0;
  // a line with its preps says its own share; one logged before them has its food's (FD-09)
  const said = Number(
    hasLinePreps(l.values) ? l.values[PREP_PREFIX + "parteEdibile"] : food[EDIBLE_FIELD],
  );
  const share = said > 0 && said < 100 ? said : 100;
  const keys = linePreps(l.values);
  const per100 = PREPS.filter((p) => keys.includes(p.key)).reduce(
    (g, p) => g + (share * ((p.yieldG?.[food["group"] ?? ""] ?? 100) - 100)) / 100,
    share,
  );
  return (Number(l.quantity) * Math.max(0, per100)) / 100;
}

/** The kcal of one of it, as the voto adds them (`brought.ts`). */
const kcalOfOne = (m: Eaten) =>
  m.lines.reduce(
    (a, l) => a + (Number(l.values["kcal"] ?? 0) * Number(l.quantity)) / 100,
    0,
  );
const kcalOf = (m: Eaten) => kcalOfOne(m) * Number(storedServings(m) ?? "1");

/** A pasto's grams eaten per 100 kcal; null when a part's weight is not known, or under 5 kcal. */
export function gramsPer100(meal: Eaten, estimates: Estimates): number | null {
  if (!(kcalOf(meal) >= MIN_KCAL)) return null;
  let grams = 0;
  for (const l of meal.lines) {
    const g = gramsEaten(l, meal.source, estimates);
    if (g === null) return null;
    grams += g;
  }
  return (grams * 100) / kcalOfOne(meal);
}

type Of = keyof KeepsLonger;
/** Its water (after its preps) or fibre per 100 kcal: what is known of it, and whether that is all. */
function has(meal: Eaten, of: Of, estimates: Estimates): { g: number; all: boolean } {
  let g = 0;
  let all = true;
  for (const l of meal.lines) {
    if (!isRough(l) && isEmptyDrink(l, plain(l, estimates))) continue;
    const v =
      of === "fibre"
        ? l.values["fibre"]
        : isRough(l)
          ? undefined
          : lineEstimates(l, estimates)?.[WATER_FIELD];
    if (v) g += (Number(v) * Number(l.quantity)) / 100;
    else all = false;
  }
  return { g: (g * 100) / kcalOfOne(meal), all };
}

/**
 * Whether `meal` keeps longer than those of `eaten` like it; null: nothing to say. `eaten` may hold
 * any voce: only the pasti done, never the pasto itself, are read.
 */
export function keepsLonger(
  meal: DayItem,
  eaten: readonly DayItem[],
  estimates: Estimates,
): KeepsLonger | null {
  if (!mealPart(meal) || !meal.subcategory) return null;
  const mine = gramsPer100(meal, estimates);
  if (mine === null) return null;
  const kcal = kcalOf(meal);
  const grams: number[] = [];
  const alike = eaten.filter((m) => {
    if (m.id === meal.id || m.status !== "done" || !mealPart(m)) return false;
    if (m.subcategory !== meal.subcategory) return false;
    if (Math.abs(kcalOf(m) - kcal) > ALIKE_KCAL * kcal) return false;
    const g = gramsPer100(m, estimates);
    if (g !== null) grams.push(g);
    return g !== null;
  });
  if (grams.length < ALIKE_LEAST || !(mine > HEAVIER * median(grams))) return null;
  // what is known of its own is enough to be more; of the others it must be all, or «more» is false
  const more = (of: Of) => {
    const known = alike.map((m) => has(m, of, estimates)).filter((x) => x.all);
    if (known.length < ALIKE_LEAST) return false;
    const over = has(meal, of, estimates).g - median(known.map((x) => x.g));
    return Math.round(over * 1000) / 1000 >= MORE_G;
  };
  return { water: more("water"), fibre: more("fibre") };
}
