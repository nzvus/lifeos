import { describe, expect, it } from "vitest";
import { progressSaid, trendSaid } from "./charts-says";
import type { ProgressData, ProgressPanel } from "./Progress";
import type { TrendData } from "./Trend";

const read = (x: { title: string; text: string } | null) =>
  x && (x.title + ": " + x.text).replace(/\u00a0/g, " ");
const chart = (lines: TrendData["lines"]): TrendData => ({
  days: ["2026-12-01", "2026-12-20", "2026-12-30"],
  lines,
  windows: [7, 30],
  words: { window: "", chart: "" },
  glyph: { fam: "body" },
});
const level = (...panels: ProgressPanel[]): ProgressData => ({
  fam: "fam-body",
  name: "x",
  value: "1",
  say: "",
  levels: [{ name: "a", panels }],
});
const WEIGHT = chart([
  {
    key: "peso",
    name: "peso",
    values: [75.5, 76, 76.24],
    band: [72.3, 72.3],
    sign: { unit: "kg", name: "peso, media di 7 giorni,", band: { by: "goal" } },
  },
  {
    key: "vita",
    name: "vita",
    values: [86, 84.5, null],
    dashed: true,
    sign: { unit: "cm" },
  },
]);

describe("a chart over time says its signs (PAT-115, W-154)", () => {
  it("each line's last point, the goal, the dashed line and its own day", () => {
    expect(read(trendSaid(WEIGHT, "2026-12-01", null))).toBe(
      "Peso, media di 7 giorni, 76,2 kg: Ultimo punto il 30 dic. Il tuo obiettivo 72,3 kg. Vita 84,5 cm, linea tratteggiata, ultimo punto il 20 dic.",
    );
  });
  it("a line with no point in the window is not drawn, so not said", () => {
    expect(read(trendSaid(WEIGHT, "2026-12-24", null))).not.toContain("Vita");
    expect(trendSaid(WEIGHT, "2027-01-01", null)).toBeNull();
  });
  it("the day picked: its words, the time before, the dashed line, a score not known", () => {
    const d = chart([
      {
        key: "forza",
        name: "Forza",
        values: [66, null, 68],
        says: [{ text: "66 kg" }, { text: "14 × 25 kg" }, { text: "68 kg", was: "66" }],
      },
      {
        key: "volume",
        name: "Volume",
        values: [3, 6, 12],
        dashed: true,
        says: [3, 6, 12].map((n) => ({ text: n + " serie" })),
      },
      {
        key: "voto",
        name: "Voto",
        values: [80, null, 90],
        says: [{ text: "80" }, null, { text: "90" }],
      },
    ]);
    expect(read(trendSaid(d, "2026-12-01", "2026-12-30"))).toBe(
      "Forza 68 kg: La volta prima 66. Volume 12 serie, linea tratteggiata. Voto 90.",
    );
    expect(read(trendSaid(d, "2026-12-01", "2026-12-20"))).toBe(
      "Forza 14 × 25 kg: Punto vuoto, quel giorno la linea non ha un valore. Volume 6 serie, linea tratteggiata. Voto non so.",
    );
  });
  it("a band has its two ends; its owner not given is not made up; a cost as its head rounds it", () => {
    const steps = { key: "a", name: "Passi", values: [1, 2, 8412] };
    expect(
      read(trendSaid(chart([{ ...steps, band: [7000, 10000] }]), "2026-12-01", null)),
    ).toBe("Passi 8.412: Ultimo punto il 30 dic. La fascia 7.000–10.000.");
    const cost = chart([
      {
        key: "c",
        name: "€",
        values: [7, 9, 8.4321],
        band: [7.952, 7.952],
        sign: {
          unit: "€",
          name: "spesa stimata",
          step: 0.1,
          band: { by: "level", name: "la media dei giorni con un prezzo" },
        },
      },
    ]);
    expect(read(trendSaid(cost, "2026-12-01", null))).toBe(
      "Spesa stimata 8,40 €: Ultimo punto il 30 dic. La media dei giorni con un prezzo 7,95 €.",
    );
  });
});

describe("a followed thing's ground says its signs (PAT-115, W-154)", () => {
  it("the weight: now, the goal, where it goes on, and no number for the fan's width", () => {
    const g: Extract<ProgressPanel, { p: "ground" }> = {
      p: "ground",
      smooth: [75.5, 76.2],
      lo: 71,
      hi: 77,
      goal: 72.3,
      fan: { steps: 2, to: 76.33, spread: 0.4 },
      says: {
        unit: "kg",
        name: "peso, media di 7 giorni,",
        goal: { by: "goal" },
        ahead: "Tra una settimana, a questo passo,",
      },
    };
    const said = read(progressSaid(level(g), 0))!;
    expect(said).toBe(
      "Peso, media di 7 giorni, 76,2 kg: Il tuo obiettivo 72,3 kg. Tra una settimana, a questo passo, atteso 76,3 kg, e il ventaglio dice solo che non è certo.",
    );
    expect(said).not.toContain("0,4");
    const plain: ProgressPanel = {
      p: "ground",
      smooth: g.smooth,
      lo: 71,
      hi: 77,
      says: g.says!,
    };
    expect(read(progressSaid(level(plain), 0))).toBe(
      "Peso, media di 7 giorni, 76,2 kg: ",
    );
  });
  it("caffeine at bed against the norm; a scale against its own mean", () => {
    const ground = (v: number, goal: number, says: object): ProgressPanel =>
      ({ p: "ground", smooth: [90, v], lo: 0, hi: 110, goal, says }) as ProgressPanel;
    const caffeine = ground(34.4, 50, {
      unit: "mg",
      name: "caffeina stimata quando vai a letto",
      goal: { by: "norm", name: "il limite per dormire bene" },
    });
    expect(read(progressSaid(level(caffeine), 0))).toBe(
      "Caffeina stimata quando vai a letto 34 mg: Il limite per dormire bene consigliato 50 mg.",
    );
    const mood = ground(4, 3.24, {
      unit: "",
      name: "Umore",
      goal: { by: "level", name: "la tua media di 28 giorni" },
    });
    expect(read(progressSaid(level(mood), 0))).toBe(
      "Umore 4: La tua media di 28 giorni 3,2.",
    );
  });
  it("the glasses: the marked day, not the last; what is due and the usual only where drawn", () => {
    const says = { name: "acqua", plan: "attesa a quest’ora", usual: "la media" };
    const days = [
      { d: "L", share: 1.2 },
      { d: "M", share: 0.57, today: true, plan: 0.684 },
      { d: "M", share: 0 },
    ];
    expect(read(progressSaid(level({ p: "glasses", days, usual: 0.88, says }), 0))).toBe(
      "Acqua 57 %: Attesa a quest’ora 68 %. La media 88 %.",
    );
    const first = [{ d: "L", share: 0.3, today: true }];
    expect(read(progressSaid(level({ p: "glasses", days: first, says }), 0))).toBe(
      "Acqua 30 %: ",
    );
  });
  it("the nights: the last one and the usual by the window's own hours, past midnight too", () => {
    const g = (usual: string | null): ProgressPanel => ({
      p: "threads",
      nights: [
        { bed: 2, wake: 10 },
        { bed: 3 + 43 / 60, wake: 11 + 44 / 60 },
      ],
      usual: { bed: 3.25, wake: 11 + 1 / 3, spread: 0.5 },
      axis: ["21", "00", "03"],
      says: { name: "Notte", usual },
    });
    expect(read(progressSaid(level(g("la media delle 7 notti prima")), 0))).toBe(
      "Notte 00:43–08:44: Di solito 00:15–08:20, la media delle 7 notti prima.",
    );
    expect(read(progressSaid(level(g(null)), 0))).toContain("Il tuo solito non si sa.");
  });
  it("a level with no sign, or with no words given for them, says nothing", () => {
    expect(progressSaid(level({ p: "facts", facts: [] }), 0)).toBeNull();
    expect(
      progressSaid(level({ p: "ground", smooth: [1, 2], lo: 0, hi: 2 }), 0),
    ).toBeNull();
    expect(progressSaid(level(), 3)).toBeNull();
  });
});
