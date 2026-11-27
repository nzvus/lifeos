"use client";
/**
 * The one Tile (proposal §361–§367): its instrument the ground, the words over it; the condensed
 * tiles of his things first (his «condenserei», «diversi pattern su un'unica riga», «le parts su
 * molte barre»), then every instrument at levels 0 · 1 · 2. Every number is counted on his
 * 27 Nov export. The saves only keep the value here: the gallery writes nothing.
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
import { SESSION_SETS } from "./tile-session";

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

/** A hold on an amount keeps it here (R-311 in the gallery: nothing is written). */
function useAmounts(start: Record<string, number>) {
  const [g, setG] = useState(start);
  const edit = (k: string) => ({
    value: g[k]!,
    save: async (v: number) => (setG((o) => ({ ...o, [k]: v })), null),
  });
  return { g, edit };
}

// the pranzo of 27 Nov: grams, then kcal · protein · carbs · fat · fibre of each ingredient
const LUNCH: [string, GlyphOf, number, number, number, number, number, number][] = [
  ["patate", { group: "tubers" }, 271, 227.6, 5.7, 48.8, 1.4, 4.3],
  ["macinato", { group: "meat" }, 70, 163.1, 13.3, 0.8, 11.9, 0],
  ["latte", { group: "dairy" }, 70, 37.1, 5.6, 3.5, 0.1, 0],
  ["carote", { group: "veg" }, 60, 22.2, 0.5, 3.8, 0, 1.7],
  ["tahina", { group: "nuts" }, 3.6, 21.4, 0.6, 0.4, 1.9, 0.3],
  ["pesto", { group: "sauces" }, 3.6, 21.0, 0.2, 0.4, 2.0, 0.1],
  ["cipolla", { group: "veg" }, 3.6, 12.6, 0.3, 3.0, 0, 0.3],
  ["concentrato", { group: "veg" }, 12, 10.2, 0.6, 1.7, 0, 0.5],
  ["teriyaki", { group: "sauces" }, 3.6, 8.8, 0.2, 1.8, 0.1, 0.1],
  ["brodo", { group: "sauces" }, 36, 0.7, 0.1, 0.1, 0, 0],
  ["soia", { group: "sauces" }, 1, 0.5, 0.1, 0, 0, 0],
];
const col = (i: number) => LUNCH.map((r) => r[i] as number);
const sum = (xs: number[]) => xs.reduce((a, x) => a + x, 0);
const MACROS: [string, string, GlyphOf, string, number][] = [
  ["kcal", "kcal", { nutrient: "kcal" }, "var(--kcal)", 3],
  ["protein", "g", { nutrient: "protein" }, "var(--macro-protein)", 4],
  ["carbs", "g", { nutrient: "carbs" }, "var(--macro-carbs)", 5],
  ["fat", "g", { nutrient: "fat" }, "var(--macro-fat)", 6],
  ["fiber", "g", { nutrient: "fiber" }, "var(--macro-fiber)", 7],
];
// the protein of 26 Nov by food
const PROTEIN: TileMember[] = [
  ["latte proteico", 57.2, "dairy"],
  ["macinato di suino", 26.6, "meat"],
  ["tonno", 18.8, "fish"],
  ["patate", 11.4, "tubers"],
  ["gnocchi", 10.0, "tubers"],
  ["fiocchi d'avena", 8.1, "grains_whole"],
  ["savoiardi", 4.2, "sweets"],
].map(([k, v, g]) => ({
  key: k as string,
  label: k as string,
  v: v as number,
  shown: F.num(v as number, "g"),
  icon: { group: g as string },
}));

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

function useTiles(): { condensed: One[]; singles: One[] } {
  const [quality, setQuality] = useState(4);
  const { g, edit } = useAmounts(Object.fromEntries(LUNCH.map((r) => [r[0], r[2]])));
  // a member is a thing: its icon and name, its grams edited on a hold (his §367, R-311)
  const lunchMembers = (by: number): TileMember[] =>
    LUNCH.map((r) => ({
      key: r[0],
      label: r[0],
      icon: r[1],
      v: r[by] as number,
      shown: F.num(g[r[0]]!, "g"),
      edit: edit(r[0]),
    }));
  const bars: TileData = {
    kind: "bars",
    members: lunchMembers(2),
    bars: MACROS.map(([key, unit, icon, color, i]) => {
      const split = col(i);
      const total = sum(split);
      return {
        key,
        label: key,
        icon,
        color,
        max: total,
        split,
        shown: F.num(total, unit),
      };
    }),
  };
  const condensed: One[] = [
    {
      name: "sessione del 27 nov · le serie sul suo orologio",
      label: "sessione",
      shown: "47 min",
      icon: { icon: "barbell" },
      color: "var(--muscle-back)",
      data: SESSION_SETS,
      marks: { index: { shown: "7,8 t · 21 serie" } },
      ticks: [0, 600, 1200, 1800, 2400].map((s) => ({ v: s, label: s / 60 + "′" })),
    },
    {
      name: "bilancio · mangiato e consumo, una riga",
      label: "bilancio di oggi",
      shown: "−1.001 kcal",
      icon: { icon: "flame" },
      color: "var(--kcal)",
      data: {
        kind: "fan",
        done: 308,
        plan: 1051,
        spread: 0,
        max: 2600,
        target: 2151,
        vs: { sofar: 1070, end: 2360, spread: 120 },
      },
      marks: { estimate: true, index: { shown: "58 %" } },
      ticks: [
        { v: 0, label: "0" },
        { v: 1359, label: "1.359" },
        { v: 2360, label: "2.360" },
      ],
    },
    {
      name: "pranzo · i macro, ciascuno per ingrediente",
      label: "pranzo del 27 nov",
      shown: "525 kcal",
      icon: { fam: "food", sub: "lunch" },
      color: "var(--moment-lunch)",
      data: bars,
      marks: { index: { shown: "27 g P" } },
    },
    {
      name: "acqua · oggi, ieri il fantasma, la settimana al piede",
      label: "acqua",
      shown: "500 ml",
      icon: { icon: "droplet" },
      color: "var(--macro-fat)",
      data: [
        { kind: "bar", v: 500, max: NEED, target: NEED },
        { kind: "cells", cells: WEEK },
      ],
      marks: { ghost: 250, index: { shown: "17 %", tone: "bad" } },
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
        index: { shown: "media 6 h 53" },
      },
      ticks: HOURS,
    },
    {
      name: "peso · verso l'obiettivo, a digiuno",
      label: "peso",
      shown: "76,6 kg",
      icon: { icon: "weight" },
      color: "var(--macro-protein)",
      data: { kind: "line", ys: WEIGHTS, goal: 72.3 },
      marks: {
        flags: [{ key: "fasted", icon: { icon: "sunrise" }, label: "a digiuno" }],
        index: { shown: "−4,3 kg" },
      },
      ticks: [
        { v: 0, label: "3 nov" },
        { v: 11, label: "27 nov" },
      ],
    },
    {
      name: "creatina · le scorte, i giorni presi al piede",
      label: "creatina",
      shown: "61 %",
      icon: { group: "supplements" },
      color: "var(--muscle-legs)",
      data: [
        { kind: "tank", level: 0.61, history: STORES },
        { kind: "cells", cells: DAYS.map((d) => ({ d, share: 1 })) },
      ],
      marks: { index: { shown: "7/7" } },
    },
  ];
  const singles: One[] = [
    {
      name: "bar",
      label: "acqua",
      shown: "500 ml",
      icon: { icon: "droplet" },
      color: "var(--macro-fat)",
      data: { kind: "bar", v: 500, max: NEED, target: NEED },
      marks: { index: { shown: "17 %" } },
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
      marks: { estimate: true, index: { shown: "± 120" } },
      ticks: [
        { v: 0, label: "0" },
        { v: 1070, label: "ora 1.070" },
        { v: 2600, label: "2.600" },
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
      marks: { index: { shown: "1 in 28 giorni" } },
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
      shown: "525 kcal",
      icon: { fam: "food", sub: "lunch" },
      color: "var(--moment-lunch)",
      data: { kind: "parts", members: lunchMembers(3) },
    },
    {
      name: "rows",
      label: "proteine del 26 nov, da dove",
      shown: "155,7 g",
      icon: { nutrient: "protein" },
      color: "var(--macro-protein)",
      data: { kind: "rows", members: PROTEIN },
      marks: { index: { shown: "37 % latte" } },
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
      marks: { index: { shown: "00:09–00:51" } },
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
      marks: { index: { shown: "−29 densità", tone: "bad" } },
      data: {
        kind: "skyline",
        parts: [
          { w: 0.39, s: 0.26, label: "densità", lost: "−29" },
          { w: 0.26, s: 1, label: "limiti" },
          { w: 0.11, s: 1, label: "carbo" },
          { w: 0.09, s: 1, label: "grassi" },
          { w: 0.09, s: 0.99, label: "sazietà" },
          { w: 0.06, s: 1, label: "varietà" },
        ],
      },
    },
  ];
  return { condensed, singles };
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
  const { condensed, singles } = useTiles();
  return (
    <PartLightContext.Provider value={{ lit, set: setLit }}>
      <section className="k-section g3" id="tile" aria-label="Tile">
        <h2>Tile · lo strumento è il fondo</h2>
        <Part title="Livello 1, i condensati">
          <TileGrid label="Livello 1, condensati">
            {condensed.map((t) => (
              <Tile key={t.name} {...bare(t)} level={1} />
            ))}
          </TileGrid>
        </Part>
        <Part title="Livello 0, tutti">
          {[...condensed, ...singles].map((t) => (
            <Tile key={t.name} {...bare(t)} level={0} />
          ))}
        </Part>
        <Part title="I condensati, livelli 0 · 1 · 2">
          {condensed.map((t) => (
            <Levels key={t.name} t={t} />
          ))}
        </Part>
        <Part title="Ogni strumento, livelli 0 · 1 · 2">
          {singles.map((t) => (
            <Levels key={t.name} t={t} />
          ))}
        </Part>
      </section>
    </PartLightContext.Provider>
  );
}
