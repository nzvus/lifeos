/** The micros of the gallery's pairs (`state-sample`, `asked-sample`): every one of a food's box,
 *  each at a made-up share of its need. */
import type { NutrientsData } from "@lifeos/kit";
import { MEAL_SAMPLE } from "./samples";

type Micros = NonNullable<NutrientsData["micros"]>;
const item = (key: string, name: string, t: number, unit: string, share: number) => ({
  key,
  name,
  v: t * share,
  t,
  unit,
});

export const FULL_MICROS: Micros = {
  summary: "",
  groups: [
    {
      name: "Vitamine",
      items: [
        item("vitA", "A", 750, "µg", 0.2),
        item("vitC", "C", 110, "mg", 0.5),
        item("vitD", "D", 15, "µg", 0.1),
        item("vitE", "E", 13, "mg", 0.4),
        item("vitK", "K1", 70, "µg", 0.6),
        item("b12", "B12", 4, "µg", 0.3),
        item("folate", "Folati", 330, "µg", 0.25),
        item("choline", "Colina", 400, "mg", 0.15),
      ],
    },
    {
      name: "Minerali",
      items: [
        item("ca", "Calcio", 950, "mg", 0.3),
        item("fe", "Ferro", 11, "mg", 0.45),
        item("zn", "Zinco", 11, "mg", 0.35),
        item("mg", "Magnesio", 350, "mg", 0.25),
        item("k", "Potassio", 3500, "mg", 0.2),
        item("na", "Sodio", 2000, "mg", 0.4),
        item("i", "Iodio", 150, "µg", 0.1),
        item("se", "Selenio", 70, "µg", 0.5),
      ],
    },
  ],
};
export const SALT = { key: "salt" as const, v: 2, t: 5 };

const { macros } = MEAL_SAMPLE;
/** A meal's numbers, and the same meal's when none is known. */
export const KNOWN: NutrientsData = {
  macros,
  kcal: { v: 533 },
  micros: FULL_MICROS,
  limits: [SALT],
};
export const NONE: NutrientsData = {
  macros: macros.map((m) => ({ ...m, v: 0, unknown: true, foods: [], kinds: [] })),
  micros: {
    ...FULL_MICROS,
    groups: FULL_MICROS.groups.map((g) => ({
      ...g,
      items: g.items.map((i) => ({ ...i, v: 0, unknown: true })),
    })),
  },
  limits: [{ ...SALT, v: 0, unknown: true }],
};
