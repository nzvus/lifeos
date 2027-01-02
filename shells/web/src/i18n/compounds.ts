/** i18n/compounds.ts — the words of alcohol and EPA+DHA among the «Composti» (FD-65). */
import { ALCOHOL_UNIT_G } from "@lifeos/core/food/compounds";
import { F } from "@lifeos/kit";

/** «1,5 unità»: grams of alcohol in units of 12 g. */
const units = (g: number) => F.n(g / ALCOHOL_UNIT_G, 1) + " unità";

export const compounds = {
  alcohol: "Alcol",
  epaDha: "EPA + DHA",
  pill: (g: number) => "alcol " + F.num(g, "g") + " · " + units(g),
  /** A day's units, its week's, and its risk; `low` null: a food's, not judged. */
  units: (g: number, week: number | null, low: boolean | null) =>
    units(g) +
    (week === null ? "" : ", " + units(week) + " nella settimana") +
    (low === null
      ? "."
      : low
        ? ": rischio basso, non nullo."
        : ": oltre il rischio basso."),
  onWeek: "Si giudica sulla media della settimana.",
};
