import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DayHero, DayHeroLead } from "./DayHero";
import { PartsBand } from "./PartsBand";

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
  it("has levels (VIS-70, §267 (b)): the sky is the tap, three dots, a level's content only once reached", () => {
    const h = renderToStaticMarkup(
      <DayHero
        d={{ ...d, levels: [<p key="a">macro e criteri</p>, <p key="b">tutto</p>] }}
      />,
    );
    expect(h).toContain('class="k-dh-tap"');
    expect(h.match(/<i class="(on)?"><\/i>/g)).toHaveLength(3);
    expect(h).toContain("tocca per macro e criteri");
    // the server draws level 0: nothing of the levels yet
    expect(h).not.toContain("macro e criteri</p>");
    // without levels: no button, no dots
    expect(renderToStaticMarkup(<DayHero d={d} />)).not.toContain("k-dh-tap");
  });
  it("lives on in the band at the top (§267 (c)): its sky, its voto and kcal before the bars", () => {
    expect(renderToStaticMarkup(<DayHeroLead d={d} />)).toMatch(
      /86.*1\.300.*2\.100 kcal/,
    );
    const band = renderToStaticMarkup(
      <PartsBand
        data={{ foods: [], macros: [{ key: "protein" as const, v: 80, t: 160 }] }}
        anchor="x"
        label="Il giorno"
        lead={<DayHeroLead d={d} />}
        sky={{ ["--sky-a" as string]: "red" }}
      />,
    );
    expect(band).toContain("k-band sky");
    expect(band).toContain("k-band-lead");
  });
  it("wears the forecast in its sky (VIS-75, §267 (f)): rain falls, the sun dims; a tile opens the weather", () => {
    const h = renderToStaticMarkup(
      <DayHero
        d={{
          ...d,
          now: 13 * 60,
          weather: { sky: "rain", temp: "10°", word: "Pioggia", panel: <p>meteo</p> },
        }}
      />,
    );
    expect(h).toContain('class="k-dh-wx rain"');
    expect(h).toContain('class="rain"');
    expect(h).toContain("sun dim");
    expect(h).toMatch(/class="f wx"[^>]*>.*10°.*Pioggia/);
    // the weather's levels open in place, only on a tap
    expect(h).not.toContain("<p>meteo</p>");
    // a clear sky draws nothing over the card
    const clear = renderToStaticMarkup(
      <DayHero
        d={{ ...d, now: 13 * 60, weather: { sky: "sun", temp: "18°", word: "Sereno" } }}
      />,
    );
    expect(clear).not.toContain("k-dh-wx");
  });
});
