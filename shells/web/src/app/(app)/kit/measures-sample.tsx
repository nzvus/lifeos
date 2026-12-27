"use client";
/**
 * A food's measures changed in place, as its box in the Library (PAT-13 R3, his §197, §241 (e)): a
 * ring held turns its number into a field where it is. The one place in the
 * gallery where `e2e/edit.ts` reaches a held ring (edit-engine tasks 7, slice 25).
 */
import { useState } from "react";
import {
  Nutrients,
  PlanBox,
  ThingBox,
  withSource,
  type NutrientsData,
} from "@lifeos/kit";
import { RINGS_SAMPLE } from "./samples";

const ALMONDS = withSource(
  {
    kcal: { v: 600 },
    macros: [
      { key: "protein", v: 21 },
      { key: "carbs", v: 10 },
      { key: "fat", v: 50 },
      { key: "fiber", v: 3 },
    ],
    limits: [
      { key: "sugars", v: 2, t: 84 },
      { key: "sat", v: 13, t: 22 },
    ],
  },
  () => ({
    choose: {
      label: "Da dove viene",
      value: "label",
      options: [
        { value: "label", label: "etichetta" },
        { value: "table", label: "tabella" },
        { value: "estimate", label: "stima" },
      ],
      save: async () => null,
    },
  }),
);

/** A macro's ring grown where it stands (W-273): its area right under the row. */
export function GrownRingSample() {
  const [picked, setPicked] = useState<string | null>("fat");
  return (
    <ThingBox
      drawing
      density="row"
      startOpen
      doors={[]}
      entry={{
        fam: "food",
        of: { kind: "ingredient", group: "nuts" },
        title: "Mandorle",
        value: "600 kcal/100",
      }}
    >
      <div className="k-zones">
        <div className="k-stack g2 k-bars">
          <Nutrients
            data={ALMONDS}
            part="main"
            chips={false}
            inline
            openFirst="fat"
            picked={picked}
            onPick={(k) => setPicked((p) => (p === k ? null : k))}
          />
        </div>
      </div>
    </ThingBox>
  );
}

export function MeasuresSample() {
  // a food's kcal is its macros' (no value of its own): its cell is drawn, never held, as on
  // his Carrots (measured 13 Dec); the rings are held
  const [data, setData] = useState<NutrientsData>({ macros: RINGS_SAMPLE.macros });
  const save = async (key: string, n: number) => {
    setData((d) => ({
      ...d,
      macros: d.macros.map((m) => (m.key === key ? { ...m, v: n } : m)),
    }));
    return null;
  };
  return (
    <PlanBox
      density="row"
      startOpen
      entry={{
        fam: "food",
        of: { kind: "ingredient", group: "cereals" },
        title: "Fiocchi d’avena integrali",
        value: "372 kcal/100",
        href: "#misure",
      }}
      misure={{ nutrients: data, save }}
    />
  );
}
