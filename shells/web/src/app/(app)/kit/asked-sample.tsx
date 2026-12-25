"use client";
/**
 * One state, one drawing (W-56): a meal whose numbers are not known, and the same meal with them.
 * What is asked for stands in its own shape and place, its line dashed and its fill gone;
 * `e2e/kit.spec.ts` compares the boxes of the two, piece by piece. Names and numbers are made up.
 */
import { F, MealBox, type NutrientsData } from "@lifeos/kit";
import { MEAL_SAMPLE } from "./samples";

const { macros } = MEAL_SAMPLE;
const KNOWN: NutrientsData = { macros, kcal: { v: 533 } };
const ASKED: NutrientsData = {
  macros: macros.map((m) => ({ ...m, v: 0, unknown: true, foods: [], kinds: [] })),
};
const save = async () => null;

const box = (title: string, data: NutrientsData, euros: number) => (
  <MealBox
    density="row"
    startOpen
    asks
    save={save}
    entry={{ fam: "food", of: { kind: "meal" }, title }}
    data={data}
    slots={[]}
    actions={[
      { key: "library", label: "Nell’Elenco", icon: "library", onClick: () => {} },
      { key: "bin", label: "Elimina", danger: "delete", onClick: () => {} },
    ]}
    price={{
      v: Number.isNaN(euros) ? "+ €" : F.num(euros, "€"),
      w: "",
      edit: { value: euros, asks: Number.isNaN(euros), label: "Costo", save },
    }}
  />
);

export function AskedSample() {
  return (
    <section className="k-section g2" id="da-dire" aria-label="Non noto, poi scritto">
      <h2>Non noto, poi scritto</h2>
      <div data-state="asked">{box("Panino al bar", ASKED, NaN)}</div>
      <div data-state="known">{box("Panino al bar", KNOWN, 6.5)}</div>
    </section>
  );
}
