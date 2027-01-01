import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BalanceTile } from "./BalanceTile";
import { EnergyBars } from "./EnergyBars";
import {
  balanceScale,
  eatenNow,
  eatenParts,
  energyGeo,
  gapText,
  type EnergyData,
} from "./energy";

const day = (p: Partial<EnergyData> = {}): EnergyData => ({
  pasti: [
    { key: "a", name: "Colazione", kcal: 640, sub: "breakfast", mk: { protein: 640 } },
    { key: "b", name: "Pranzo", kcal: 1000, sub: "lunch", mk: { carbs: 1000 } },
  ],
  parts: [],
  spend: { end: 2904, sd: 200, sofar: null },
  target: 2400,
  tone: "var(--ink)",
  range: null,
  ...p,
});
const SAID = { low: 3900, high: 7400, kcal: 5650 };
const text = (x: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(x);

describe("whose the target is, by the flag on its line (W-271, W-284 (5))", () => {
  const flags = (d: EnergyData) =>
    [<EnergyBars key="a" d={d} />, <BalanceTile key="b" d={d} />].map(
      (x) => /class="(k-flag[^"]*)"/.exec(text(x))?.[1] ?? null,
    );
  it("full: the person's own; empty: worked out; not known or no target: no flag", () => {
    expect(flags(day({ whose: "own" }))).toEqual(["k-flag own left", "k-flag own"]);
    for (const whose of ["weight", "deficit", "use"] as const)
      expect(flags(day({ whose }))).toEqual(["k-flag left", "k-flag"]);
    expect(flags(day())).toEqual([null, null]);
    expect(flags(day({ whose: "own", target: null }))).toEqual([null, null]);
  });
});

describe("a day said roughly on the card and the band (BD-46)", () => {
  it("eaten is the range, the balance is from its middle, to the hundred, both «≈»", () => {
    const d = day({ said: SAID });
    const g = energyGeo(d);
    expect([g.eaten, g.gap, gapText(d, g)]).toEqual([5650, 2700, "≈\u00a0+2.700"]);
    const bars = text(<EnergyBars d={d} />);
    expect(bars).toContain("≈\u00a03.900–7.400");
    expect(bars).toContain("Mangiato circa 3.900–7.400 kcal");
    expect(bars).toContain("k-ebar-span");
    expect(text(<BalanceTile d={d} />)).toContain("Saldo ≈\u00a0+2.700 kcal sul consumo");
  });

  it("its log keeps its own length on the bar, by meal and by macro", () => {
    const d = day({ said: SAID });
    const g = energyGeo(d);
    for (const macro of [null, "all"])
      expect((eatenParts(d, g, macro).at(-1)!.to / 100) * g.top).toBeCloseTo(1640, 6);
  });

  it("a day not said so reads as it did", () => {
    const d = day();
    const g = energyGeo(d);
    expect([g.eaten, g.gap, gapText(d, g)]).toEqual([1640, -1260, "−1.260"]);
    expect(text(<EnergyBars d={d} />)).not.toMatch(/≈|k-ebar-span/);
  });
});

describe("the fill on the day's kcal (PAT-115, Q-696 (a))", () => {
  const dinner = { key: "c", name: "Cena", kcal: 700, sub: "dinner", planned: true };
  const late = { key: "d", name: "Spuntino", kcal: 200, m: 11 * 60, planned: true };
  const meals = [day().pasti[0]!, late, day().pasti[1]!, { ...dinner, m: 20 * 60 }];
  it("the balance's mark is at what is eaten, the planned hatched from it to the day's end", () => {
    const d = day({ pasti: meals });
    const s = balanceScale(d, energyGeo(d))!;
    // the window: 1.100 kcal under the use to 400 over it
    const at = (kcal: number) => ((kcal - (2904 - 1100)) / 1500) * 100;
    expect(s.me).toBe(0);
    expect(s.planned).toBeCloseTo(at(2540), 6);
    const more = day({ pasti: meals.map((p) => (p.planned ? p : { ...p, kcal: 1000 })) });
    const m = balanceScale(more, energyGeo(more))!;
    expect(m.me).toBeCloseTo(at(2000), 6);
    expect(m.me + m.planned!).toBeCloseTo(at(2900), 6);
    expect(text(<BalanceTile d={more} />)).toContain('class="planned"');
  });
  it("nothing planned, or a day said roughly: no hatch on the balance", () => {
    for (const d of [day(), day({ pasti: meals, said: SAID })]) {
      expect(balanceScale(d, energyGeo(d))!.planned).toBeNull();
      expect(text(<BalanceTile d={d} />)).not.toContain('class="planned"');
    }
  });
  it("now on the eaten bar is before the first planned to come, after one never ticked", () => {
    const d = day({ pasti: meals, now: 18 * 60 });
    const g = energyGeo(d);
    expect((eatenNow(d, g)! / 100) * g.top).toBeCloseTo(640 + 200 + 1000, 6);
    expect(text(<EnergyBars d={d} />)).toContain("k-ebar-sofar");
    // by macro the bar has no hours
    expect(text(<EnergyBars d={d} macro="all" />)).not.toContain("k-ebar-sofar");
    // none to come, a day over, one said roughly
    for (const x of [{ now: 21 * 60 }, {}, { now: 18 * 60, said: SAID }])
      expect(eatenNow(day({ pasti: meals, ...x }), g)).toBeNull();
  });
  it("the use fades for as long as its ± after its end", () => {
    const d = day();
    const fade = /k-ebar-fade" style="left:([\d.]+)%;width:([\d.]+)%/.exec(
      text(<EnergyBars d={d} />),
    )!;
    const { top } = energyGeo(d);
    expect((Number(fade[1]) / 100) * top).toBeCloseTo(2904, 3);
    expect((Number(fade[2]) / 100) * top).toBeCloseTo(200, 3);
  });
});
