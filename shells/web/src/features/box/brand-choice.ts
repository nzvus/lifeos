/**
 * A line's brand · confezione as the kit's choice tiles (PAT-111, Q-292 (a), Q-409 (c)): one
 * builder for a day's line and a saved meal's in the Library (his 5 Dec, W-146: «perché non lo
 * fai esattamente uguale alla timeline? … unifica il codice e i comportamenti di tutto»). Pure.
 */
import {
  brandTint,
  energyL1,
  energyStrip,
  F,
  type ChoiceOption,
  type ChoiceSort,
  type NutrientsData,
  type VariantFace,
  tint,
} from "@lifeos/kit";
import { pickKey } from "@lifeos/core/food/states";
import { food } from "@/i18n/food";

/** A brand's kcal and macros per 100, as its label says them: its chip's kcal and strip. */
type BrandValues = Readonly<
  Partial<Record<"kcal" | "protein" | "carbs" | "fat" | "fibre", number>>
>;

/**
 * What a brand's chip says (W-214, Q-646 (a)), one builder for a food's brands and a line's: small
 * its kcal as its box says them (`energyL1`: its label's; from its macros only when it has none,
 * W-246), its score and the strip of its macros by their energy; touched, `more` too (its price).
 */
export function brandFace(
  values: BrandValues | undefined,
  more: readonly string[],
  score?: number,
): VariantFace {
  const v = (k: keyof BrandValues) => values?.[k] ?? 0;
  const data: NutrientsData = {
    ...(values?.kcal === undefined ? {} : { kcal: { v: values.kcal } }),
    macros: [
      { key: "protein", v: v("protein") },
      { key: "carbs", v: v("carbs") },
      { key: "fat", v: v("fat") },
      { key: "fiber", v: v("fibre") },
    ],
  };
  const strip = energyStrip(data);
  const kcal = energyL1(data)?.short;
  return {
    ...(kcal ? { values: [kcal] } : {}),
    ...(more.length ? { more } : {}),
    ...(score === undefined ? {} : { voto: score }),
    ...(strip.length ? { strip } : {}),
  };
}

/** A pack's € a kg (or a l): cents per gram × 1000 / 100; null without its price or its size. */
export const packPerKg = (k: {
  cents?: number | null | undefined;
  size?: number | null | undefined;
}): number | null => (k.cents && k.size ? (k.cents * 10) / k.size : null);

/** A food's choices: each brand with its packs, and what its chip says of it. */
export type BrandChoices = {
  marche: readonly {
    id: string;
    name: string;
    /** Its kcal and macros per 100: its kcal and its strip. */
    values?: BrandValues;
    /** The score the line would have with it, by the line's preps (`pickKey`; «» none). */
    scores?: Readonly<Record<string, number>>;
    /**
     * Archived or deleted since a line named it (MOD-20): no choice any more — shown only on
     * the line that has it, so the day keeps its name.
     */
    gone?: true;
    /** Each confezione with its price in cents and its size, when known. */
    packs: readonly {
      id: string;
      name: string;
      cents?: number;
      size?: number;
      gone?: true;
    }[];
  }[];
};

/** A pick as one value: «product|pack», either empty. */
export const brandPick = (product: string | null, pack: string | null) =>
  (product ?? "") + "|" + (pack ?? "");

/** A value back to its brand and confezione. */
export function brandOf(value: string): { product: string | null; pack: string | null } {
  const [p, f] = value.split("|");
  return { product: p || null, pack: f || null };
}

/** The row's order: € a kg from the lowest (PAT-42), what each tile says. */
export const brandSorts = (): ChoiceSort[] => [
  { key: "perKg", label: food.meal.ingredients.brandSorts.perKg, way: "up" },
];

/**
 * The tiles: «Nessuna marca», then each confezione as «confezione · marca» (the size first: a cut
 * name still tells two apart) in its brand's colour, a lighter shade per confezione, with its
 * price and € a kg (or a l); a bare brand only where it is this line's own (`value`). `preps`: the
 * line's own, whose score each brand says; not told, a score only where no line of the food has any.
 */
export function brandOptions(
  b: BrandChoices,
  value: string,
  unit: string,
  preps?: readonly string[],
): ChoiceOption[] {
  const scoreOf = (m: BrandChoices["marche"][number]) => {
    if (preps) return m.scores?.[pickKey(preps)];
    return Object.keys(m.scores ?? {}).every((k) => k === "")
      ? m.scores?.[""]
      : undefined;
  };
  const per = unit === "ml" ? "l" : "kg";
  const tile = (
    p: string | null,
    f: string | null,
    label: string,
    tint: string,
    m?: BrandChoices["marche"][number],
    cents?: number,
    perKg: number | null = null,
    pack?: string,
  ): ChoiceOption => {
    const more = [
      ...(cents ? [F.num(cents / 100, "€")] : []),
      ...(perKg === null ? [] : [F.num(perKg, "€") + "/" + per]),
    ];
    return {
      value: brandPick(p, f),
      label,
      tint,
      face: brandFace(m?.values, more, m && scoreOf(m)),
      ...(f ? { values: { perKg } } : {}),
      // the one on, tapped: its brand on the tile, its pack and its price under it (W-273 (3))
      ...(m && pack !== undefined
        ? { reads: { name: m.name, facts: [pack, ...more] } }
        : {}),
    };
  };
  // each brand's colour by the order of the brands's ids, as its tile in the Library
  // (one that is gone has no colour and takes no place among them)
  const order = b.marche
    .filter((m) => !m.gone)
    .map((m) => m.id)
    .sort();
  const tintOf = (m: BrandChoices["marche"][number], shade?: "confezione") =>
    m.gone ? tint("muted") : brandTint(order.indexOf(m.id), shade);
  return [
    tile(null, null, food.meal.ingredients.noBrand, tint("muted")),
    ...b.marche.flatMap((m) => [
      ...[tile(m.id, null, m.name, tintOf(m), m)].filter((o) => o.value === value),
      ...m.packs
        // one that is gone only where it is this line's own
        .filter((k) => !(m.gone || k.gone) || brandPick(m.id, k.id) === value)
        .map((k) =>
          tile(
            m.id,
            k.id,
            k.name + " · " + m.name,
            m.gone || k.gone ? tint("muted") : tintOf(m, "confezione"),
            m,
            k.cents,
            packPerKg(k),
            k.name,
          ),
        ),
    ]),
  ];
}
