/**
 * A line's brand · confezione as the kit's choice tiles (PAT-111, Q-292 (a), Q-409 (c)): one
 * builder for a day's line and a saved meal's in the Library (his 5 Dec, W-146: «perché non lo
 * fai esattamente uguale alla timeline? … unifica il codice e i comportamenti di tutto»). Pure.
 */
import { brandTint, F, type ChoiceOption, type ChoiceSort } from "@lifeos/kit";
import { food } from "@/i18n/food";

/**
 * A food's choices: each brand with its packs. No score on a choice (his 5 Dec night: «è
 * ripetitivo perché sta sopra»): a pick changes the line's own score, right above.
 */
export type BrandChoices = {
  marche: readonly {
    id: string;
    name: string;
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
 * price and € a kg (or a l); a bare brand only where it is this line's own (`value`).
 */
export function brandOptions(
  b: BrandChoices,
  value: string,
  unit: string,
): ChoiceOption[] {
  const per = unit === "ml" ? "l" : "kg";
  const tile = (
    p: string | null,
    f: string | null,
    label: string,
    tint: string,
    cents?: number,
    perKg: number | null = null,
  ): ChoiceOption => {
    const sub = [
      ...(cents ? [F.num(cents / 100, "€")] : []),
      ...(perKg === null ? [] : [F.num(perKg, "€") + "/" + per]),
    ].join(" · ");
    return {
      value: brandPick(p, f),
      label,
      tint,
      ...(sub ? { sub } : {}),
      ...(f ? { values: { perKg } } : {}),
    };
  };
  // each brand's colour by the order of the brands's ids, as its tile in the Library
  // (one that is gone has no colour and takes no place among them)
  const order = b.marche
    .filter((m) => !m.gone)
    .map((m) => m.id)
    .sort();
  const tintOf = (m: BrandChoices["marche"][number], shade?: "confezione") =>
    m.gone ? "var(--muted)" : brandTint(order.indexOf(m.id), shade);
  return [
    tile(null, null, food.meal.ingredients.noBrand, "var(--muted)"),
    ...b.marche.flatMap((m) => [
      ...[tile(m.id, null, m.name, tintOf(m))].filter((o) => o.value === value),
      // € a kg (or a l): cents per gram × 1000 / 100
      ...m.packs
        // one that is gone only where it is this line's own
        .filter((k) => !(m.gone || k.gone) || brandPick(m.id, k.id) === value)
        .map((k) =>
          tile(
            m.id,
            k.id,
            k.name + " · " + m.name,
            m.gone || k.gone ? "var(--muted)" : tintOf(m, "confezione"),
            k.cents,
            k.cents && k.size ? (k.cents * 10) / k.size : null,
          ),
        ),
    ]),
  ];
}
