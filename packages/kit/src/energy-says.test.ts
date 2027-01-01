import { describe, expect, it } from "vitest";
import type { DayHoursData } from "./DayHours";
import { byNow } from "./day-hours";
import { energyGeo, type EnergyData } from "./energy";
import { balanceSaid, eatenSaid, hoursSaid, levelSaid, spentSaid } from "./energy-says";
import { ten } from "./numbers";

const read = (x: { title: string; text: string } | null) =>
  x && (x.title + ": " + x.text).replace(/\u00a0/g, " ");
const meal = (key: string, kcal: number, m: number | null, planned = false) => ({
  key,
  name: key,
  kcal,
  m,
  ...(planned ? { planned } : {}),
});
const part = (key: string, kcal: number, planned = false) => ({
  key,
  title: key,
  kcal,
  fam: "body",
  glyph: { fam: "body" } as const,
  ...(planned ? { planned } : {}),
});
const day = (p: Partial<EnergyData> = {}): EnergyData => ({
  pasti: [meal("a", 900.4, 480), meal("b", 719.8, 780), meal("c", 780.6, 1230, true)],
  target: 2100,
  whose: "weight",
  tone: "",
  spend: { end: 1912, sd: 158, sofar: 1163 },
  parts: [part("base", 1700), part("session", 212, true)],
  range: [-500, -200],
  ...p,
});
const NOW = 1100;

describe("the day's energy says itself at a tap (PAT-115, W-284 (5), W-267)", () => {
  it("the eaten: done, planned, the use and its doubt, the goal's stretch, the target", () => {
    expect(read(eatenSaid(day(), NOW))).toBe(
      "In tutto 2.401 kcal: mangiato 1.620 e previsto 781. 490 sopra il consumo, 1.910 ±160. L’intervallo del tuo obiettivo 1.410–1.710. L’obiettivo del giorno 2.100, calcolato dal tuo obiettivo di peso. La giornata non è finita.",
    );
  });
  it("the balance: how far from the use and its scale's signs; what is eaten stays the bar's to say", () => {
    expect(read(balanceSaid(day(), NOW))).toBe(
      "490 kcal sopra il consumo: 1.910 ±160. L’intervallo del tuo obiettivo 1.410–1.710. L’obiettivo del giorno 2.100, calcolato dal tuo obiettivo di peso. Comprende 781 da mangiare.",
    );
    const over = day({ pasti: [meal("a", 1912, 480)], target: null, range: null });
    expect(read(balanceSaid(over, null))).toBe("Pari al consumo: 1.910 ±160.");
    const rough = day({ said: { low: 1800, high: 2600, kcal: 2200 } });
    expect(balanceSaid(rough, NOW)).toEqual(eatenSaid(rough, NOW));
  });
  it("the target says whose it is, and that it is not known where it is not (W-271)", () => {
    const of = (whose: EnergyData["whose"]) => {
      const d = day();
      if (whose) d.whose = whose;
      else delete d.whose;
      // the bar and the balance say it alike
      const [a, b] = [eatenSaid(d, NOW), balanceSaid(d, NOW)].map(
        (s) => /L’obiettivo del giorno [^.]*\.\d+[^.]*\./.exec(read(s)!)![0],
      );
      expect(a).toBe(b);
      return a!.replace("L’obiettivo del giorno ", "");
    };
    expect(of("own")).toBe("scelto da te 2.100.");
    expect(of("weight")).toBe("2.100, calcolato dal tuo obiettivo di peso.");
    expect(of("deficit")).toBe("2.100, calcolato dal deficit che hai scelto.");
    expect(of("use")).toBe("2.100, calcolato dal tuo consumo.");
    expect(of(undefined)).toBe("2.100, non si sa come è stato scelto.");
  });
  it("a plan whose hour is gone is said so, on a day over too; a day to come has none", () => {
    const gone = "da segnare 781";
    expect(read(eatenSaid(day(), 1300))).toContain("mangiato 1.620 e " + gone);
    const over = day({ spend: { end: 1912, sd: 158, sofar: null } });
    expect(read(eatenSaid(over, null))).toContain(gone);
    expect(read(eatenSaid(over, null))).not.toContain("finita");
    const plans = day().pasti.map((p) => ({ ...p, planned: true }));
    const ahead = read(eatenSaid(day({ pasti: plans, ahead: true }), null))!;
    expect(ahead).toMatch(/^Previsto 2\.401 kcal/);
    expect(ahead).not.toMatch(/angiato|passata/);
  });
  it("nothing logged, no use, no target, no goal: said as it is, nothing made up", () => {
    const none = day({ pasti: [], spend: null, target: null, range: null });
    expect(read(eatenSaid(none, NOW))).toBe("Mangiato 0 kcal: la giornata non è finita.");
    expect(spentSaid(none, NOW)).toBeNull();
  });
  it("a day said roughly: its range is the name, its log what was written", () => {
    const d = day({ said: { low: 1800, high: 2600, kcal: 2200 } });
    expect(read(eatenSaid(d, null))).toMatch(
      /^Detto a grandi linee 1\.800–2\.600 kcal: mangiato 1\.620 e .*\. 300 sopra il consumo/,
    );
    expect(read(hoursSaid(hours(d), d))).toBe(read(eatenSaid(d, NOW)));
  });
  it("the spent: by now, the session to do, the rest expected, its doubt", () => {
    expect(read(spentSaid(day(), NOW))).toBe(
      "In tutto 1.910 kcal: consumato 1.160, previsto 210 e atteso 540. 160 in più o in meno. La giornata non è finita.",
    );
    const over = day({
      parts: [part("base", 1912)],
      spend: { end: 1912, sd: 158, sofar: null },
    });
    expect(read(spentSaid(over, null))).toBe(
      "Consumato 1.910 kcal: 160 in più o in meno.",
    );
    expect(read(spentSaid({ ...over, ahead: true }, null))).toMatch(
      /^Atteso 1\.910 kcal/,
    );
  });
  it("the hours: the balance by now leaves out a plan whose hour is gone", () => {
    const d = day();
    expect(read(hoursSaid(hours(d), d))).toBe(
      "Mangiato 1.620 kcal: 460 sopra il consumo fin qui, stimato 1.160. Il consumo a fine giornata 1.910 ±160. Poi previsto 781. La giornata non è finita.",
    );
    expect(byNow(hours(d), 1300).eaten).toBeCloseTo(1620.2, 6);
  });
  it("a level says itself against its line; with no words of its own, nothing", () => {
    const level = {
      pts: [
        [0, 0],
        [1440, 144],
      ] as [number, number][],
      mark: 50,
      fam: "",
    };
    const says = { unit: "mg", now: "adesso", end: "a fine giornata", mark: "il limite" };
    expect(read(levelSaid({ ...level, says }, { now: 720, to: 1440 }))).toBe(
      "Adesso 72 mg: il limite consigliato 50.",
    );
    expect(read(levelSaid({ ...level, says }, { now: null, to: 1440 }))).toContain(
      "A fine giornata 144 mg",
    );
    expect(levelSaid(level, { now: 720, to: 1440 })).toBeNull();
  });
  it("on random days the parts add up to what the bar writes, and the gap is the drawing's", () => {
    let seed = 11;
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const numbers = (s: string) =>
      [...s.matchAll(/\d[\d.]*/g)].map((m) => Number(m[0].replace(/\./g, "")));
    for (let i = 0; i < 2000; i++) {
      const meals = Array.from({ length: 1 + next(6) }, (_, k) =>
        meal("p" + k, 1 + next(9000) / 10, next(1440), !next(2)),
      );
      const now = next(3) ? next(1440) : null;
      const end = 1500 + next(20000) / 10;
      const sofar = now === null ? null : (end * now) / 1440;
      const d = day({ pasti: meals, parts: [], spend: { end, sd: 150, sofar } });
      const g = energyGeo(d);
      for (const [said, total] of [
        [eatenSaid(d, now), Math.round(g.logged)],
        [spentSaid(d, now)!, ten(end)],
      ] as const) {
        const [whole] = numbers(said.title);
        expect(said.title).toMatch(/\d\skcal$/);
        expect(whole).toBe(total);
        if (!said.title.startsWith("In tutto")) continue;
        const each = numbers(said.text.split(/\.\s/)[0]!);
        expect(each.reduce((a, b) => a + b, 0)).toBe(total);
      }
      const gap = Math.abs(g.gap).toLocaleString("de-DE");
      expect(eatenSaid(d, now).text).toContain(
        g.gap === 0 ? ", pari." : gap + (g.gap > 0 ? " sopra" : " sotto"),
      );
    }
  });
});

function hours(e: EnergyData): DayHoursData {
  return {
    from: 0,
    to: 1440,
    now: NOW,
    meals: e.pasti.map((p) => ({
      m: p.m!,
      kcal: p.kcal,
      c: "",
      ...(p.planned ? { planned: true } : {}),
    })),
    pieces: [
      {
        key: "base",
        fam: "body",
        glyph: { fam: "body" },
        pts: [
          [0, 0],
          [NOW, 1163],
          [1440, 1912],
        ],
      },
    ],
    lanes: [],
  };
}
