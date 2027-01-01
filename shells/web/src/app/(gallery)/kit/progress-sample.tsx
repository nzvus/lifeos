/**
 * The Progress tiles with levels (proposals of 24 Nov, §258–§259): every number derived from his
 * data of 29 Sep – 10 Nov (40 logged days, 30 weigh-ins, 14 nights; local copy of his export), the
 * creatine stores modelled. A sample shaped on him, not his live data.
 */
import {
  Trend,
  Progress,
  Cube,
  DayHero,
  MacroRings,
  PlanBox,
  type CubeData,
  type CubeSet,
  type TrendData,
} from "@lifeos/kit";

const SMOOTH = [
  75.86, 76.04, 75.97, 75.78, 75.71, 75.68, 75.59, 75.69, 76.02, 76.01, 75.86, 76.22,
  76.21, 76.35, 76.3, 76.35, 76.12, 76.09, 76.19, 76.05, 75.83, 75.78, 76.13, 76.35,
];
const STORES = [
  0.31, 0.34, 0.37, 0.36, 0.39, 0.42, 0.41, 0.44, 0.47, 0.46, 0.45, 0.48, 0.5, 0.49, 0.52,
  0.51, 0.5, 0.53, 0.55, 0.54, 0.53, 0.56, 0.58, 0.57, 0.59, 0.6, 0.59, 0.61,
];
const NIGHTS = [
  [6.53, 13.25],
  [6.2, 11.28],
  [4.83, 12.17],
  [5, 12.25],
  [6.5, 14],
  [7.22, 13.33],
  [5.4, 13.15],
  [5.18, 12.38],
  [6.67, 12.62],
  [5.5, 13.03],
  [6.62, 13.2],
  [10.07, 14.27],
  [5.08, 13.5],
  [5.57, 13.2],
].map(([bed, wake]) => ({ bed: bed!, wake: wake! }));
const WEEK = ["L", "M", "M", "G", "V", "S", "D"];
const D14 = ["25", "26", "27", "28", "29", "30", "3", "4", "5", "6", "7", "8", "9", "10"];
type S = "good" | "warn" | "bad" | "none";

export function ProgressSample() {
  return (
    <section className="k-section g2" id="andamento" aria-label="Andamento, le proposte">
      <h2>Andamento · la tile è lo strumento, a livelli</h2>
      <p className="k-help">Tocca una tile: lo stesso dato tagliato in un altro modo.</p>
      <DayHero
        d={{
          title: "Il giorno",
          score: { value: 86, word: "ottimo", tone: "var(--herb)" },
          eaten: "1.940",
          target: "2.105",
          done: [
            [474, 520],
            [780, 1290],
            [1020, 1460],
            [1160, 1940],
          ],
          planned: [
            [1160, 1940],
            [1290, 2300],
          ],
          targetKcal: 2105,
          now: 1200,
          macros: (
            <MacroRings
              data={{
                macros: [
                  { key: "protein", v: 140, t: 168 },
                  { key: "carbs", v: 220, t: 250 },
                  { key: "fat", v: 60, t: 70 },
                  { key: "fiber", v: 24, t: 30 },
                ],
              }}
            />
          ),
          facts: [
            { v: "6 h 48", w: "sonno stanotte", tone: "warn" },
            { v: "61 %", w: "scorte di creatina", tone: "good" },
          ],
        }}
      />
      <div className="k-atgrid">
        <Progress
          wide
          d={{
            fam: "fam-body",
            name: "Peso",
            value: "76,3",
            unit: "kg",
            say: "fermo da 6 settimane: al 20 dic sarai a 76,4, non a 72,3",
            tone: "warn",
            levels: [
              {
                name: "6 settimane",
                panels: [
                  {
                    p: "ground",
                    smooth: SMOOTH,
                    lo: 71.6,
                    hi: 77.2,
                    goal: 72.3,
                    says: {
                      unit: "kg",
                      name: "peso, media di 7 giorni,",
                      goal: { by: "goal" },
                      ahead: "Il 20 dic, a questo passo,",
                    },
                    fan: { steps: 10, to: 76.4, spread: 0.9 },
                  },
                ],
              },
              {
                name: "per settimana",
                panels: [
                  {
                    p: "ground",
                    smooth: SMOOTH,
                    lo: 71.6,
                    hi: 77.2,
                    goal: 72.3,
                    fan: { steps: 10, to: 76.4, spread: 0.9 },
                  },
                  {
                    p: "bars",
                    cap: "kg per settimana, dalla tendenza (servono −0,9)",
                    values: [0.25, -0.35, 0.61, -0.1, -0.42, 0.57],
                    labels: ["29/9", "6/10", "13", "20", "27", "3/11"],
                    diverge: true,
                    lo: -1,
                    hi: 1,
                    line: { v: -0.9, label: "−0,9 servono" },
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "+0,5", w: "kg in 6 settimane" },
                      { v: "±0,5", w: "kg di rumore al giorno" },
                      { v: "+100", w: "kcal al giorno sopra il consumo", tone: "warn" },
                    ],
                  },
                ],
              },
              {
                name: "per giorno della settimana",
                panels: [
                  {
                    p: "bars",
                    cap: "quanto pesi sopra la tendenza, per giorno (kg)",
                    values: [0.33, -0.21, -0.18, 0.17, 0, 0.36, -0.04],
                    labels: WEEK,
                    diverge: true,
                    lo: -0.5,
                    hi: 0.5,
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "lun · sab", w: "+0,3 kg: il giorno dopo i pasti grandi" },
                      { v: "mar", w: "il giorno più fedele per pesarti" },
                      {
                        v: "74,5",
                        w: "kg il 20 dic a −0,5/sett., il passo possibile",
                        tone: "good",
                      },
                    ],
                  },
                ],
              },
            ],
          }}
        />
        <Progress
          wide
          d={{
            fam: "fam-food",
            name: "Energia",
            value: "2.319",
            unit: "kcal al giorno",
            say: "consumi ≈ 2.220: mangi 100 kcal in più di quel che bruci",
            tone: "warn",
            levels: [
              {
                name: "14 giorni",
                panels: [
                  {
                    p: "bars",
                    cap: "mangiato per giorno",
                    values: [
                      1628, 2383, 1894, 4037, 2956, 1535, 2210, 2688, 2767, 3479, 2507,
                      1005, 3478, 2924,
                    ],
                    labels: D14,
                    hi: 4100,
                    line: { v: 2220, label: "consumo 2.220" },
                  },
                ],
              },
              {
                name: "per settimana",
                panels: [
                  {
                    p: "bars",
                    cap: "media per settimana",
                    values: [1982, 2435, 2212, 2068, 2561, 2443, 3201],
                    labels: ["29/9", "6/10", "13", "20", "27", "3/11", "10"],
                    hi: 3300,
                    line: { v: 2220, label: "consumo 2.220" },
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "2.220 ± 250", w: "kcal: consumo appreso dal peso" },
                      { v: "+0,4", w: "kg al mese a questo passo", tone: "warn" },
                      { v: "1.230", w: "kcal al giorno per 72,3 il 20 dic", tone: "bad" },
                    ],
                  },
                ],
              },
              {
                name: "per giorno della settimana",
                panels: [
                  {
                    p: "bars",
                    cap: "media per giorno della settimana",
                    values: [2386, 2403, 2971, 2428, 2339, 2194, 1323],
                    labels: WEEK,
                    hi: 3100,
                    line: { v: 2220, label: "consumo" },
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "mer", w: "+600 kcal: il giorno più pieno" },
                      { v: "dom", w: "1.323: forse pasti non registrati", tone: "warn" },
                    ],
                  },
                ],
              },
            ],
          }}
        />
        <Progress
          d={{
            fam: "fam-habit",
            name: "Creatina",
            value: "61",
            unit: "%",
            say: "piene tra 6 giorni se la prendi",
            tone: "good",
            levels: [
              {
                name: "scorte",
                panels: [{ p: "tank", level: 0.61, history: STORES, fullLabel: "piene" }],
              },
              {
                name: "prese",
                panels: [
                  {
                    p: "strip",
                    cap: "ultimi 14 giorni",
                    cells: [
                      "good",
                      "good",
                      "good",
                      "none",
                      "none",
                      "none",
                      "none",
                      "good",
                      "good",
                      "good",
                      "none",
                      "none",
                      "none",
                      "good",
                    ],
                    legend: "7 su 14 · al massimo 3 di fila",
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "−3 %", w: "al giorno senza" },
                      { v: "3 g", w: "per 6 giorni: piene", tone: "good" },
                    ],
                  },
                ],
              },
            ],
          }}
        />
        <Progress
          d={{
            fam: "fam-drink",
            name: "Acqua",
            value: "1,4",
            unit: "l di media",
            say: "1 giorno su 7 al bisogno di 2,9 l",
            tone: "warn",
            levels: [
              {
                name: "settimana",
                panels: [
                  {
                    p: "glasses",
                    days: [
                      { d: "M", share: 0.6 },
                      { d: "M", share: 0.6 },
                      { d: "G", share: 0.6 },
                      { d: "V", share: 0.34 },
                      { d: "S", share: 0.34 },
                      { d: "D", share: 0 },
                      // today: what is due by now a line, the week's mean dotted (§290)
                      { d: "L", share: 0.42, today: true, plan: 0.75 },
                    ],
                    usual: 0.5,
                    says: {
                      name: "acqua sul bisogno del giorno",
                      plan: "attesa a quest’ora",
                      usual: "la media dei giorni prima",
                    },
                  },
                ],
              },
              {
                name: "giorni",
                panels: [
                  {
                    p: "strip",
                    cap: "ultimi 14 giorni",
                    cells: [
                      "warn",
                      "bad",
                      "warn",
                      "warn",
                      "bad",
                      "none",
                      "none",
                      "none",
                      "warn",
                      "warn",
                      "warn",
                      "bad",
                      "bad",
                      "good",
                    ],
                    legend: "3 giorni senza nulla segnato",
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "+0,9 l", w: "nei giorni di palestra" },
                      { v: "1,5 l", w: "mancano di solito", tone: "warn" },
                    ],
                  },
                ],
              },
            ],
          }}
        />
        <Progress
          wide
          d={{
            fam: "fam-food",
            name: "Proteine",
            value: "1,78",
            unit: "g/kg di media",
            say: "28 giorni su 40 nell'ottimo (1,6–2,2)",
            tone: "good",
            levels: [
              {
                name: "28 giorni",
                panels: [
                  {
                    p: "strip",
                    cap: "ogni giorno, nell'ottimo · poco · troppo",
                    cells: [
                      "good",
                      "good",
                      "good",
                      "warn",
                      "good",
                      "warn",
                      "warn",
                      "bad",
                      "warn",
                      "good",
                      "good",
                      "good",
                      "good",
                      "good",
                      "warn",
                      "good",
                      "good",
                      "warn",
                      "warn",
                      "warn",
                      "good",
                      "good",
                      "good",
                      "good",
                      "good",
                      "bad",
                      "warn",
                      "warn",
                    ] as S[],
                    legend: "i due rossi: 4 ott e 8 nov, un solo pasto segnato",
                  },
                ],
              },
              {
                name: "14 giorni",
                panels: [
                  {
                    p: "bars",
                    cap: "g/kg per giorno, la fascia è l'ottimo",
                    values: [
                      1.39, 2.04, 1.66, 2.53, 2.46, 1.39, 1.83, 1.72, 1.88, 2.01, 1.95,
                      0.82, 2.37, 2.43,
                    ],
                    labels: D14,
                    band: [1.6, 2.2],
                    hi: 2.7,
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "135", w: "g al giorno di media" },
                      { v: "2,55", w: "g/kg il massimo, 1 ott" },
                    ],
                  },
                ],
              },
            ],
          }}
        />
        <Progress
          wide
          d={{
            fam: "fam-sleep",
            name: "Sonno",
            value: "6 h 48",
            unit: "di media",
            say: "a letto verso le 00:10 ± 1 h 20 · una notte alle 04:04",
            tone: "warn",
            levels: [
              {
                name: "14 notti",
                panels: [
                  {
                    p: "threads",
                    nights: NIGHTS,
                    usual: { bed: 6.17, wake: 12.97, spread: 0.6 },
                    axis: ["18", "21", "00", "03", "06", "09", "12"],
                    says: { name: "Notte", usual: "la media di 14 notti" },
                  },
                ],
              },
              {
                name: "ore",
                panels: [
                  {
                    p: "bars",
                    cap: "ore per notte, la fascia è 7–9",
                    values: [
                      6.72, 5.08, 7.34, 7.25, 7.5, 6.11, 7.75, 7.2, 5.95, 7.53, 6.58, 4.2,
                      8.42, 7.63,
                    ],
                    band: [7, 9],
                    hi: 9.5,
                  },
                  {
                    p: "facts",
                    facts: [
                      { v: "8 su 14", w: "notti sopra le 7 h" },
                      { v: "06:58", w: "sveglia di solito, ±40 min", tone: "good" },
                      {
                        v: "±1 h 20",
                        w: "l'ora del letto: è lei che varia",
                        tone: "warn",
                      },
                    ],
                  },
                ],
              },
            ],
          }}
        />
      </div>
      <h3 className="k-label">Una dose: la tile è lo strumento (§273)</h3>
      {/* shut: the dose's tile filled to the stores; open: the fill grown below, nothing twice */}
      <PlanBox
        entry={{
          fam: "habit",
          of: { fam: "drink", kind: "supplement" },
          title: "Creatina",
          value: "3,4\u00a0g",
          gauge: { share: 0.61, label: "scorte ≈ 61 % · in aumento", trend: "up" },
        }}
        density="row"
        instruments={[
          {
            key: "scorte",
            andamento: {
              fam: "fam-habit",
              name: "Scorte",
              value: "61",
              unit: "%",
              say: "in aumento",
              levels: [
                {
                  name: "14 giorni",
                  panels: [
                    {
                      p: "tank",
                      level: 0.61,
                      history: STORES.slice(-14),
                      fullLabel: "piene",
                    },
                  ],
                },
              ],
            },
          },
        ]}
      />
      <h3 className="k-label">Un'attività: il suo cubo (PAT-106, §286)</h3>
      {/* the family sets its hue, as an entry's box does */}
      <div className="fam-train">
        <Cube d={CUBE} />
      </div>
      <h3 className="k-label">
        Un esercizio: le serie e il suo tempo (PAT-106, VIS-115)
      </h3>
      <div className="fam-train k-stack g2">
        <Cube
          d={{ ...CUBE, parts: CUBE.parts.slice(0, 1), trend: TREND }}
          start={CUBE.parts[0]!.key}
        />
      </div>
      <h3 className="k-label">Un valore nel tempo: la sua testa (Q-250)</h3>
      <div className="fam-body">
        <Trend d={WEIGHT} />
      </div>
    </section>
  );
}

/** An exercise's time chart (VIS-115): eight sessions in 90 days, a score missing once. */
const TREND: TrendData = {
  days: [
    "2026-09-05",
    "2026-09-19",
    "2026-10-03",
    "2026-10-17",
    "2026-10-31",
    "2026-11-14",
    "2026-11-25",
    "2026-11-28",
  ],
  lines: [
    // two days with no forza, hollow; a tap says each day (W-218, Q-580 (a))
    {
      key: "forza",
      name: "Forza",
      values: [60, 62, null, 64, 66, 65, null, 70],
      says: [
        { text: "60\u00a0kg" },
        { text: "62\u00a0kg", was: "60" },
        { text: "14 × 45\u00a0kg" },
        { text: "64\u00a0kg" },
        { text: "66\u00a0kg", was: "64" },
        { text: "65\u00a0kg", was: "66" },
        { text: "12 × 50\u00a0kg" },
        { text: "70\u00a0kg" },
      ],
    },
    { key: "volume", name: "Volume", values: [3, 3, 6, 3, 6, 6, 3, 6], dashed: true },
    { key: "voto", name: "Voto", values: [70, 80, null, 65, 90, 85, 75, 100] },
  ],
  windows: [7, 30, 90],
  words: { window: "ultimi {n} giorni", chart: "Forza, volume e voto nel tempo" },
  glyph: { fam: "train", pattern: "pull" },
};

/** One line with its value at the head (Q-250 (a)): the weight's 14 days and its goal's band. */
const WEIGHT: TrendData = {
  days: Array.from({ length: 14 }, (_, k) => "2026-11-" + String(17 + k)),
  lines: [
    {
      key: "peso",
      name: "peso",
      values: [
        72.0, 72.1, 72.1, 72.3, 72.4, 72.6, 72.6, 72.5, 72.4, 72.4, 72.5, 72.6, 72.5,
        72.5,
      ],
    },
  ],
  windows: [7, 14],
  words: { window: "ultimi {n} giorni", chart: "Peso nel tempo" },
  glyph: { fam: "body", kind: "weight" },
  head: { value: "72,5 → 76,8", unit: "kg", arrow: "up", tone: "good" },
};

/** The cube's sample: four exercises with plan, last time, RIR and rests (his §287). */
const ws = (
  kg: number,
  reps: number,
  pct: number,
  more: Partial<CubeSet> = {},
): CubeSet => ({
  work: kg * reps,
  label: reps + " × " + String(kg).replace(".", ",") + " kg",
  load: String(kg).replace(".", ","),
  pct,
  reps,
  ...more,
});
export const CUBE: CubeData = {
  parts: [
    {
      key: "panca",
      name: "Panca piana",
      groups: ["petto", "tricipiti"],
      hue: "chest",
      sets: [
        ws(20, 10, 0.3, { warmup: true }),
        ws(62.5, 8, 1.04, { record: true, rir: 1, restS: 150 }),
        ws(60, 8, 0.98, { rir: 1, restS: 140 }),
        ws(60, 7, 0.95, { rir: 0, restS: 160 }),
      ],
      plan: [
        { work: 0, label: "", warmup: true },
        ws(62.5, 8, 1.04),
        ws(62.5, 7, 1.0),
        ws(60, 8, 0.98),
      ],
      last: [
        ws(20, 10, 0.3, { warmup: true }),
        ws(60, 8, 0.98),
        ws(60, 8, 0.98),
        ws(57.5, 8, 0.94),
      ],
      over: [74, 75, 77, 76, 79, 81],
      best: { value: "81 kg", record: true, delta: 2.1 },
    },
    {
      key: "rematore",
      name: "Rematore",
      groups: ["schiena"],
      hue: "back",
      sets: [ws(50, 10, 0.92, { rir: 2 }), ws(50, 9, 0.88, { rir: 1, restS: 120 })],
      plan: [ws(50, 10, 0.92), ws(50, 10, 0.92), ws(50, 9, 0.88)],
      last: [ws(50, 10, 0.92), ws(50, 9, 0.88), ws(47.5, 10, 0.88)],
      over: [64, 65, 66, 66],
      best: { value: "66 kg", record: false, delta: 0 },
    },
    {
      key: "lento",
      name: "Lento avanti",
      groups: ["spalle"],
      hue: "shoulders",
      sets: [
        ws(30, 10, 0.8, { rir: 3 }),
        ws(30, 9, 0.77, { rir: 2, restS: 100 }),
        ws(27.5, 10, 0.75, { rir: 2, restS: 110 }),
      ],
      plan: [ws(32.5, 8, 0.85), ws(32.5, 8, 0.85), ws(30, 9, 0.77)],
      last: [ws(30, 10, 0.8), ws(30, 10, 0.8), ws(30, 9, 0.77)],
      over: [38, 39, 40, 39],
      best: { value: "39 kg", record: false, delta: -0.8 },
    },
    {
      key: "curl",
      name: "Curl",
      groups: ["bicipiti"],
      hue: "arms",
      sets: [ws(12, 12, 0.9, { rir: 1 }), ws(12, 11, 0.87, { rir: 0, restS: 75 })],
      plan: [ws(12, 12, 0.9), ws(12, 12, 0.9)],
      last: [ws(12, 12, 0.9), ws(10, 12, 0.8)],
      over: [15, 16, 16, 17],
      best: { value: "17 kg", record: false, delta: 0.4 },
    },
  ],
  groups: [
    { name: "petto", sets: 8, band: [10, 20], hue: "chest" },
    { name: "spalle", sets: 11, band: [10, 20], hue: "shoulders" },
    { name: "schiena", sets: 14, band: [10, 20], hue: "back" },
    { name: "bicipiti", sets: 22, band: [10, 20], hue: "arms" },
  ],
  // each session's work split by exercise (the columns stack by muscle, §289)
  sessions: [3900, 4200, 4050, 4400, 4600, 4380, 4800, 5000].map((work, i, a) => ({
    work,
    parts: {
      panca: Math.round(work * 0.42),
      rematore: Math.round(work * 0.27),
      lento: Math.round(work * 0.19),
      curl:
        work -
        Math.round(work * 0.42) -
        Math.round(work * 0.27) -
        Math.round(work * 0.19),
    },
    ...(i === a.length - 1 ? { today: true } : {}),
  })),
  words: {
    sets: "Le serie",
    parts: "Per esercizio",
    time: "Nel tempo",
    done: "fatto",
    plan: "previsto",
    last: "l'ultima volta",
    record: "record",
    ton: "t",
    e1rm: "e1RM",
    count: "serie",
    timeCap: "volume",
    weekCap: "serie in 7 giorni, 10–20",
  },
};
