"use client";
/**
 * Small, touched it opens (PAT-103, W-214, Q-646 (a)): the one chip in the gallery. A food's
 * brands with none on, then one on; a session's exercises, each its movement's symbol with its
 * tool, two alike with their names; a meal with its ways under its price, one on. A tap opens
 * another: the row slides, the chip stays under the finger. Names and numbers are made up.
 */
import { useState } from "react";
import {
  brandTint,
  energyStrip,
  F,
  LiveChips,
  MealBox,
  VariantRow,
  type LiveChip,
  type VariantFace,
} from "@lifeos/kit";
import { MEAL_SAMPLE, MEAL_SCORE } from "./samples";

const save = async () => null;
const face = (
  kcal: number,
  score: number,
  more: string,
  [protein, carbs, fat, fiber]: readonly [number, number, number, number],
): VariantFace => ({
  values: [F.num(kcal, "kcal")],
  voto: score,
  more: [more],
  strip: energyStrip({
    macros: [
      { key: "protein", v: protein },
      { key: "carbs", v: carbs },
      { key: "fat", v: fat },
      { key: "fiber", v: fiber },
    ],
  }),
});
const BRANDS = (
  [
    ["a", "Molino Bianco", face(372, 78, "1,78 €/kg", [13, 59, 7, 10])],
    ["b", "Campo", face(379, 52, "5,90 €/kg", [11, 60, 8, 9])],
    ["c", "Fiocchi della Valle Alta", face(361, 31, "2,10 €/kg", [12, 65, 5, 6])],
  ] as const
).map(([key, label, f], i) => ({ key, label, tint: brandTint(i), onRename: save, ...f }));
const WAYS = (
  [
    ["a", "Porridge lamponi e noci", face(533, 71, "≈ 1,42 €", [32, 60, 15, 11])],
    ["b", "Porridge al cacao", face(498, 55, "≈ 1,18 €", [30, 62, 12, 9])],
    ["c", "Porridge con mela e cannella", face(471, 64, "≈ 0,96 €", [27, 70, 8, 12])],
  ] as const
).map(([key, label, f]) => ({ key, label, slots: [], ...f }));
const TWO = [
  ["a", "Senza mandorle", face(421, 0, "", [21, 56, 12, 9])] as const,
  ["b", "Con le mandorle", face(541, 0, "", [26, 58, 22, 10])] as const,
].map(([key, label, { values = [], strip = [] }], i) => ({
  ...{ key, label, values, strip },
  tint: brandTint(i),
}));
const press = (equipment: string) => ({
  symbol: { fam: "train", pattern: "horizontal_press", equipment },
});
const EXERCISES: LiveChip[] = (
  [
    { key: "a", name: "Panca con manubri", hue: "chest", marks: [{ done: "good" }, {}] },
    { key: "b", name: "Spinte alla macchina", hue: "chest", marks: [{}, {}, {}] },
    { key: "c", name: "Spinte da seduto", hue: "chest", marks: [{}, {}] },
    { key: "d", name: "Croci ai cavi", hue: "chest", marks: [{}, {}, {}] },
  ] as LiveChip[]
).map((c, i) => ({
  ...c,
  ...[
    press("manubri"),
    press("macchina"),
    press("macchina"),
    { symbol: { fam: "train", pattern: "fly", equipment: "cavi" } },
  ][i],
}));
const words = { row: "Marche", add: "+ Marca", name: "Nome della marca" };

export function TouchSample() {
  const [none, setNone] = useState<string | undefined>(undefined);
  const [on, setOn] = useState<string | undefined>("a");
  const [lit, setLit] = useState("a");
  const [way, setWay] = useState("a");
  return (
    <section className="k-section g2" id="toccata" aria-label="Piccola, toccata si apre">
      <h2>Piccola, toccata si apre</h2>
      <div className="k-box food bands">
        <div className="k-stack g1">
          <VariantRow
            items={BRANDS}
            on={none}
            onPick={setNone}
            onAdd={save}
            words={words}
          />
          <VariantRow items={BRANDS} on={on} onPick={setOn} onAdd={save} words={words} />
          {/* a voce's two ricette, none made there: they share the row (Q-695 (a)) */}
          <VariantRow
            items={TWO}
            on={way}
            onPick={setWay}
            words={{ row: "Ricette", add: "", name: "" }}
            kind="meals"
          />
        </div>
      </div>
      <LiveChips label="Gli esercizi" lit={lit} pick={setLit} chips={EXERCISES} />
      <MealBox
        density="row"
        startOpen
        entry={{
          fam: "food",
          of: { kind: "meal" },
          title: "Porridge proteico",
          value: F.num(533, "kcal"),
          score: MEAL_SCORE,
        }}
        data={MEAL_SAMPLE}
        slots={[]}
        price={{ v: "≈ 1,42 €", w: "" }}
        variants={WAYS}
        picked="b"
        variantsLabel="Ricette"
        variantWords={{ add: "+ Ricetta", name: "Nome della ricetta" }}
        onAddVariant={save}
      />
    </section>
  );
}
