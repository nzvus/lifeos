/** Each cibo's marche, packs and stati on a day's righe, by cibo id (Q-238 (a)): a line's drop-down. */
import type { MarcaChoices } from "@/features/box/marca-choice";
import type { StatiOf } from "@/features/box/stati-row";

export type Brands = Readonly<
  Record<
    string,
    MarcaChoices & {
      /** Its stati (change 2026-12-04-stato §3b, round). */
      stati?: StatiOf;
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
