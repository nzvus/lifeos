/** Each food's brands, packs and preps on a day's lines, by food id (Q-238 (a)): a line's drop-down. */
import type { BrandChoices } from "@/features/box/brand-choice";
import type { PrepsOf } from "@/features/box/preps-row";

export type Brands = Readonly<
  Record<
    string,
    BrandChoices & {
      /** Its preps (change 2026-12-04-stato §3b, round). */
      stati?: PrepsOf;
    }
  >
>;

/** A line moved to a brand, or its preps saved (Q-238 (a), Q-332 (a)): answers a refusal, or null. */
export type OnBrand = (
  lineId: string,
  name: string,
  key: string,
  format: string | null,
  /** Its preps (Q-332 (a)); null: as weighed. */
  preps: readonly string[] | null,
  label: string,
  /** A prep's tap: saved with no toast — the tile says it, a second tap undoes it (stato §26). */
  quiet?: boolean,
) => Promise<string | null>;
