"use client";
/**
 * The ingredients table in the gallery (PAT-103, PAT-13): a name shared by a parent, an amount
 * typed in place, and each row's tile that opens its page (§241 (g)).
 */
import { useState } from "react";
import { F, IngredientTable, type IngredientRow } from "@lifeos/kit";

export function IngredientSample() {
  const [oats, setOats] = useState(60);
  const rows: IngredientRow[] = [
    {
      key: "oats",
      name: "Fiocchi d'avena",
      meta: "Lidl",
      amount: F.num(oats, "g"),
      value: oats,
      unit: "g",
      shares: [],
      editable: true,
      href: "#ingredienti",
    },
    {
      key: "milk",
      name: "Latte scremato proteico senza lattosio",
      amount: F.num(250, "ml"),
      value: 250,
      unit: "ml",
      shares: [{ tone: 0, w: 100 }],
      editable: false,
      href: "#ingredienti",
    },
    {
      key: "salt",
      name: "Sale",
      amount: F.num(1, "g"),
      value: 1,
      unit: "g",
      shares: [],
      editable: false,
    },
  ];
  return (
    <IngredientTable
      rows={rows}
      words={{
        add: "Aggiungi un ingrediente",
        edit: (n) => "Quanto " + n,
        remove: "Togli",
        open: (n) => "Apri " + n,
      }}
      onAdd={() => {}}
      onSet={(key, v) => key === "oats" && setOats(v)}
      onRemove={() => {}}
    />
  );
}
