/**
 * core/food/cooked.ts — a cooked dish as an ingrediente (W-286 (2b), Q-693 (a)): what a ricetta's whole
 * pot holds, and what 100 g of it hold at the weight it has once cooked. A number one of its foods does
 * not say is not known of the dish either: left out, never 0 and never a sum that looks whole (FD-06,
 * MOD-12). The pot keeps all but water: what it lost or took while it cooked is water alone.
 * Pure: the preview and the verb (`cook.ts`) read the same pot.
 */
import { weighed, presetChoices, type FoodChoice, type RecipeChoice } from "./choices";
import { COMPOUND_FIELDS } from "./compounds";
import { COOKED, COOKED_GRAMS } from "./cooked-source";
import { PRICE_FIELD } from "./cost";
import { edibleShare } from "./edible";
import { lineEstimates, MACROS, macroKinds, type Macro, type MacroKinds } from "./kinds";
import { MICRO_FIELDS } from "./micros";
import { lineTotals } from "./totals";
import { WATER_FIELD } from "./water";

/** The heaviest pot, in grams: more is a slip of the finger. */
const HEAVIEST = 50_000;

const LABEL = [
  ...["kcal", ...MACROS, "sugars", "saturatedFat", "salt"],
  PRICE_FIELD,
] as const;
// sodium is read from the salt (`micros.ts`)
const MICROS = MICRO_FIELDS.filter((m) => m !== "na");

/** All a ricetta's foods hold together, raw weight and all; a field one of them does not say is out. */
export type Pot = {
  /** What its foods weigh as they go in, in grams. */
  raw: number;
  /** What is not water, in grams. */
  solids?: number;
  sums: Record<string, number>;
  /** Each macro known, by kind, in grams; «none»: what no food splits. */
  kinds: Partial<MacroKinds>;
  /** The highest NOVA among them. */
  nova?: number;
  /** The group that gives most of its energy: its drawing, and the preps it takes. */
  group?: string;
};

/** What the ricetta holds today; null: no foods, or a rough one. `packs`: each pack's cents per 100 g. */
export function potOf(
  recipe: Pick<RecipeChoice, "parts" | "estimate">,
  foods: ReadonlyMap<string, FoodChoice>,
  estimates: ReadonlyMap<string, Record<string, string>>,
  packs: ReadonlyMap<string, number> = new Map(),
): Pot | null {
  if (recipe.estimate) return null;
  // each line after its preset preps; a held pasto's foods are among them (MOD-23)
  const { parts, by } = presetChoices(recipe.parts, foods);
  const lines = parts.flatMap((p) => {
    const c = by.get(p.key);
    if (!c || !(Number(p.quantity) > 0)) return [];
    const of = { itemId: c.foodId, productId: c.productId };
    const cents = p.format === undefined ? undefined : packs.get(p.format);
    return [
      {
        quantity: p.quantity,
        values: {
          ...weighed(c),
          ...(cents === undefined ? {} : { [PRICE_FIELD]: String(cents) }),
        } as Record<string, string>,
        estimates:
          lineEstimates({ ...of, values: c.per100 }, estimates) ?? c.estimates ?? {},
        // as it goes in, its preps not yet done: what is not water stays
        raw: lineEstimates(of, estimates) ?? {},
        edible: foods.get(p.key)?.edible,
        group: c.drawing?.["group"],
      },
    ];
  });
  if (lines.length === 0) return null;

  const all = (field: string, of: "values" | "estimates") =>
    lines.every((l) => (l[of] as Record<string, string>)[field] !== undefined);
  const totals = lineTotals(lines);
  const sums: Record<string, number> = {};
  for (const f of LABEL) if (all(f, "values")) sums[f] = Number(totals[f]);
  const sum = (f: string) =>
    lines.reduce(
      (n, l) => n + (Number(l.estimates[f] ?? 0) * Number(l.quantity)) / 100,
      0,
    );
  for (const f of MICROS) if (all(f, "estimates")) sums[f] = sum(f);
  // what a food does not carry it does not say: caffeine is that of those that have it (FD-65)
  // alcohol boils off, how much by the time and the pan: of a dish it is not known
  for (const f of COMPOUND_FIELDS) if (f !== "alcohol" && sum(f) > 0) sums[f] = sum(f);

  const split = macroKinds(lines);
  const kinds: Partial<MacroKinds> = {};
  for (const m of MACROS) if (sums[m] !== undefined) kinds[m] = split[m];

  const dry = lines.map((l) => {
    const water = Number(l.raw[WATER_FIELD] ?? NaN);
    const eaten = 100 * Number(edibleShare(l.edible) ?? 1);
    return ((eaten - water) * Number(l.quantity)) / 100;
  });
  const classes = lines.map((l) => Number(l.values["nova"] ?? NaN));
  const nova = Math.max(...classes);
  const energy = new Map<string, number>();
  for (const l of lines) {
    const g = l.estimates["group"] ?? l.group;
    const kcal = (Number(l.values["kcal"] ?? 0) * Number(l.quantity)) / 100;
    if (g) energy.set(g, (energy.get(g) ?? 0) + kcal);
  }
  const [group] = [...energy].sort((a, b) => b[1] - a[1])[0] ?? [];
  return {
    raw: lines.reduce((n, l) => n + Number(l.quantity), 0),
    ...(dry.every((x) => x >= 0) ? { solids: dry.reduce((a, x) => a + x, 0) } : {}),
    sums,
    kinds,
    ...(classes.every(Number.isFinite) ? { nova } : {}),
    ...(group ? { group } : {}),
  };
}

/** A weight 100 g of which can hold its macros; under it nothing is said yet. */
export const weighs = (pot: Pot, grams: number | null): grams is number =>
  grams !== null &&
  grams > 0 &&
  grams <= HEAVIEST &&
  MACROS.reduce((n, m) => n + (pot.sums[m] ?? 0), 0) <= grams * (1 + 1e-9) &&
  // no macro known: its energy alone, over pure fat's
  (pot.sums["kcal"] ?? 0) <= grams * 9.1;

/** A value of 100 g of it, as its row: to the database's four decimals. */
export type CookedRow = { field: string; num: string; source: string };
const four = (n: number) => String(+n.toFixed(4));

/** What 100 g of the dish hold, at a weight that `weighs`; kinds by grams (`macroKinds`). */
export function per100Of(pot: Pot, grams: number) {
  const k = 100 / grams;
  return {
    sums: Object.fromEntries(Object.entries(pot.sums).map(([f, v]) => [f, v * k])),
    kinds: Object.fromEntries(
      Object.entries(pot.kinds).map(([m, by]) => [
        m,
        Object.fromEntries(Object.entries(by).map(([x, v]) => [x, v * k])),
      ]),
    ) as Partial<MacroKinds>,
  };
}

/** The rows of the ingrediente it makes at this weight. */
export function cookedRows(pot: Pot, grams: number): CookedRow[] {
  const { sums, kinds } = per100Of(pot, grams);
  const rows = Object.entries(sums).map(([field, v]) => ({
    ...{ field, num: four(v), source: COOKED },
  }));
  for (const [m, by] of Object.entries(kinds) as [Macro, Record<string, number>][]) {
    const { none = 0, ...said } = by;
    // split whole, its kinds are shares that add up to it; in part, grams, and the rest stays unsaid
    const source = none > 0 ? COOKED_GRAMS : COOKED;
    for (const [x, v] of Object.entries(said))
      if (v > 0 || none === 0) rows.push({ field: m + "_" + x, num: four(v), source });
  }
  const water = pot.solids === undefined ? -1 : grams - pot.solids;
  if (water >= 0)
    rows.push({ field: WATER_FIELD, num: four((water * 100) / grams), source: COOKED });
  if (pot.nova !== undefined)
    rows.push({ field: "nova", num: String(pot.nova), source: COOKED });
  return rows;
}

/**
 * Whether the ricetta is no more the one that was cooked: a number still worked out from it that today's
 * would not give. One typed since is the person's own, and is not compared.
 */
export function changedSince(
  stored: readonly { field: string; num: string }[],
  pot: Pot | null,
  grams: number,
): boolean {
  if (!pot) return true;
  const now = new Map(cookedRows(pot, grams).map((r) => [r.field, Number(r.num)]));
  // the last of the four decimals may fall either way
  return stored.some(
    (r) => !(Math.abs((now.get(r.field) ?? NaN) - Number(r.num)) < 2e-4),
  );
}
