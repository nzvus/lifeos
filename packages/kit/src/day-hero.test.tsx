import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DayHero } from "./DayHero";

describe("DayHero: the day's card as its instrument (VIS-61, MOD-56 frame day; §264)", () => {
  const d = {
    title: "Il giorno",
    score: { value: 86, word: "ottimo", tone: "var(--herb)" },
    eaten: "1.300",
    target: "2.100",
    done: [
      [480, 500],
      [481, 800],
    ] as [number, number][],
    planned: [] as [number, number][],
    targetKcal: 2100,
    now: 1200,
  };
  it("the evening's sky and the moon after 21, the sun by day; the target's pace drawn", () => {
    const night = renderToStaticMarkup(<DayHero d={{ ...d, now: 22 * 60 }} />);
    expect(night).toContain('class="moon"');
    expect(renderToStaticMarkup(<DayHero d={d} />)).toContain('class="sun"');
    expect(night).toContain('class="pace"');
  });
  it("its ground never steps back, even for two meals a minute apart", () => {
    const h = renderToStaticMarkup(<DayHero d={d} />);
    const xs = [
      ...(h.match(/class="eaten" d="([^"]+)"/)?.[1] ?? "").matchAll(/[ML]([\d.]+),/g),
    ].map((m) => Number(m[1]));
    expect(xs.length).toBeGreaterThan(2);
    expect(xs.every((x, i) => i === 0 || x >= xs[i - 1]!)).toBe(true);
  });
});
