import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Trend, type TrendData } from "./Trend";

const d: TrendData = {
  days: ["2026-09-10", "2026-10-20", "2026-11-25", "2026-11-30"],
  lines: [
    { key: "forza", name: "Forza", values: [60, 64, 68, 70] },
    { key: "volume", name: "Volume", values: [3, 6, 7, 7], dashed: true },
    { key: "voto", name: "Voto", values: [80, null, 90, 100] },
  ],
  windows: [7, 30, 90],
  words: { window: "ultimi {n} giorni", chart: "Forza, volume e voto" },
};

describe("Trend — an esercizio's time chart (VIS-115)", () => {
  it("7 · 30 · 90 at its left, the widest on; its key one row of the lines' names", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(h).toMatch(/aria-pressed="true" aria-label="ultimi 90 giorni"/);
    for (const n of ["Forza", "Volume", "Voto"]) expect(h).toContain(n);
  });
  it("every line on one time axis; a time with no value breaks the line, never bridged", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h.match(/class="ln/g)).toHaveLength(3);
    const voto = h.split('<g class="l2"')[1]!.split("</g>")[0]!;
    expect(voto.match(/M/g)).toHaveLength(2);
    expect(h).toContain('class="ln dashed"');
  });
  it("months named on the ground of a long window", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h).toContain(">ott<");
    expect(h).toContain(">nov<");
  });
});
