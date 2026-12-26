/** What a fill file of `scripts/data` may hold (`fill-foods.ts` runs it, step by step). */
import type { Packs } from "./fill-foods-packs";
import type { Unit } from "./fill-foods-units";

type Value = { num: string; source: string };
export type Data = Packs & {
  /** A food made when no live food has its name (Q-118): its unit, label values and group. */
  foods?: {
    name: string;
    unit: "g" | "ml";
    group: string;
    label: Record<string, string>;
    source: string;
  }[];
  /** An archived food brought back first, so the steps after it see it (W-36). */
  restore?: { cibo: string; why: string }[];
  /** A food's label values set to a photo's, his own included, on his word (Q-146 (a)). */
  label?: {
    cibo: string;
    /** The label of a marca already there, in place of the cibo's own; of its `pack`, by name. */
    marca?: string;
    pack?: string;
    values: Record<string, string>;
    source: string;
  }[];
  /**
   * A pack split in two joined (Q-99 (a)): the sizeless pack's barcode onto its brand's pack of
   * this size, the sizeless one deleted.
   */
  joinPacks?: { cibo: string; marca: string; into: number; why: string }[];
  /** A sizeless pack's size, as he read it on the pack (Q-99 (a)); its name follows («500 g», W-201). */
  packSizes?: {
    cibo: string;
    marca: string;
    pack: string;
    size: number;
    why: string;
  }[];
  /** A pack put by mistake under the wrong food, deleted with its price (W-36). */
  dropPacks?: { cibo: string; marca: string; size: number; why: string }[];
  /**
   * A day's lines of one food moved to another (Q-147 (a)): each taken out and put back on the
   * same entry with the other food, its snapshot (ADR-0007) the other food's values.
   */
  moveLines?: {
    from: string;
    to: string;
    day: string;
    why: string;
    /** The other food's price per 100 (`cost.ts` choicePrices), for a line that had one. */
    cents?: string;
  }[];
  /**
   * A food's unit set to how he measures it (W-38, his 30 Nov: «La teriyaki sauce viene misurata
   * in grammi»): the food's unit and the unit of every line and meal saved's line of it; the
   * numbers stay (a total reads quantity × per 100, never the unit word).
   */
  units?: Unit[];
  /** A food archived, never deleted (W-35: «archiviare, se non eliminare»). */
  archive?: { cibo: string; why: string }[];
  /** One value per food and field, filled only where his is empty. */
  fill: { cibo: string; field: string; num: string; source: string }[];
  /** A brand under a food, made when missing, with its own estimates. */
  brands: {
    cibo: string;
    name: string;
    estimates: Record<string, Value>;
    /** Its own label (a photo), when it differs from its food's; else the food's (PAT-17). */
    label?: Record<string, string>;
    /** Where that label was read (W-201, W-205): refused without it. */
    labelSource?: string;
  }[];
  /**
   * A value Claude's own fill wrote, corrected (his §322: a US enriched record's iron and folate
   * are not an Italian bread's): only while its source is still `was` — a value he typed is
   * never touched; `num` null takes it out.
   */
  correct?: {
    cibo: string;
    /** The value of a marca already there; of its `pack`, by name. */
    marca?: string;
    pack?: string;
    field: string;
    num: string | null;
    was: string;
    source: string;
  }[];
  /** A food's group (the icons' list), set only where it has none or «?» (his §324). */
  groups?: { cibo: string; group: string; source: string }[];
  /**
   * A shop's price of a pack (his §324: «metti i costi medi della lidl»): the brand and the pack
   * made when missing, the price a «manual» purchase on the day the source shows it (Q-52 (a));
   * a pack with any price of his is kept.
   */
  prices?: {
    cibo: string;
    marca: string;
    size: number;
    unit: "g" | "ml";
    cents: number;
    day: string;
    source: string;
    /** The pack's barcode, set when the pack is made here. */
    barcode?: string;
    /** The pack by its name, where two packs of the brand share a size («fino», «grosso»). */
    pack?: string;
  }[];
};
