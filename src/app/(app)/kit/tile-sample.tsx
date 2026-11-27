"use client";
/**
 * The one Tile on the grammar of §364 (proposal §361–§365): the ten instruments at levels
 * 0 · 1 · 2, the six marks on real tiles, and the condensed tiles of his things (his «condenserei
 * anche più tipi»), each on his 27 Nov export (numbers counted there). The saves only keep the
 * value here: the gallery writes nothing.
 */
import { useState, type ReactNode } from "react";
import {
  F,
  PartLightContext,
  Tile,
  TileGrid,
  type GlyphOf,
  type TileData,
  type TileMarks,
  type TileMember,
  type TileTick,
} from "@lifeos/kit";
import { STORES } from "./andamento-sample";

const NEED = 2900;
// ml a day, 31 Oct → 27 Nov; the last 7 are 21–27 Nov (S D L M M G V)
const WATER28 = [
  0, 0, 0, 1750, 1750, 1750, 1000, 1000, 0, 3000, 2000, 2500, 1750, 1500, 1250, 750, 2000,
  500, 1250, 2000, 1000, 500, 1500, 2000, 1250, 1000, 250, 500,
];
const DAYS = ["S", "D", "L", "M", "M", "G", "V"];
const share = (ml: number) => ml / NEED;
const WEEK = WATER28.slice(-7).map((ml, i) => ({ d: DAYS[i]!, share: share(ml) }));
const MONTH = WATER28.map((ml, i) => ({ d: i < 7 ? DAYS[i]! : "", share: share(ml) }));
const WEIGHTS = [75.6, 75.2, 75.6, 77.2, 77.0, 78.0, 77.0, 76.1, 77.0, 76.8, 77.3, 76.6];
// minutes from 20:00: the nights of 27, 26, 25, 23, 22, 20, 19 Nov
const NIGHTS = [
  { from: 240, to: 625 },
  { from: 286, to: 747 },
  { from: 240, to: 600 },
  { from: 290, to: 630 },
  { from: 260, to: 740 },
  { from: 287, to: 670 },
  { from: 288, to: 770 },
];
const HOURS: TileTick[] = [
  { v: 0, label: "20" },
  { v: 240, label: "00" },
  { v: 480, label: "04" },
  { v: 720, label: "08" },
  { v: 960, label: "12" },
];
const m = (
  key: string,
  v: number,
  shown: string,
  icon?: GlyphOf,
  color?: string,
): TileMember => ({
  key,
  label: key,
  v,
  shown,
  ...(icon ? { icon } : {}),
  ...(color ? { color } : {}),
});
// the pranzo of 27 Nov by kcal, each ingredient its food group's icon
const LUNCH = [
  m("patate", 228, "228", { group: "tubers" }),
  m("macinato", 163, "163", { group: "meat" }),
  m("latte", 37, "37", { group: "dairy" }),
  m("carote", 22, "22", { group: "veg" }),
  m("tahina", 21, "21", { group: "nuts" }),
  m("pesto", 21, "21", { group: "sauces" }),
  m("cipolla", 13, "13", { group: "veg" }),
  m("concentrato", 10, "10", { group: "veg" }),
  m("teriyaki", 9, "9", { group: "sauces" }),
  m("brodo", 1, "1", { group: "sauces" }),
  m("soia", 1, "1", { group: "sauces" }),
];
// the protein of 26 Nov by food
const PROTEIN = [
  m("latte proteico", 57.2, "57,2 g", { group: "dairy" }),
  m("macinato di suino", 26.6, "26,6 g", { group: "meat" }),
  m("tonno", 18.8, "18,8 g", { group: "fish" }),
  m("patate", 11.4, "11,4 g", { group: "tubers" }),
  m("gnocchi", 10.0, "10 g", { group: "tubers" }),
  m("fiocchi d'avena", 8.1, "8,1 g", { group: "grains_whole" }),
  m("savoiardi", 4.2, "4,2 g", { group: "sweets" }),
  m("altri", 19.4, "19,4 g"),
];
// the cena of 26 Nov, × 2: its macros (lines × servings)
const DINNER = [
  m("proteine", 64.0, "64 g", { nutrient: "protein" }, "var(--macro-protein)"),
  m("carboidrati", 133.0, "133 g", { nutrient: "carbs" }, "var(--macro-carbs)"),
  m("grassi", 12.0, "12 g", { nutrient: "fat" }, "var(--macro-fat)"),
  m("fibre", 4.6, "4,6 g", { nutrient: "fiber" }, "var(--macro-fiber)"),
];

type One = {
  name: string;
  label: string;
  shown: string;
  icon?: GlyphOf;
  color?: string;
  data: TileData | readonly [TileData, TileData];
  /** Level 2's own frame, when it reads a longer one (a month for a week). */
  data2?: TileData | readonly [TileData, TileData];
  ticks?: TileTick[];
  marks?: TileMarks;
  verdict?: "good" | "fair" | "bad" | "danger";
};

const SINGLES: One[] = [
  {
    name: "bar",
    label: "acqua",
    shown: "500 ml",
    icon: { icon: "droplet" },
    color: "var(--macro-fat)",
    data: { kind: "bar", v: 500, max: NEED, target: NEED },
    ticks: [
      { v: 0, label: "0" },
      { v: NEED, label: "2,9 l" },
    ],
  },
  {
    name: "fan",
    label: "consumo",
    shown: "2.360 kcal",
    icon: { icon: "flame" },
    color: "var(--kcal)",
    data: { kind: "fan", done: 1070, plan: 1290, spread: 120, max: 2600 },
    marks: { estimate: true },
    ticks: [
      { v: 0, label: "0" },
      { v: 1070, label: "ora 1.070" },
      { v: 2600, label: "± 120" },
    ],
  },
  {
    name: "line",
    label: "peso",
    shown: "76,6 kg",
    icon: { icon: "weight" },
    color: "var(--macro-protein)",
    data: { kind: "line", ys: WEIGHTS, goal: 72.3 },
    ticks: [
      { v: 0, label: "3 nov" },
      { v: 11, label: "27 nov" },
    ],
  },
  {
    name: "cells",
    label: "acqua, 7 giorni al bisogno",
    shown: "0/7",
    icon: { icon: "droplet" },
    color: "var(--macro-fat)",
    data: { kind: "cells", cells: WEEK },
    data2: { kind: "cells", cells: MONTH },
  },
  {
    name: "rail",
    label: "notte",
    shown: "00:00–06:25",
    icon: { icon: "moon" },
    color: "var(--moment-dinner)",
    data: { kind: "rail", spans: NIGHTS, axis: 960 },
    ticks: HOURS,
  },
  {
    name: "tank",
    label: "creatina, scorte",
    shown: "61 %",
    icon: { group: "supplements" },
    color: "var(--muscle-legs)",
    data: { kind: "tank", level: 0.61, history: STORES },
  },
  {
    name: "parts",
    label: "pranzo, kcal per ingrediente",
    shown: "526 kcal",
    icon: { fam: "food", sub: "lunch" },
    color: "var(--moment-lunch)",
    data: { kind: "parts", members: LUNCH },
  },
  {
    name: "rows",
    label: "proteine del 26 nov, da dove",
    shown: "155,7 g",
    icon: { nutrient: "protein" },
    color: "var(--macro-protein)",
    data: { kind: "rows", members: PROTEIN },
  },
  {
    name: "band",
    label: "a letto, 7 notti",
    shown: "00:30 ± 21′",
    icon: { icon: "bed" },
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
    name: "skyline",
    label: "voto, Porridge proteico del 9 nov",
    shown: "71",
    color: F.judge(71).tone,
    verdict: "good",
    data: {
      kind: "skyline",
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
];

function useCondensed(): One[] {
  const [quality, setQuality] = useState(4);
  return [
    {
      name: "acqua · oggi e la settimana, ieri il fantasma",
      label: "acqua",
      shown: "500 ml",
      icon: { icon: "droplet" },
      color: "var(--macro-fat)",
      data: [
        { kind: "bar", v: 500, max: NEED, target: NEED },
        { kind: "cells", cells: WEEK },
      ],
      marks: { ghost: 250 },
      ticks: [
        { v: 0, label: "0" },
        { v: 250, label: "ieri" },
        { v: NEED, label: "2,9 l" },
      ],
    },
    {
      name: "sonno · la notte sul solito, la qualità",
      label: "sonno",
      shown: "6 h 25",
      icon: { icon: "moon" },
      color: "var(--moment-dinner)",
      data: { kind: "rail", spans: NIGHTS, axis: 960, usual: { from: 270, sd: 21 } },
      marks: {
        scale: { at: quality, of: 5, save: async (n) => (setQuality(n), null) },
      },
      ticks: HOURS,
    },
    {
      name: "peso · l'andamento verso l'obiettivo, a digiuno",
      label: "peso",
      shown: "76,6 kg",
      icon: { icon: "weight" },
      color: "var(--macro-protein)",
      data: { kind: "line", ys: WEIGHTS, goal: 72.3 },
      marks: {
        flags: [{ key: "fasted", icon: { icon: "sunrise" }, label: "a digiuno" }],
      },
      ticks: [
        { v: 0, label: "3 nov" },
        { v: 11, label: "27 nov" },
      ],
    },
    {
      name: "cena × 2 · sul giorno, i suoi macro",
      label: "cena del 26 nov",
      shown: "904 kcal",
      icon: { fam: "food", sub: "dinner" },
      color: "var(--moment-dinner)",
      data: [
        { kind: "bar", v: 904, max: 2151, target: 2151 },
        { kind: "parts", members: DINNER },
      ],
      marks: { times: "×2" },
      ticks: [
        { v: 0, label: "0" },
        { v: 2151, label: "giorno 2.151" },
      ],
    },
    {
      name: "creatina · le scorte, i giorni presi",
      label: "creatina",
      shown: "61 %",
      icon: { group: "supplements" },
      color: "var(--muscle-legs)",
      data: [
        { kind: "tank", level: 0.61, history: STORES },
        { kind: "cells", cells: DAYS.map((d) => ({ d, share: 1 })) },
      ],
    },
    {
      name: "bilancio · consumo contro mangiato, un asse",
      label: "bilancio di oggi",
      shown: "−1.001 kcal",
      icon: { icon: "flame" },
      color: "var(--kcal)",
      data: [
        { kind: "fan", done: 1070, plan: 1290, spread: 120, max: 2600 },
        { kind: "fan", done: 308, plan: 1051, spread: 0, max: 2600, target: 2151 },
      ],
      marks: { estimate: true },
      ticks: [
        { v: 0, label: "0" },
        { v: 1359, label: "mangi 1.359" },
        { v: 2600, label: "consumi 2.360" },
      ],
    },
    {
      name: "una serie, con la sua nota",
      label: "Chest supp row, 28 set",
      shown: "10×28 kg",
      icon: { icon: "row" },
      color: "var(--muscle-back)",
      data: {
        kind: "cells",
        cells: [1, 2, 3].map((n) => ({ d: String(n), share: 1 })),
      },
      marks: { note: "abbasso il peso per cercare di farlo meglio" },
    },
  ];
}

function Levels({ t }: { t: One }) {
  const { name, data2, ...rest } = t;
  return (
    <div className="k-stack g1" role="group" aria-label={name}>
      <span className="k-label">{name}</span>
      <Tile {...rest} level={0} />
      <TileGrid label={name}>
        <Tile {...rest} level={1} />
        <Tile {...rest} {...(data2 ? { data: data2 } : {})} level={2} />
      </TileGrid>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="k-stack g2">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/** A tile without its gallery-only fields. */
const bare = ({ name: _n, data2: _d, ...t }: One) => t;

export function TileSample() {
  const [lit, setLit] = useState<string | null>(null);
  const condensed = useCondensed();
  return (
    <PartLightContext.Provider value={{ lit, set: setLit }}>
      <section className="k-section g3" id="tile" aria-label="Tile">
        <h2>Tile · 10 strumenti, 6 segni</h2>
        <Part title="Livello 0, tutti">
          {[...SINGLES, ...condensed].map((t) => (
            <Tile key={t.name} {...bare(t)} level={0} />
          ))}
        </Part>
        <Part title="Livello 1, tutti">
          <TileGrid label="Livello 1">
            {SINGLES.map((t) => (
              <Tile key={t.name} {...bare(t)} level={1} />
            ))}
          </TileGrid>
        </Part>
        <Part title="Condensati">
          {condensed.map((t) => (
            <Levels key={t.name} t={t} />
          ))}
        </Part>
        <Part title="Ogni strumento, livelli 0 · 1 · 2">
          {SINGLES.map((t) => (
            <Levels key={t.name} t={t} />
          ))}
        </Part>
      </section>
    </PartLightContext.Provider>
  );
}
