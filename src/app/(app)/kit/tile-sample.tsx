"use client";
/**
 * The one Tile, its 16 kinds at levels 0 · 1 · 2 (Deliver ①, proposal §358–§360), each on his
 * 27 Nov export (numbers counted there, see §360). The saves only keep the value here: the
 * gallery writes nothing.
 */
import { useState } from "react";
import { Tile, type TileData, type TileTick } from "@lifeos/kit";
import { STORES } from "./andamento-sample";

const NEED = 2900;
const WATER7: [string, number][] = [
  ["S", 500],
  ["D", 1500],
  ["L", 2000],
  ["M", 1250],
  ["M", 1000],
  ["G", 250],
  ["V", 500],
];
// 31 Oct → 27 Nov, ml per day
const WATER28 = [
  0, 0, 0, 1750, 1750, 1750, 1000, 1000, 0, 3000, 2000, 2500, 1750, 1500, 1250, 750, 2000,
  500, 1250, 2000, 1000, 500, 1500, 2000, 1250, 1000, 250, 500,
];
const WEIGHTS = [75.6, 75.2, 75.6, 77.2, 77.0, 78.0, 77.0, 76.1, 77.0, 76.8, 77.3, 76.6];
// minutes from 20:00: 27, 26, 25, 23, 22, 20, 19 Nov
const NIGHTS = [
  { from: 240, to: 625 },
  { from: 286, to: 747 },
  { from: 240, to: 600 },
  { from: 290, to: 630 },
  { from: 260, to: 740 },
  { from: 287, to: 670 },
  { from: 288, to: 770 },
];
const LUNCH: [string, number][] = [
  ["patate", 228],
  ["macinato", 163],
  ["latte", 37],
  ["carote", 22],
  ["tahina", 21],
  ["pesto", 21],
  ["cipolla", 13],
  ["concentrato", 10],
  ["teriyaki", 9],
  ["brodo", 1],
  ["soia", 1],
];
const PROTEIN: [string, number][] = [
  ["latte proteico", 57.2],
  ["macinato di suino", 26.6],
  ["tonno", 18.8],
  ["patate", 11.4],
  ["gnocchi", 10.0],
  ["fiocchi d'avena", 8.1],
  ["savoiardi", 4.2],
  ["altri", 19.4],
];
const ROLES = [
  { value: "breakfast", label: "colazione" },
  { value: "lunch", label: "pranzo" },
  { value: "snack", label: "spuntino" },
  { value: "dinner", label: "cena" },
];
const ROLE_WORD: Record<string, string> = Object.fromEntries(
  ROLES.map((r) => [r.value, r.label]),
);
const parts = (xs: [string, number][]) =>
  xs.map(([label, v]) => ({ key: label, label, v }));
const kept =
  <T,>(set: (v: T) => void) =>
  async (v: T) => (set(v), null);

type Sample = {
  name: string;
  label: string;
  shown: string;
  data: TileData;
  color?: string;
  ticks?: TileTick[];
};

function useSamples(): Sample[] {
  const [role, setRole] = useState("lunch");
  const [quality, setQuality] = useState(4);
  const [servings, setServings] = useState(2);
  const [fasted, setFasted] = useState(true);
  const [note, setNote] = useState("abbasso il peso per cercare di farlo meglio");
  return [
    {
      name: "bar · arrivare",
      label: "acqua",
      shown: "500 ml",
      color: "var(--macro-fat)",
      data: { kind: "bar", v: 500, max: NEED, target: NEED },
      ticks: [
        { v: 0, label: "0" },
        { v: NEED, label: "bisogno 2,9 l" },
      ],
    },
    {
      name: "fan · previsione",
      label: "consumo",
      shown: "≈ 2.360 kcal",
      color: "var(--kcal)",
      data: { kind: "fan", done: 1070, plan: 1290, spread: 120, max: 2600 },
      ticks: [
        { v: 0, label: "0" },
        { v: 1070, label: "finora 1.070" },
        { v: 2600, label: "± 120" },
      ],
    },
    {
      name: "line · andamento",
      label: "peso",
      shown: "76,6 kg",
      color: "var(--macro-protein)",
      data: { kind: "line", ys: WEIGHTS, goal: 72.3 },
    },
    {
      name: "cells · sì o no",
      label: "acqua, 7 giorni",
      shown: "0 su 7",
      color: "var(--macro-fat)",
      data: {
        kind: "cells",
        cells: WATER7.map(([d, ml]) => ({ d, share: ml / NEED })),
        more: WATER28.map((ml) => ({ d: "", share: ml / NEED })),
      },
    },
    {
      name: "rail · ritmo",
      label: "notte",
      shown: "00:00 → 06:25",
      color: "var(--moment-dinner)",
      data: { kind: "rail", spans: NIGHTS, axis: 960 },
      ticks: [
        { v: 0, label: "20" },
        { v: 240, label: "00" },
        { v: 480, label: "04" },
        { v: 720, label: "08" },
        { v: 960, label: "12" },
      ],
    },
    {
      name: "tank · scorta",
      label: "creatina",
      shown: "61 %",
      color: "var(--muscle-legs)",
      data: { kind: "tank", level: 0.61, history: STORES },
    },
    {
      name: "ghost · confronto",
      label: "mangiato · consumo",
      shown: "+581 kcal",
      color: "var(--kcal)",
      data: { kind: "ghost", v: 3121, ghost: 2540, max: 3300 },
      ticks: [
        { v: 0, label: "0" },
        { v: 2540, label: "2.540" },
        { v: 3300, label: "3.121" },
      ],
    },
    {
      name: "parts · composizione",
      label: "pranzo",
      shown: "526 kcal",
      color: "var(--moment-lunch)",
      data: { kind: "parts", parts: parts(LUNCH) },
    },
    {
      name: "rows · da dove",
      label: "proteine, 26 nov",
      shown: "155,7 g",
      color: "var(--macro-protein)",
      data: { kind: "rows", rows: parts(PROTEIN) },
    },
    {
      name: "band · dispersione",
      label: "a letto",
      shown: "00:30 ± 21 min",
      color: "var(--moment-dinner)",
      data: {
        kind: "band",
        points: [48, 47, 20, 50, 0, 46, 0],
        mean: 30,
        sd: 21,
        axis: [-60, 120],
      },
      ticks: [
        { v: -60, label: "23:00" },
        { v: 0, label: "00:00" },
        { v: 60, label: "01:00" },
        { v: 120, label: "02:00" },
      ],
    },
    {
      name: "skyline · giudizio",
      label: "voto",
      shown: "71",
      color: "var(--moment-breakfast)",
      data: {
        kind: "skyline",
        score: 71,
        parts: [
          { w: 0.39, s: 0.26 },
          { w: 0.26, s: 1 },
          { w: 0.11, s: 1 },
          { w: 0.09, s: 1 },
          { w: 0.09, s: 0.99 },
          { w: 0.06, s: 1 },
        ],
      },
    },
    {
      name: "choice · scelta",
      label: "ruolo",
      shown: ROLE_WORD[role]!,
      color: "var(--moment-" + role + ")",
      data: {
        kind: "choice",
        icon: { fam: "food", kind: "meal", sub: role },
        choose: { value: role, options: ROLES, save: kept(setRole) },
      },
    },
    {
      name: "scale · scala",
      label: "qualità",
      shown: quality + " su 5",
      color: "var(--moment-dinner)",
      data: { kind: "scale", at: quality, of: 5, save: kept(setQuality) },
    },
    {
      name: "number · quanti",
      label: "porzioni",
      shown: "× " + servings,
      data: { kind: "number", v: servings, prefix: "×", save: kept(setServings) },
    },
    {
      name: "flag · sì o no",
      label: "condizioni",
      shown: fasted ? "a digiuno" : "non a digiuno",
      color: "var(--herb)",
      data: { kind: "flag", on: fasted, save: kept(setFasted) },
    },
    {
      name: "note · nota",
      label: "nota",
      shown: note,
      data: { kind: "note", text: note, save: kept(setNote) },
    },
  ];
}

export function TileSample() {
  const samples = useSamples();
  return (
    <section className="k-section g3" id="tile" aria-label="Tile">
      <h2>Tile · 16 tipi, livelli 0 · 1 · 2</h2>
      <div className="k-hrow" role="group" aria-label="Livello 1, tutti">
        {samples.map((s) => (
          <Tile key={s.name} {...s} level={1} />
        ))}
      </div>
      {samples.map((s) => (
        <div key={s.name} className="k-stack g1" role="group" aria-label={s.name}>
          <span className="k-label">{s.name}</span>
          <div className="k-line g2">
            <Tile {...s} level={0} />
            <Tile {...s} level={1} />
          </div>
          <Tile {...s} level={2} />
        </div>
      ))}
    </section>
  );
}
