/**
 * A riga's marca · confezione as the kit's choice tiles (PAT-111, Q-292 (a), Q-409 (c)): one
 * builder for a day's riga and a saved pasto's in the Elenco (his 5 Dec, W-146: «perché non lo
 * fai esattamente uguale alla timeline? … unifica il codice e i comportamenti di tutto»). Pure.
 */
import {
  brandTint,
  F,
  type BoxEntry,
  type ChoiceOption,
  type ChoiceSort,
} from "@lifeos/kit";
import { food } from "@/i18n/food";

type Score = NonNullable<BoxEntry["score"]>;

/** A cibo's choices: its own voto and each marca with its voto and confezioni. */
export type MarcaChoices = {
  /** The cibo's own voto per 100 kcal: «Nessuna marca»'s tile (his W-146, 5 Dec). */
  score?: Score;
  marche: readonly {
    id: string;
    name: string;
    /** Its voto per 100 kcal, as its box in the Elenco (Q-292 (a)). */
    score?: Score;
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

/** The row's order: by voto, then € a kg from the lowest (PAT-42). */
export const marcaSorts = (): ChoiceSort[] => [
  { key: "voto", label: food.meal.ingredients.brandSorts.voto },
  { key: "perKg", label: food.meal.ingredients.brandSorts.perKg, way: "up" },
];

/**
 * The tiles: «Nessuna marca» with the cibo's own voto, then each confezione as «confezione ·
 * marca» (the size first: a cut name still tells two apart) in its marca's colour, a lighter
 * shade per confezione, with its price, € a kg (or a l) and its marca's voto; a bare marca only
 * where it is this riga's own (`value`).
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
    score: Score | undefined,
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
      ...(score ? { score } : {}),
      ...(f ? { values: { perKg, voto: score?.value ?? null } } : {}),
    };
  };
  // each marca's colour by the order of the marche's ids, as its tile in the Elenco
  const order = b.marche.map((m) => m.id).sort();
  return [
    tile(null, null, food.meal.ingredients.noBrand, "var(--muted)", b.score),
    ...b.marche.flatMap((m) => [
      ...[tile(m.id, null, m.name, brandTint(order.indexOf(m.id)), m.score)].filter(
        (o) => o.value === value,
      ),
      // € a kg (or a l): cents per gram × 1000 / 100
      ...m.packs.map((k) =>
        tile(
          m.id,
          k.id,
          k.name + " · " + m.name,
          brandTint(order.indexOf(m.id), "confezione"),
          m.score,
          k.cents,
          k.cents && k.size ? (k.cents * 10) / k.size : null,
        ),
      ),
    ]),
  ];
}
