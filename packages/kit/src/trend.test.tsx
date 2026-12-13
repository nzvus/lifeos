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
  glyph: { fam: "train" },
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
    const score = h.split('<g class="l2"')[1]!.split("</g>")[0]!;
    expect(score.match(/M/g)).toHaveLength(2);
    expect(h).toContain('class="ln dashed"');
  });
  it("months named on the ground of a long window", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h).toContain(">ott<");
    expect(h).toContain(">nov<");
  });
});

// Q-250 (a), his 2 Dec: one row of round-17 tiles over the chart, the icon first in a small tile
describe("Trend — its head (Q-250 (a))", () => {
  const head = (h: string) =>
    h.split('class="k-chead"')[1]?.split("k-trendwins")[0] ?? "";
  it("the icon, then a tile per line when there are two or more; the windows under it", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    const row = head(h);
    expect(row).toContain("k-chead-icon");
    expect(row.match(/class="k-chead-line/g)).toHaveLength(3);
    expect(row.indexOf("k-chead-icon")).toBeLessThan(row.indexOf("k-chead-line"));
    expect(h).not.toContain("k-trendkey");
  });
  it("one line and its value: icon · value · unit · arrow in its colour, no line tile", () => {
    const one: TrendData = {
      ...d,
      lines: [d.lines[0]!],
      head: { value: "72,5", unit: "kg", arrow: "up", tone: "good" },
    };
    const row = head(renderToStaticMarkup(<Trend d={one} />));
    expect(row).toMatch(
      /class="k-chead-val good"><b>72,5<\/b><span>kg<\/span><i aria-label="in salita">↗<\/i>/,
    );
    expect(row).not.toContain("k-chead-line");
  });
  it("one line, no value (its head says it): the row still, the icon and that line's tile", () => {
    const row = head(renderToStaticMarkup(<Trend d={{ ...d, lines: [d.lines[0]!] }} />));
    expect(row).toMatch(
      /k-chead-icon.*<span class="k-chead-line l0"><i aria-hidden="true"><\/i>Forza/,
    );
  });
});

// Q-183 (a): the steps's 7.000–10.000 behind their line, inside its scale
describe("Trend — a line's target band (Q-183 (a))", () => {
  const steps: TrendData = {
    ...d,
    lines: [
      {
        key: "passi",
        name: "Passi",
        values: [12000, 15000, 11000, 13000],
        band: [7000, 10000],
      },
    ],
  };
  it("draws the band behind the line, in its colour", () => {
    const h = renderToStaticMarkup(<Trend d={steps} />);
    expect(h).toMatch(/<rect class="band l0"/);
    expect(h.indexOf("band l0")).toBeLessThan(h.indexOf('class="ln'));
  });
  it("the band stays on the chart when every value is above it: the scale reaches it", () => {
    const h = renderToStaticMarkup(<Trend d={steps} />);
    const [, y, , height] =
      h.match(
        /<rect class="band l0" x="0" width="[\d.]+" y="([\d.]+)" (height)="([\d.]+)"/,
      ) ?? [];
    expect(Number(y)).toBeGreaterThan(0);
    expect(Number(height)).toBeGreaterThan(1);
  });
  it("no band asked, none drawn", () => {
    expect(renderToStaticMarkup(<Trend d={d} />)).not.toContain("band");
  });
});
