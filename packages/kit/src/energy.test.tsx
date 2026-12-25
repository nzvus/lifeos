import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BalanceTile } from "./BalanceTile";
import { EnergyBars } from "./EnergyBars";
import { eatenParts, energyGeo, gapText, type EnergyData } from "./energy";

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
  goal: "keep",
  ...p,
});
const SAID = { low: 3900, high: 7400, kcal: 5650 };
const text = (x: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(x);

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
