import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { flagAt, gapValue, Trend, type TrendData } from "./Trend";

const d: TrendData = {
  days: ["2026-09-10", "2026-10-20", "2026-11-25", "2026-11-30"],
  lines: [
    { key: "forza", name: "Forza", values: [60, 64, 68, 70] },
    { key: "volume", name: "Volume", values: [3, 6, 7, 7], thin: true },
    { key: "voto", name: "Voto", values: [80, null, 90, 100] },
  ],
  windows: [7, 30, 90],
  words: { window: "ultimi {n} giorni", chart: "Forza, volume e voto" },
  glyph: { fam: "train" },
};

describe("Trend — an esercizio's time chart (VIS-115)", () => {
  it("7 · 30 · 90 under it, the widest on; its key one row of the lines' names", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(h).toMatch(/aria-pressed="true" aria-label="ultimi 90 giorni"/);
    for (const n of ["Forza", "Volume", "Voto"]) expect(h).toContain(n);
    expect(h.indexOf("k-trendpick")).toBeLessThan(h.indexOf("k-trendwins"));
  });
  it("a goal's line has its flag, full when typed; a norm, a mean and a plain band none (W-271)", () => {
    const of = (by?: "goal" | "worked" | "norm" | "mean") => {
      const sign = { unit: "kg", ...(by ? { band: { by } } : {}) };
      const line = { ...d.lines[0]!, band: [62, 62] as [number, number], sign };
      const h = renderToStaticMarkup(<Trend d={{ ...d, lines: [line] }} />);
      return /class="(k-flag[^"]*)"/.exec(h)?.[1] ?? null;
    };
    expect([of("goal"), of("worked")]).toEqual(["k-flag own", "k-flag"]);
    expect([of("norm"), of("mean"), of()]).toEqual([null, null, null]);
  });
  it("the flag stays in the chart's box and off the last point, at any height", () => {
    for (let y = 6; y <= 42; y++)
      for (let last = 6; last <= 42; last++) {
        const f = flagAt(y, last, 238);
        expect(f.top).toBeGreaterThanOrEqual(0);
        // the dates are written from 46 px down, the chart's padding 4 above
        expect(f.top + 11).toBeLessThanOrEqual(53 - 4);
        expect(f.left).toBeGreaterThanOrEqual(6);
        expect(f.left + 11).toBeLessThanOrEqual(244);
        const onPoint = f.left > 6 && last + 4 > f.top - 3.5 && last + 4 < f.top + 14.5;
        expect(onPoint).toBe(false);
      }
  });
  it("every line on one time axis; a time with no value breaks the line, never bridged", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h.match(/class="ln/g)).toHaveLength(3);
    const score = h.split('<g class="l2"')[1]!.split("</g>")[0]!;
    expect(score.match(/M/g)).toHaveLength(2);
    expect(h).toContain('class="ln thin"');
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
  it("the icon, then a tile per line when there are two or more", () => {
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
  it("one line, no value (its head says it): no row, its icon is the box's own (fleet P-120)", () => {
    const h = renderToStaticMarkup(<Trend d={{ ...d, lines: [d.lines[0]!] }} />);
    expect(h).toContain('class="k-trend one"');
    expect(h).not.toContain("k-chead");
  });
  it("a day's count stands on zero, its foot, filled under; a weight never", () => {
    const line = { key: "passi", name: "Passi", values: [4000, 8000, 6000, 4000] };
    const at = (zero?: true) =>
      renderToStaticMarkup(
        <Trend d={{ ...d, lines: [{ ...line, ...(zero ? { zero } : {}) }] }} />,
      );
    // half of the highest, half of the way from the top (6) to the foot (42)
    expect(at(true).match(/ r="3.5"/g)).toHaveLength(1);
    expect(at(true)).toMatch(/cy="24.00" r="3.5"/);
    expect(at(true)).toContain('class="under"');
    expect(at()).toMatch(/cy="42.00" r="3.5"/);
    expect(at()).not.toContain('class="under"');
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

// W-218, Q-580 (a): a day with words and no value is a hollow mark in the line's gap
describe("Trend — a day with no value that says itself (W-218, Q-580 (a))", () => {
  const says = [{ text: "60 kg" }, { text: "14 × 25 kg" }, { text: "68 kg" }, null];
  const gap: TrendData = {
    ...d,
    lines: [
      { key: "forza", name: "Forza", values: [60, null, 68, null], says },
      ...d.lines.slice(1),
    ],
  };
  it("stands between the values around it by time, at an end by the nearest, never a value", () => {
    const days = ["2026-11-01", "2026-11-04", "2026-11-05", "2026-11-09"];
    expect(gapValue(days, [60, null, 68, null], 1)).toBe(66);
    expect(gapValue(days, [60, null, 68, null], 3)).toBe(68);
    expect(gapValue(days, [null, null, 68, 70], 0)).toBe(68);
    expect(gapValue(days, [null, null, null, null], 1)).toBeNull();
  });
  it("one hollow mark a day with words, the line still broken there, the whole chart a tap", () => {
    const h = renderToStaticMarkup(<Trend d={gap} />);
    expect(h.match(/<circle class="none"/g)).toHaveLength(1);
    const strength = h.split('<g class="l0"')[1]!.split("</g>")[0]!;
    expect(strength.match(/ d="([^"]*)"/)![1]!.match(/M/g)).toHaveLength(2);
    expect(h).toContain("k-trendpick");
  });
  it("a line with no value at all: its marks on the floor", () => {
    const h = renderToStaticMarkup(
      <Trend
        d={{ ...gap, lines: [{ ...gap.lines[0]!, values: [null, null, null, null] }] }}
      />,
    );
    expect(h.match(/<circle class="none" cx="[\d.]+" cy="42.00"/g)).toHaveLength(3);
    expect(h).not.toContain("NaN");
  });
  it("no words for its days: a voto not known stays a gap; the tap says the signs (PAT-115)", () => {
    const h = renderToStaticMarkup(<Trend d={d} />);
    expect(h).not.toContain('class="none"');
    expect(h).toMatch(/k-trendpick" aria-expanded="false"/);
  });
});
