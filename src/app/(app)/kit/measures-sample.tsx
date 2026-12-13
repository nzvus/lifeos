"use client";
/**
 * A food's measures changed in place, as its box in the Library (PAT-13 R3, his §197, §241 (e)): a
 * ring held turns its number into a field where it is. The one place in the
 * gallery where `e2e/edit.ts` reaches a held ring (edit-engine tasks 7, slice 25).
 */
import { useState } from "react";
import { PlanBox, type NutrientsData } from "@lifeos/kit";
import { RINGS_SAMPLE } from "./samples";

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
