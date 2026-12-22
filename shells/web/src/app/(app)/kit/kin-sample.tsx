"use client";
/** Kinship rows in the gallery (PAT-103): a stored parent stepped, a found one, a long name, «+». */
import { useState } from "react";
import { F, KinRows, LineCells } from "@lifeos/kit";
import { food } from "@/i18n/food";

const DOWN = [
  ["GELATO proteico cioccolato e nocciola", 512, 67],
  ["GELATO proteico al pistacchio", 526, 61],
  ["GELATO alla panna", 440, 27],
] as const;
const STRIP = [
  { w: 34, c: "var(--macro-protein)" },
  { w: 30, c: "var(--macro-carbs)" },
  { w: 36, c: "var(--macro-fat)" },
];

export function KinSample() {
  const [k, setK] = useState(1.5);
  return (
    <div className="k-stack g3">
      <KinRows
        words={food.meal.kin}
        candidates={[
          {
            id: "a",
            name: "Porridge Proteico",
            uses: 12,
            type: "recipe",
            node: <LineCells name="Porridge Proteico" value="476 kcal" />,
          },
          {
            id: "b",
            name: "Gnocchi alla sorrentina",
            uses: 3,
            type: "recipe",
            node: <LineCells name="Gnocchi alla sorrentina" value="612 kcal" />,
          },
        ]}
        parents={[
          {
            key: "g",
            name: "Gelato Proteico",
            k: F.input(k, 2),
            onGo: () => {},
            step: {
              minus: "Meno Gelato Proteico",
              plus: "Più Gelato Proteico",
              onMinus: () => setK((x) => Math.max(0.25, x - 0.25)),
              onPlus: () => setK((x) => x + 0.25),
            },
          },
          { key: "p", name: "Porridge Proteico", k: "1", onGo: () => {} },
        ]}
        children={[
          {
            key: "c1",
            name: "GELATO proteico cioccolato e nocciola",
            k: "1",
            href: "#kin",
          },
          { key: "c2", name: "GELATO proteico al pistacchio", k: "1", onGo: () => {} },
        ]}
        onAddParent={() => {}}
        onAddChild={() => {}}
      />
      {/* kin with values of their own: a list down, the «+» at its head (W-214) */}
      <KinRows
        words={food.meal.kin}
        candidates={[]}
        parents={[]}
        children={DOWN.map(([name, kcal, value]) => ({
          key: name,
          name,
          k: "1",
          onGo: () => {},
          line: {
            value: F.num(kcal, "kcal"),
            score: { value, parts: [], missing: [] },
            strip: STRIP,
          },
        }))}
        onAddChild={() => {}}
      />
      {/* no kin yet: each row is its «+» alone, wide, its words written (§163) */}
      <KinRows
        words={food.meal.kin}
        candidates={[]}
        parents={[]}
        children={[]}
        onAddParent={() => {}}
        onAddChild={() => {}}
      />
    </div>
  );
}
