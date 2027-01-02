// DT-67, W-233 (7), PRD-22: Oggi's day in the shape the band's app takes, no number of its own.
// Made-up values (the repo is public).
import { describe, expect, it } from "vitest";
import { energyGeo, type EnergyData } from "@lifeos/kit";
import { MOST_BYTES, wristOf } from "./day-wrist";

type Of = Parameters<typeof wristOf>[0];
const row = (more: object) => ({
  id: "x",
  type: "meal",
  fam: "food",
  status: "done",
  title: "",
  ...more,
});
const meal = (title: string, minute: number, more: object = {}) =>
  row({ title, minute, time: "h 1", value: "427", ...more });
const energy = (more: Partial<EnergyData> = {}): EnergyData => ({
  pasti: [
    { key: "a", name: "Porridge", kcal: 1640.4 },
    { key: "b", name: "Riso", kcal: 567, planned: true },
  ],
  target: null,
  tone: "",
  spend: { end: 1978, sd: 200, sofar: 900 },
  parts: [],
  range: [-580.4, -3.2],
  ...more,
});
const of = (more: object = {}) =>
  ({
    date: "2027-01-02",
    boundaryMin: 240,
    rows: [],
    untimed: [],
    planned: [],
    water: null,
    energy: null,
    nutrients: null,
    ...more,
  }) as unknown as Of;
const NOW = new Date("2027-01-02T17:12:00");

describe("Oggi's day for the band's app (DT-67)", () => {
  it("planned by its hour, then what has none; done the last first; skipped at the end", () => {
    const d = wristOf(
      of({
        rows: [
          meal("Colazione", 480, { sub: "breakfast", meta: "Porridge · buono" }),
          meal("Riso basmati", 780, { sub: "lunch" }),
          meal("Creatina", 790, { value: "5\u00a0g", status: "skipped" }),
          meal("Tisana", 1500, { status: "planned", value: "" }),
          meal("Cena", 1215, { sub: "dinner", status: "planned", meta: "Pollo" }),
          meal("Mela", 1000, {
            sub: "snack",
            status: "planned",
            inPart: true,
            time: "—",
          }),
        ],
        untimed: [row({ title: "Magnesio", value: "1 pillola", status: "planned" })],
        planned: [
          {
            id: "b",
            fam: "train",
            title: "Pull",
            session: true,
            minute: 1110,
            time: "18:30",
          },
          { id: "c", fam: "body", title: "Peso", minute: 1439, time: "—" },
        ],
      }),
      NOW,
    );
    expect(d).toMatchObject({ t: "day", v: 1, d: "2027-01-02", q: 240, at: 1032 });
    expect(d.p).toEqual([
      [1110, "train", "Pull", ""],
      [1215, "dinner", "Pollo", "427 kcal"],
      // 01:00, after 23:00 till the day turns
      [60, "food", "Tisana", ""],
      [-1, "snack", "Mela", "427 kcal"],
      [-1, "pill", "Magnesio", "1 pillola"],
      [-1, "body", "Peso", ""],
    ]);
    expect(d.x).toEqual([
      [780, "food", "Riso basmati", "427 kcal"],
      [480, "breakfast", "Porridge", "427 kcal"],
      [790, "pill", "Creatina", "5 g", 1],
    ]);
  });
  it("money, sleep, steps and habits never reach the wrist", () => {
    const rows = ["money", "sleep", "habit"].map((fam) => row({ fam, title: "Negozio" }));
    const steps = row({ fam: "train", type: "steps", title: "Passi", value: "7.000" });
    const d = wristOf(of({ rows: [...rows, steps] }), NOW);
    expect([d.p, d.x]).toEqual([[], []]);
    const gym = row({ fam: "train", type: "session", title: "Pull", value: "45 min" });
    expect(wristOf(of({ untimed: [gym] }), NOW).x).toEqual([
      [-1, "train", "Pull", "45 min"],
    ]);
  });
  it("the gap, the kcal and the zones are the phone's own", () => {
    const d = wristOf(of({ energy: energy() }), NOW);
    expect(d.g).toBe(energyGeo(energy()).gap);
    expect(d).toMatchObject({ g: 230, k: [2207, 1980, 567], z: [-580, -4, 0] });
    expect(d.r).toBeUndefined();
  });
  it("a gap is good, fair or bad as the phone colours it, for every gap and goal", () => {
    const TONE = { good: "good", mid: "fair", bad: "bad" };
    for (const range of [
      [-580.4, -3.2],
      [-579.6, -0.4],
      [-100, 100],
      [50.5, 300.5],
    ] as const)
      for (let gap = -900; gap <= 900; gap += 10) {
        const e = energy({
          range: [range[0], range[1]],
          pasti: [{ key: "a", name: "", kcal: 2000 }],
          spend: { end: 2000 - gap, sd: 0, sofar: null },
        });
        const { g, z } = wristOf(of({ energy: e }), NOW);
        // `day.js` `view`
        const c = g! > z![2] ? "bad" : g! < z![0] || g! > z![1] ? "mid" : "good";
        expect([gap, energyGeo(e).tone]).toEqual([gap, `var(--heat-${TONE[c]})`]);
      }
  });
  it("said roughly: to the ten and the hundred, and it says so", () => {
    const said = { low: 1500, high: 2100, kcal: 1803 };
    expect(wristOf(of({ energy: energy({ said }) }), NOW)).toMatchObject({
      r: 1,
      k: [1800, 1980, 0],
      g: -200,
    });
  });
  it("what is not known is left out, never 0", () => {
    const d = wristOf(of({ energy: energy({ spend: null, range: null }) }), NOW);
    expect(Object.keys(d)).toEqual(["t", "v", "d", "q", "at", "p", "x"]);
    const noNeed = wristOf(of({ water: { had: 0.8, need: null } }), NOW);
    expect(noNeed.w).toBeUndefined();
  });
  it("water in ml; the macros with the planned, their goal, «at least» and «not known»", () => {
    const zones = [
      { from: 0, level: "fair" },
      { from: 122.6, level: "good" },
      { from: 169, level: "fair" },
    ];
    const macros = [
      { key: "protein", v: 77, planned: 30.4, t: 140, zones },
      { key: "carbs", v: 214, planned: 0, t: null, unknown: true },
      { key: "fat", v: 39, planned: 0, t: null },
      { key: "fiber", v: 41, planned: 0, t: 30, zones, atLeast: true },
    ];
    const d = wristOf(
      of({ water: { had: 0.8, need: 1.6 }, nutrients: { macros, limits: [] } }),
      NOW,
    );
    expect(d.w).toEqual([800, 1600]);
    expect(d.m).toEqual([
      [107, 123, 169],
      [null, null, null],
      [39, null, null],
      [41, 123, 169, 1],
    ]);
  });
  it("one message stays under what a band is known to take; no half character", () => {
    const long = "😀".repeat(40);
    const rows = Array.from({ length: 40 }, (_, n) => [
      meal("a" + long, 500 + n),
      meal(long, 900 + n, { status: "planned" }),
    ]).flat();
    const d = wristOf(of({ rows, energy: energy() }), NOW);
    const text = JSON.stringify(d);
    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(MOST_BYTES);
    expect(d.p.length).toBeGreaterThan(5);
    expect(text).not.toMatch(/\\ud/);
  });
});
