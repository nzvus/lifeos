import {
  DayCard,
  DayHours,
  EnergyBars,
  RingBar,
  SmallFacts,
  WeatherTile,
} from "@lifeos/kit";
import type { DayHoursData, EnergyData, SmallFactData } from "@lifeos/kit";
import { RINGS_SAMPLE } from "./samples";

/**
 * The day's card pieces (W-47 round 6; PRD-23, MOD-65, VIS-64, VIS-70, VIS-75): the two energy
 * bars, by meal and with a macro picked; a ring grown into its bar; the hours of a day still
 * going; sleep and creatine small; the weather tile with its sun. Fixed numbers, his day's shape.
 */
export const ENERGY: EnergyData = {
  pasti: [
    {
      key: "a",
      name: "Colazione",
      kcal: 520,
      sub: "breakfast",
      m: 470,
      mk: { protein: 110, carbs: 300, fat: 100, fiber: 10 },
    },
    {
      key: "b",
      name: "Pranzo",
      kcal: 760,
      sub: "lunch",
      m: 790,
      mk: { protein: 200, carbs: 370, fat: 170, fiber: 20 },
    },
    {
      key: "c",
      name: "Cena",
      kcal: 610,
      sub: "dinner",
      planned: true,
      m: 1230,
      mk: { protein: 160, carbs: 240, fat: 200, fiber: 10 },
    },
  ],
  target: 2100,
  whose: "weight",
  tone: "var(--heat-good)",
  spend: { end: 2630, sd: 110, sofar: 1520 },
  parts: [
    {
      key: "base",
      title: "Base (a riposo)",
      kcal: 1690,
      fam: "body",
      glyph: { fam: "body" },
    },
    {
      key: "giornata",
      title: "La giornata",
      kcal: 380,
      fam: "day",
      glyph: { fam: "day" },
    },
    { key: "passi", title: "Passi", kcal: 340, fam: "habit", glyph: { kind: "steps" } },
    {
      key: "allenamento",
      title: "Allenamento",
      kcal: 0,
      fam: "train",
      glyph: { fam: "train" },
    },
    {
      key: "digerire",
      title: "Digerire",
      kcal: 220,
      fam: "food",
      glyph: { fam: "food" },
    },
  ],
  range: [-800, -300],
};

const run = (total: number, from = 0, to = 1440): [number, number][] => [
  [0, 0],
  [from, 0],
  [to, total],
  [1440, total],
];
const HOURS: DayHoursData = {
  from: 0,
  to: 1440,
  now: 13 * 60,
  meals: ENERGY.pasti.map((p) => ({
    m: p.m!,
    kcal: p.kcal,
    c: `var(--moment-${p.sub})`,
    mk: p.mk!,
    ...(p.planned ? { planned: true } : {}),
  })),
  pieces: [
    { key: "base", fam: "body", glyph: { fam: "body" }, pts: run(1690) },
    { key: "giornata", fam: "day", glyph: { fam: "day" }, pts: run(380, 420, 1380) },
    { key: "passi", fam: "habit", glyph: { kind: "steps" }, pts: run(340, 1020, 1110) },
    { key: "digerire", fam: "food", glyph: { fam: "food" }, pts: run(220, 470, 1440) },
  ],
  lanes: [
    {
      key: "sonno",
      name: "Sonno",
      glyph: { fam: "sleep" },
      spans: [
        { from: 0, to: 420, fam: "sleep" },
        { from: 1400, to: 1440, fam: "sleep" },
      ],
    },
    {
      key: "moto",
      name: "Allenamento",
      glyph: { fam: "train" },
      spans: [{ from: 1020, to: 1110, fam: "habit" }],
    },
    {
      key: "caffe",
      name: "Caffeina",
      glyph: { fam: "drink", kind: "coffee" },
      level: {
        pts: [
          [0, 0],
          [480, 0],
          [500, 95],
          [840, 60],
          [860, 140],
          [1440, 30],
        ],
        mark: 50,
        fam: "drink",
      },
    },
    {
      key: "acqua",
      name: "Acqua",
      glyph: { fam: "drink", sub: "water" },
      // had from food, drunk; planned over them: the dinner's water, a glass
      water: {
        pts: [
          [0, 0, 0, 0, 0],
          [450, 0, 0, 0, 0],
          [450, 0, 0.4, 0, 0],
          [470, 0, 0.4, 0, 0],
          [470, 0.2, 0.4, 0, 0],
          [660, 0.2, 0.4, 0, 0],
          [660, 0.2, 0.9, 0, 0],
          [780, 0.2, 0.9, 0, 0],
          [790, 0.2, 0.9, 0, 0],
          [790, 0.2, 0.9, 0.35, 0],
          [1230, 0.2, 0.9, 0.35, 0],
          [1230, 0.2, 0.9, 0.6, 0.5],
          [1440, 0.2, 0.9, 0.6, 0.5],
        ],
        due: [
          [0, 0],
          [420, 0],
          [1400, 2.5],
          [1440, 2.5],
        ],
        sd: 1.1,
      },
    },
  ],
};

const TANK = {
  fam: "fam-habit",
  name: "Creatina",
  value: "61",
  unit: "%",
  say: "piene tra 6 giorni",
  levels: [
    {
      name: "scorte",
      panels: [
        {
          p: "tank" as const,
          level: 0.61,
          history: [0.4, 0.5, 0.61],
          fullLabel: "piene",
        },
      ],
    },
  ],
};
const FACTS: SmallFactData[] = [
  {
    key: "sonno",
    name: "Sonno",
    draw: {
      kind: "dial",
      bed: 1395,
      wake: 410,
      usualBed: [1350, 1420],
      usualWake: [390, 430],
      ok: true,
    },
    glyph: { fam: "sleep" },
    v: "7 h 35",
    w: "23:15–06:50",
    spark: {
      days: [
        "2026-11-25",
        "2026-11-26",
        "2026-11-27",
        "2026-11-28",
        "2026-11-29",
        "2026-11-30",
      ],
      lines: [
        {
          key: "ore",
          name: "ore",
          values: [6.8, 7.4, null, 6.2, 7.9, 7.6],
          band: [7, 9],
          sign: { unit: "h", name: "Sonno", band: { by: "norm" } },
        },
      ],
      windows: [14],
      words: { window: "", chart: "" },
      glyph: { fam: "sleep" },
      head: { value: "7,6", unit: "h", tone: "good" },
    },
    at: {
      fam: "fam-sleep",
      name: "Sonno",
      value: "7,6",
      unit: "h",
      say: "",
      levels: [
        {
          name: "notti",
          panels: [
            {
              p: "threads" as const,
              nights: [5.2, 5.5, 4.9, 6.1, 5.4, 5.0, 5.6, 5.25].map((b, i) => ({
                bed: b,
                wake: b + 7 + (i % 3) * 0.4,
              })),
              usual: { bed: 5.3, wake: 12.6, spread: 0.4 },
              span: 15,
              axis: ["18", "21", "00", "03", "06", "09"],
            },
          ],
        },
      ],
    },
  },
  {
    key: "crea",
    name: "Creatina",
    draw: { kind: "fill", level: 0.61 },
    v: "61 %",
    // shut as A (his §8): the arrow and the chip say the trend, no words
    w: "",
    at: TANK,
    trend: {
      days: Array.from({ length: 14 }, (_, k) => "2026-11-" + String(17 + k)),
      lines: [
        {
          key: "scorte",
          name: "scorte",
          values: [20, 24, 28, 31, 35, 38, 42, 45, 48, 51, 54, 56, 59, 61],
          band: [100, 100],
        },
      ],
      windows: [7, 14],
      words: { window: "ultimi {n} giorni", chart: "Scorte di creatina" },
      glyph: { fam: "drink", kind: "supplement" },
      head: { value: "61", unit: "%", arrow: "up", tone: "good" },
    },
  },
];

export function DayCardSample() {
  return (
    <section
      className="k-section g2"
      id="giorno-pezzi"
      aria-label="I pezzi della scheda del giorno"
    >
      <h2>I pezzi della scheda del giorno</h2>
      <EnergyBars d={ENERGY} />
      <h3>Un macro scelto</h3>
      <EnergyBars d={ENERGY} macro="carbs" />
      <RingBar data={RINGS_SAMPLE} k="protein" />
      <h3>Un giorno detto a grandi linee</h3>
      <EnergyBars d={{ ...ENERGY, said: { low: 3900, high: 7400, kcal: 5650 } }} />
      <h3>Il meteo con il suo sole</h3>
      <WeatherTile
        temp="7°"
        word="Quasi sereno"
        now={13 * 60}
        panel={<span>Le ore del meteo</span>}
      />
      <h3>Le ore di un giorno in corso</h3>
      <DayHours d={HOURS} e={ENERGY} />
      <h3>Sonno e creatina</h3>
      <SmallFacts facts={FACTS} />
      <h3>La scheda intera, senza livelli</h3>
      <DayCard
        d={{
          title: "Il giorno",
          now: 13 * 60,
          weather: { sky: "partly", temp: "7°", word: "Quasi sereno" },
          score: null,
          energy: ENERGY,
          hours: HOURS,
          // sugars past their limit, saturi under it: the red arcs (Q-243 (a))
          nutrients: {
            ...RINGS_SAMPLE,
            limits: [
              { key: "sugars", v: 48, planned: 12, t: 55 },
              { key: "sat", v: 14, t: 25 },
              // sale: a limit, first in the micros' row, its line a lid (Q-480 (a))
              { key: "salt", v: 2.4, planned: 1.5, t: 5, mean: 5.6 },
            ],
            // a planned hatched over the done, and caffeine as a limit (Q-480 (a))
            micros: {
              summary: "2 su 3 coperti · stime",
              groups: [
                {
                  name: "Minerali",
                  items: [
                    { name: "Ferro", v: 5, planned: 7, t: 11, unit: "mg", state: "good" },
                    { name: "Calcio", v: 900, t: 950, unit: "mg", state: "warn" },
                    { name: "Magnesio", v: 380, t: 350, unit: "mg", state: "good" },
                  ],
                },
                {
                  name: "Composti",
                  items: [
                    {
                      name: "Caffeina",
                      v: 100,
                      planned: 100,
                      t: 400,
                      unit: "mg",
                      limit: true,
                    },
                  ],
                },
              ],
            },
          },
          facts: [
            ...FACTS,
            {
              key: "cost",
              draw: { kind: "none" },
              glyph: { fam: "money" },
              v: "≈ 4,60 €",
              w: "",
            },
          ],
        }}
      />
    </section>
  );
}
