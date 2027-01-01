"use client";
/**
 * The ingredients table in the gallery (PAT-103, PAT-13): a pasto held as a line, the
 * Library's own shut row with its «× k» (Q-630 (a)), one with its ricette open under it (Q-695 (a)); an amount typed in place, and each row's tile that opens its page (§241 (g)); a line's brand · confezione
 * as one row of the Library's tiles under it (Q-409 (c)).
 */
import { useState } from "react";
import {
  brandTint,
  F,
  IngredientTable,
  ShutBox,
  useToast,
  type IngredientRow,
} from "@lifeos/kit";

const saved = async () => null;
const strip = [
  { w: 42, c: "var(--protein)" },
  { w: 46, c: "var(--carbs)" },
  { w: 12, c: "var(--fat)" },
];
const shut = (title: string, value: string) => (
  <ShutBox entry={{ fam: "food", of: { kind: "meal" }, title, value, strip }} />
);
/** A pasto's ricetta, as the Elenco says it. */
const ricetta = (
  value: string,
  label: string,
  kcal: string,
  more: string[],
  i: number,
) => ({
  ...{ value, label, tint: brandTint(i), face: { values: [kcal], more, strip } },
  reads: { name: label, facts: more, icon: { kind: "meal", fam: "food" } as const },
});

export function IngredientSample() {
  const [oats, setOats] = useState(60);
  const [k, setK] = useState(1.5);
  // a line slid to the left (or Del on it) goes, «Annulla» (or Ctrl+Z) puts it back
  const [out, setOut] = useState<readonly string[]>([]);
  const { say, toast } = useToast();
  const rows: IngredientRow[] = [
    {
      key: "held",
      name: "Gelato proteico",
      amount: "×\u00a0" + F.input(k, 2),
      value: k,
      unit: "",
      editable: true,
      held: {
        onOpen: () => {},
        node: shut("Gelato proteico", "251 kcal"),
      },
    },
    {
      ...{
        key: "ways",
        name: "Porridge alla mela",
        amount: "×\u00a01",
        value: 1,
        unit: "",
      },
      editable: true,
      held: {
        onOpen: () => {},
        node: shut("Porridge alla mela · Senza mandorle", "421 kcal"),
        open: shut("Porridge alla mela", "421 kcal"),
        href: "#ingredienti",
      },
      metaChoose: {
        ...{ label: "Ricette di Porridge alla mela", value: "plain", open: true },
        save: saved,
        options: [
          ricetta("plain", "Senza mandorle", "421 kcal", ["≈ 0,96 €"], 0),
          ricetta("rich", "Con le mandorle", "541 kcal", ["≈ 1,40 €"], 1),
        ],
      },
    },
    {
      key: "oats",
      name: "Fiocchi d'avena",
      meta: "500 g · Lidl",
      metaChoose: {
        label: "Marca di Fiocchi d'avena",
        value: "lidl|500",
        open: true,
        save: saved,
        options: [
          {
            value: "lidl|500",
            label: "500 g · Lidl",
            face: { values: ["372 kcal"], more: ["0,89 €", "1,78 €/kg"], voto: 78 },
            tint: brandTint(0, "confezione"),
          },
          {
            value: "quaker|375",
            label: "375 g · Quaker",
            face: { values: ["379 kcal"], more: ["2,49 €", "6,64 €/kg"], voto: 52 },
            tint: brandTint(1, "confezione"),
          },
          { value: "|", label: "Nessuna marca", tint: "var(--muted)" },
        ],
      },
      amount: F.num(oats, "g"),
      value: oats,
      unit: "g",
      editable: true,
      href: "#ingredienti",
    },
    {
      key: "milk",
      name: "Latte scremato proteico senza lattosio",
      amount: F.num(250, "ml"),
      value: 250,
      unit: "ml",
      editable: false,
      href: "#ingredienti",
    },
    {
      key: "salt",
      name: "Sale",
      amount: F.num(1, "g"),
      value: 1,
      unit: "g",
      editable: false,
    },
  ];
  return (
    <>
      <IngredientTable
        rows={rows.filter((r) => !out.includes(r.key))}
        words={{
          add: "Aggiungi un ingrediente",
          edit: (n) => "Quanto " + n,
          remove: "Togli",
          open: (n) => "Apri " + n,
        }}
        onAdd={() => {}}
        onSet={(key, v) => {
          if (key === "held") setK(v);
          if (key === "oats") setOats(v);
        }}
        onRemove={(key) => {
          setOut((o) => [...o, key]);
          say("Tolto", () => setOut((o) => o.filter((x) => x !== key)));
        }}
      />
      {toast}
    </>
  );
}
