/**
 * A riga's marca · confezione as the kit's choice tiles (PAT-111, Q-292 (a), Q-409 (c)): one
 * builder for a day's riga and a saved pasto's in the Elenco (his 5 Dec, W-146: «perché non lo
 * fai esattamente uguale alla timeline? … unifica il codice e i comportamenti di tutto»). Pure.
 */
import { brandTint, F, type ChoiceOption, type ChoiceSort } from "@lifeos/kit";
import { food } from "@/i18n/food";

/**
 * A cibo's choices: each marca with its confezioni. No voto on a choice (his 5 Dec night: «è
 * ripetitivo perché sta sopra»): a pick changes the riga's own voto, right above.
 */
export type MarcaChoices = {
  marche: readonly {
    id: string;
    name: string;
    /** Each confezione with its price in cents and its size, when known. */
    packs: readonly { id: string; name: string; cents?: number; size?: number }[];
  }[];
};

/** A pick as one value: «product|pack», either empty. */
export const marcaPick = (product: string | null, pack: string | null) =>
  (product ?? "") + "|" + (pack ?? "");

/** A value back to its marca and confezione. */
export function marcaOf(value: string): { product: string | null; pack: string | null } {
  const [p, f] = value.split("|");
  return { product: p || null, pack: f || null };
}

/** The row's order: € a kg from the lowest (PAT-42), what each tile says. */
export const marcaSorts = (): ChoiceSort[] => [
  { key: "perKg", label: food.meal.ingredients.brandSorts.perKg, way: "up" },
];

/**
 * The tiles: «Nessuna marca», then each confezione as «confezione · marca» (the size first: a cut
 * name still tells two apart) in its marca's colour, a lighter shade per confezione, with its
 * price and € a kg (or a l); a bare marca only where it is this riga's own (`value`).
 */
export function marcaOptions(
  b: MarcaChoices,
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
      value: marcaPick(p, f),
      label,
      tint,
      ...(sub ? { sub } : {}),
      ...(f ? { values: { perKg } } : {}),
    };
  };
  // each marca's colour by the order of the marche's ids, as its tile in the Elenco
  const order = b.marche.map((m) => m.id).sort();
  return [
    tile(null, null, food.meal.ingredients.noBrand, "var(--muted)"),
    ...b.marche.flatMap((m) => [
      ...[tile(m.id, null, m.name, brandTint(order.indexOf(m.id)))].filter(
        (o) => o.value === value,
      ),
      // € a kg (or a l): cents per gram × 1000 / 100
      ...m.packs.map((k) =>
        tile(
          m.id,
          k.id,
          k.name + " · " + m.name,
          brandTint(order.indexOf(m.id), "confezione"),
          k.cents,
          k.cents && k.size ? (k.cents * 10) / k.size : null,
        ),
      ),
    ]),
  ];
}
