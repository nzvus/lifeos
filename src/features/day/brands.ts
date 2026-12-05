/** Each cibo's marche, packs and stati on a day's righe, by cibo id (Q-238 (a)): a line's drop-down. */
import type { BoxEntry } from "@lifeos/kit";
import type { KeepLine, StatiOf } from "@/features/box/stati-row";
import type { Details } from "./details";

export type Brands = Readonly<
  Record<
    string,
    {
      /** Its stati (change 2026-12-04-stato §3b, round). */
      stati?: StatiOf;
      /** The cibo's own voto per 100 kcal: «Nessuna marca»'s tile (his W-146, 5 Dec). */
      score?: NonNullable<BoxEntry["score"]>;
      marche: readonly {
        id: string;
        name: string;
        /** Its voto per 100 kcal, as its box in the Elenco (Q-292 (a)). */
        score?: NonNullable<BoxEntry["score"]>;
        /** Each confezione with its price in cents and its size, when known. */
        packs: readonly { id: string; name: string; cents?: number; size?: number }[];
      }[];
    }
  >
>;

/** A riga moved to a marca, or its stati saved (Q-238 (a), Q-332 (a)): answers a refusal, or null. */
export type OnBrand = (
  lineId: string,
  name: string,
  key: string,
  format: string | null,
  /** Its stati (Q-332 (a)); null: as weighed. */
  stati: readonly string[] | null,
  label: string,
  /** A stato's tap: saved with no toast — the tile says it, a second tap undoes it (stato §26). */
  quiet?: boolean,
) => Promise<string | null>;

/** The righe a pasto's keeping row reaches (stato §29): each with its cibo's stati, saved quietly. */
export function keepLines(
  lines: Details["lines"],
  brands: Brands,
  onBrand: OnBrand,
): KeepLine[] {
  return lines.flatMap((l) => {
    const e = l.edit;
    const st = e?.item ? brands[e.item]?.stati : undefined;
    if (!e?.item || !st) return [];
    const k = e.product ? e.item + ":" + e.product : e.item;
    return [
      {
        lineId: e.id,
        label: l.label,
        st,
        saved: e.stati,
        save: (on: readonly string[], said: string) =>
          onBrand(e.id, l.label, k, e.pack, on, said, true),
      },
    ];
  });
}
