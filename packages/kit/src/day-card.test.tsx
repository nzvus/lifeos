import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  balanceScale,
  balanceTone,
  eatenParts,
  eatenStrip,
  energyGeo,
  spendStrip,
  spentParts,
  type EnergyData,
} from "./energy";
import { arrived, eatenLayers, rates, samples, stacked, valueAt } from "./day-hours";
import { EnergyBars } from "./EnergyBars";
import { DayHours, type DayHoursData } from "./DayHours";
import { waterSaid } from "./energy-says";
import { LaneRow, waterGap } from "./day-rows";
import { loadInside } from "./inside-late";
import { ACTS_IN, SmallFacts, type SmallFactData } from "./SmallFact";
import { Progress, type ProgressData } from "./Progress";
import { Weather, type WeatherData } from "./Weather";
import { WeatherTile } from "./WeatherTile";
import { RingBar } from "./RingBar";
import { DayCard, type DayCardData } from "./DayCard";
import type { NutrientsData } from "./nutrient-rows";

const E: EnergyData = {
  pasti: [
    {
      key: "a",
      name: "Colazione",
      kcal: 500,
      sub: "breakfast",
      m: 480,
      mk: { protein: 100, carbs: 300, fat: 90, fiber: 10 },
    },
    {
      key: "b",
      name: "Pranzo",
      kcal: 800,
      sub: "lunch",
      m: 780,
      mk: { protein: 200, carbs: 400, fat: 180, fiber: 20 },
    },
    {
      key: "c",
      name: "Cena",
      kcal: 600,
      sub: "dinner",
      planned: true,
      m: 1200,
      mk: { protein: 150, carbs: 250, fat: 190, fiber: 10 },
    },
  ],
  target: 2100,
  tone: "var(--heat-good)",
  spend: { end: 2600, sd: 110, sofar: 1500 },
  parts: [
    { key: "base", title: "Base", kcal: 1700, fam: "body", glyph: { fam: "body" } },
    {
      key: "giornata",
      title: "La giornata",
      kcal: 400,
      fam: "day",
      glyph: { fam: "day" },
    },
    { key: "passi", title: "Passi", kcal: 300, fam: "habit", glyph: { kind: "steps" } },
    {
      key: "allenamento",
      title: "Allenamento",
      kcal: 0,
      fam: "train",
      glyph: { fam: "train" },
    },
    {
      key: "digerire",
      title: "Digerire",
      kcal: 200,
      fam: "food",
      glyph: { fam: "food" },
    },
  ],
  range: [-800, -300],
};

describe("The energy element (PRD-23, MOD-63, MOD-65; W-47 round 6)", () => {
  it("totals = parts: each bar's parts end where its total does, on one scale", () => {
    const g = energyGeo(E);
    const inn = eatenParts(E, g);
    const out = spentParts(E, g);
    expect(inn.at(-1)!.to).toBeCloseTo((1900 / g.top) * 100, 6);
    expect(out.at(-1)!.to).toBeCloseTo((2600 / g.top) * 100, 6);
    // the longest bar stops short of the scale's end: its number sits on the grey
    expect(out.at(-1)!.to).toBeLessThan(75);
    // by macro the four parts still end at the eaten
    const byM = eatenParts(E, g, "carbs");
    expect(byM.map((q) => q.key)).toEqual(["protein", "carbs", "fat", "fiber"]);
    expect(byM.at(-1)!.to).toBeCloseTo((1900 / g.top) * 100, 6);
    expect(byM.filter((q) => !q.bg.includes("color-mix")).map((q) => q.key)).toEqual([
      "carbs",
    ]);
  });

  it("VIS-22: a planned pasto a step down; FD-21: the balance judged by the goal's range", () => {
    const g = energyGeo(E);
    expect(eatenParts(E, g)[2]!.bg).toContain("40%");
    expect(g.gap).toBe(-700);
    expect(g.tone).toBe("var(--heat-good)");
    expect(balanceTone(E, -900)).toBe("var(--heat-fair)");
    expect(balanceTone(E, 100)).toBe("var(--heat-bad)");
    expect(balanceTone({ range: null }, -500)).toBe("var(--ink)");
  });

  it("W-271 (2): one day under each goal: one number, each its judgement, tone and ruler agreeing", () => {
    // the day's gap, −700, and the same day eaten up to +150 and past it
    const say = (range: [number, number], add: number) => {
      const d = { ...E, range, pasti: [{ ...E.pasti[0]!, kcal: 1900 + add }] };
      const g = energyGeo(d);
      const lit = eatenStrip(d, g).filter((z) => z.on);
      expect(lit.map((z) => z.bg)).toEqual([g.tone]);
      expect(balanceScale(d, g)!.parts.reduce((a, z) => a + z.w, 0)).toBeCloseTo(100, 6);
      return [g.gap, /heat-(\w+)/.exec(g.tone)![1]];
    };
    const goals = {
      lose: [-830, -410],
      recomp: [-420, -200],
      keep: [-210, 210],
      gain: [80, 210],
    } satisfies Record<string, [number, number]>;
    const of = (add: number) =>
      Object.fromEntries(Object.entries(goals).map(([k, r]) => [k, say(r, add)]));
    expect(of(0)).toEqual({
      lose: [-700, "good"],
      recomp: [-700, "fair"],
      keep: [-700, "fair"],
      gain: [-700, "fair"],
    });
    expect(of(850)).toEqual({
      lose: [150, "bad"],
      recomp: [150, "bad"],
      keep: [150, "good"],
      gain: [150, "good"],
    });
    expect(of(1300)).toEqual({
      lose: [600, "bad"],
      recomp: [600, "bad"],
      keep: [600, "fair"],
      gain: [600, "fair"],
    });
  });

  it("VIS-52: the eaten's ruler is the goal's zones from the consumo, the one it ends in lit", () => {
    const g = energyGeo(E);
    const s = eatenStrip(E, g);
    expect(s.map((z) => z.bg)).toEqual([
      "var(--heat-fair)",
      "var(--heat-good)",
      "var(--heat-fair)",
      "var(--heat-bad)",
    ]);
    expect(s.findIndex((z) => z.on)).toBe(1);
    expect(spendStrip(E, g).filter((z) => z.on)).toHaveLength(1);
  });

  it("draws the balance after «mangiato», the ± after «consumato», icons only where they fit", () => {
    const h = renderToStaticMarkup(<EnergyBars d={E} />);
    expect(h).toContain("Mangiato 1.900 kcal, −700 sul consumo");
    expect(h).toContain("±110");
    expect(h).toContain("k-ebar-notch");
    expect(h).toContain("k-ebar-sofar");
    // the use still expected to the day's end, in its own edge; on a day over there is none
    expect(h).toContain("k-ebar-ahead");
    const over = { ...E, spend: { ...E.spend!, sofar: null } };
    expect(renderToStaticMarkup(<EnergyBars d={over} />)).not.toContain("k-ebar-ahead");
    // training has no kcal: no icon on a part of no width
    expect(h.match(/k-ebar-ic/g)!.length).toBe(4);
  });
});

const H: DayHoursData = {
  from: 0,
  to: 1440,
  now: 780,
  meals: [{ m: 480, kcal: 500, c: "var(--moment-breakfast)" }],
  pieces: [
    {
      key: "base",
      fam: "body",
      glyph: { fam: "body" },
      pts: [
        [0, 0],
        [1440, 1700],
      ],
    },
  ],
  lanes: [
    {
      key: "sonno",
      name: "Sonno",
      glyph: { fam: "sleep" },
      spans: [{ from: 0, to: 420, fam: "sleep" }],
    },
  ],
};

describe("The day's hours (VIS-64, VIS-103, MOD-65; W-47 round 6, fault 3 and 4)", () => {
  const M = samples(0, 1440);
  it("samples every 10 minutes, both ends in; a running total read between its points", () => {
    expect(M[0]).toBe(0);
    expect(M.at(-1)).toBe(1440);
    expect(
      valueAt(
        [
          [0, 0],
          [100, 50],
        ],
        50,
      ),
    ).toBe(25);
    expect(
      valueAt(
        [
          [0, 0],
          [100, 50],
        ],
        900,
      ),
    ).toBe(50);
  });

  it("totals = parts: the pieces' rates stack to the total's rate at every sample", () => {
    const a = M.map((m) => m * 1.2);
    const b = M.map((m) => (m > 600 ? (m - 600) * 0.5 : 0));
    const s = stacked([rates(a, M), rates(b, M)]);
    const tot = rates(
      M.map((_, i) => a[i]! + b[i]!),
      M,
    );
    s[1]!.hi.forEach((v, i) => expect(v).toBeCloseTo(tot[i]!, 6));
  });

  it("Q-240 (a): each pasto arrives over time after a lag, reaching its kcal; by macro adds up", () => {
    const meals = E.pasti.map((p) => ({ m: p.m!, kcal: p.kcal, c: "x", mk: p.mk! }));
    const per = eatenLayers(meals, M, null);
    const at = (m: number) => per[0]!.c2[M.indexOf(m)]!;
    expect(at(480)).toBe(0);
    expect(at(490)).toBe(0);
    expect(at(540)).toBeGreaterThan(0);
    expect(at(540)).toBeLessThan(500);
    expect(at(1430)).toBeCloseTo(500, 0);
    expect(arrived({ m: 0, kcal: 1000 }, 300)).toBeGreaterThan(
      arrived({ m: 0, kcal: 1000 }, 120),
    );
    const byM = stacked(eatenLayers(meals, M, "fat").map((l) => l.c2));
    const whole = stacked(per.map((l) => l.c2));
    byM.at(-1)!.hi.forEach((v, i) => expect(v).toBeCloseTo(whole.at(-1)!.hi[i]!, 6));
  });

  it("a day still going: the balance by now written at «now», a button between ritmo and saldo", () => {
    const h = renderToStaticMarkup(<DayHours d={H} e={E} />);
    expect(h).toContain("adesso");
    expect(h).toContain('aria-label="Ritmo: tocca per il saldo"');
    // its reading a tile in the one head, with its word (Q-250 (a))
    expect(h).toMatch(/class="k-chead"[^]*k-hours-mode[^>]*>[^]*ritmo<\/button>/);
    expect(
      renderToStaticMarkup(
        <svg>
          <LaneRow l={H.lanes[0]!} y={0} height={22} X={(m) => m} W={9} now={780} />
        </svg>,
      ),
    ).toContain("span fam-sleep");
    expect(
      renderToStaticMarkup(<DayHours d={{ ...H, now: null }} e={E} />),
    ).not.toContain("adesso");
  });
  it("a pasto still to eat is hatched, with the eating curves' «stima» (VIS-22; Q-240, Q-242 (a))", () => {
    const meals = [
      ...H.meals,
      { m: 1200, kcal: 600, c: "var(--moment-dinner)", planned: true },
    ];
    const h = renderToStaticMarkup(<DayHours d={{ ...H, meals }} e={E} />);
    expect(h.match(/url\(#k-hours-hatch\)/g)).toHaveLength(1);
    expect(h).toContain(">stima<");
  });
  it("a level is an area up to now and a dash after it (PAT-115)", () => {
    const pts: [number, number][] = [
      [600, 0],
      [620, 80],
      [1380, 20],
    ];
    const lanes = [
      {
        key: "caffè",
        name: "Caffeina",
        glyph: { fam: "habit" },
        level: { pts, mark: 50, fam: "habit" },
      },
    ];
    const at = (now: number | null) =>
      renderToStaticMarkup(
        <svg>
          <LaneRow l={lanes[0]!} y={0} height={22} X={(m) => m} W={1440} now={now} />
        </svg>,
      );
    expect(at(960)).toContain('class="level fam-habit"');
    expect(at(960)).toContain('class="ahead fam-habit"');
    expect(at(null)).not.toContain('class="ahead fam-habit"');
    expect(at(540)).not.toContain('class="level fam-habit"');
  });
});

describe("The water's row (W-269 (1), Q-698)", () => {
  const water = {
    pts: [
      [0, 0, 0, 0, 0],
      [480, 0, 0, 0, 0],
      [480, 0, 0.5, 0, 0],
      [720, 0, 0.5, 0, 0],
      [720, 0.4, 0.5, 0, 0],
      [1200, 0.4, 0.5, 0, 0],
      [1200, 0.4, 0.5, 0.3, 0.25],
      [1440, 0.4, 0.5, 0.3, 0.25],
    ] as [number, number, number, number, number][],
    due: [
      [0, 0],
      [420, 0],
      [780, 1],
      [1410, 2.5],
      [1440, 2.5],
    ] as [number, number][],
    sd: 1.1,
  };
  const lanes = [
    ...H.lanes,
    { key: "acqua", name: "Acqua", glyph: { fam: "drink", sub: "water" }, water },
  ];
  it("done in full, the plan hatched: food's green, drinks' blue; how far from due at now", () => {
    const h = renderToStaticMarkup(
      <svg>
        <LaneRow l={lanes[1]!} y={0} height={48} X={(m) => m} W={1440} now={H.now} />
      </svg>,
    );
    expect(h).toContain('class="wet fam-food"');
    expect(h).toContain('class="wet fam-drink"');
    expect(h).toContain('class="wet plan fam-food"');
    expect(h).toContain('class="wet plan fam-drink"');
    expect(h.match(/url\(#k-hours-hatch\)/g)).toHaveLength(2);
    expect(waterGap(water, H.now!)).toBe("−0,1\u00a0L");
    const whole = renderToStaticMarkup(<DayHours d={{ ...H, lanes }} e={E} />);
    // every row has its key, and none is shut: no line of shut ones
    expect(whole.match(/nascondi la riga/g)).toHaveLength(2);
    expect(whole).not.toContain("k-hours-away");
  });
  it("says what was had by now, what is due, and then the plan", () => {
    const said = waterSaid(water, H);
    expect(said.title).toBe("Acqua fin qui 0,9\u00a0L");
    expect(said.text).toContain("previsto");
    expect(waterSaid(water, { ...H, now: null }).title).toContain("In tutto");
  });
});

describe("Small facts and the weather tile (VIS-70, VIS-75; W-47 round 6, faults 1, 2, 6)", () => {
  const at = {
    fam: "fam-habit",
    name: "Creatina",
    value: "61",
    say: "",
    levels: [{ name: "scorte", panels: [] }],
  };
  const F: SmallFactData[] = [
    {
      key: "sonno",
      draw: {
        kind: "dial",
        bed: 1380,
        wake: 420,
        usualBed: [1350, 1410],
        usualWake: [400, 440],
        ok: true,
      },
      v: "8 h 00",
      w: "sonno stanotte",
      at,
    },
    { key: "crea", draw: { kind: "fill", level: 0.61 }, v: "61 %", w: "scorte", at },
  ];
  it("at rest: thin lines side by side, the circle and the fill from the left, each a number and its word (Q-241 (a))", () => {
    const h = renderToStaticMarkup(<SmallFacts facts={F} />);
    expect(h).toContain("k-sfact-dial");
    expect(h).toContain("night ok");
    expect(h).toContain("width:61%");
    expect(h).not.toContain("k-grown");
    expect(renderToStaticMarkup(<SmallFacts facts={[]} />)).toBe("");
  });

  it("grown, a tap on what acts only acts, a sentence is read: neither shuts the fact (W-273 (8), PAT-115)", () => {
    // the fact's own part holds the drawing: only a part inside it is a sentence
    expect(ACTS_IN).toBe("button, .k-sfact-grown .k-grownpart");
  });

  it("on the day's card a fact takes the width of its words, never half the row (W-273 (8))", () => {
    const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.k-dc > \.k-sfacts > \.k-sfact \{\s*flex: 1 1 auto;/);
    expect(css).not.toMatch(/\.k-dc > \.k-sfacts \{/);
  });

  it("the € tile (Q-237 (a), Q-256 (b)): a switch, the number at the left, the parts' split line filling the rest", () => {
    const price = (on: boolean, parts?: number[]): SmallFactData => ({
      key: "price",
      draw: { kind: "none" },
      glyph: { fam: "money" },
      v: "≈ 2,40 €",
      w: "",
      ...(parts ? { parts } : {}),
      press: { on, set: () => {} },
    });
    const off = renderToStaticMarkup(
      <SmallFacts facts={[price(false, [120, 60, 60])]} />,
    );
    expect(off).toMatch(/<button[^>]*class="k-sfact"[^>]*aria-pressed="false"/);
    expect(off.match(/<i style="flex-grow:\d+"/g)).toHaveLength(3);
    expect(
      renderToStaticMarkup(<SmallFacts facts={[price(true, [120, 60])]} />),
    ).toContain('class="k-sfact on"');
    // one part only: no line (a whole split in one says nothing)
    expect(
      renderToStaticMarkup(<SmallFacts facts={[price(false, [120])]} />),
    ).not.toContain("k-sfact-split");
  });

  it("PAT-13, Q-469 (S): the € tile on is grown into its parts, named, the dearest first", async () => {
    await loadInside();
    const price = (on: boolean): SmallFactData => ({
      key: "price",
      draw: { kind: "none" },
      v: "≈ 1,70 €",
      w: "",
      parts: [15, 127, 0],
      own: [
        { label: "Carote", shown: "0,15 €" },
        { label: "Macinato", shown: "1,27 €" },
        { label: "Sale", shown: "—" },
      ],
      press: { on, set: () => {} },
    });
    const on = renderToStaticMarkup(<SmallFacts facts={[price(true)]} />);
    expect(on.indexOf("k-sfactown")).toBeGreaterThan(
      on.indexOf('class="k-sfact on k-grown"'),
    );
    // its shares are said once, by the parts; its own number stays
    expect(on).not.toContain("k-sfact-split");
    expect(on).toContain("≈ 1,70 €");
    // the dearest first, filled whole; the others against it; one with no price last, unfilled
    expect(on.indexOf("Macinato")).toBeLessThan(on.indexOf("Carote"));
    expect(on.indexOf("Carote")).toBeLessThan(on.indexOf("Sale"));
    expect(on).toContain("var(--price-fill) 100.0%");
    expect(on).toContain("var(--price-fill) 11.8%");
    expect(on).toContain("var(--price-fill) 0.0%");
    // off: the tile alone
    const off = renderToStaticMarkup(<SmallFacts facts={[price(false)]} />);
    expect(off).not.toContain("k-sfactown");
    expect(off).not.toContain("k-grown");
  });

  it("the sun lives in the weather tile, on its arc; with its levels a tile that opens", () => {
    const noon = renderToStaticMarkup(
      <WeatherTile temp="7°" word="Quasi sereno" now={null} />,
    );
    expect(noon).toContain('class="sun"');
    expect(noon).toContain('cx="20"');
    const night = renderToStaticMarkup(
      <WeatherTile temp="3°" word="Sereno" now={23 * 60} panel={<i />} />,
    );
    expect(night).toContain('class="moon"');
    expect(night).toContain('aria-expanded="false"');
  });
});

// his §8 and Q-250 (a): shut as A — the number and the arrow coloured, the chart in its chip
describe("A fact shut with its chart (his §8; VIS-43's chip)", () => {
  const trend = {
    days: ["2026-11-28", "2026-11-29", "2026-11-30"],
    lines: [
      {
        key: "costo",
        name: "€",
        values: [4, null, 5],
        band: [4.5, 4.5] as [number, number],
      },
    ],
    windows: [7],
    words: { window: "", chart: "" },
    glyph: { fam: "money" },
    head: { value: "≈ 5,00", unit: "€", arrow: "up" as const, tone: "warn" as const },
  };
  const h = renderToStaticMarkup(
    <SmallFacts
      facts={[{ key: "cost", draw: { kind: "none" }, v: "≈ 5,00 €", w: "", trend }]}
    />,
  );
  it("a button: the number and the arrow in its tone, no empty word", () => {
    expect(h).toMatch(/<button[^>]*class="k-sfact"/);
    expect(h).toContain('<b class="warn">≈ 5,00 €</b>');
    expect(h).toContain('class="k-sfact-arrow warn"');
    expect(h).not.toContain("<span></span>");
  });
  it("a level with its chart gets no fill: never a highlight cut short (his 2 Dec)", () => {
    const f = renderToStaticMarkup(
      <SmallFacts
        facts={[
          {
            key: "crea",
            draw: { kind: "fill", level: 0.97 },
            v: "97 %",
            w: "",
            at: { fam: "fam-habit", name: "Creatina", value: "97", say: "", levels: [] },
            trend,
          },
        ]}
      />,
    );
    expect(f).not.toContain("k-sfact-liquid");
    expect(f).not.toContain("fill fam-habit");
  });
  it("its chart in the chip: the line broken where a day has none, the band a thin line", () => {
    const spark = h.split('class="k-sfact-spark warn"')[1]!;
    expect(spark).toContain('class="bd"');
    expect(spark.match(/d="([^"]+)"/)![1]!.match(/M/g)).toHaveLength(2);
  });
});

describe("Sonno shut as the others (his Q-251 (a); VIS-43's chip, rule 07)", () => {
  const at: ProgressData = {
    fam: "fam-sleep",
    name: "Notte",
    value: "00:28–06:44",
    say: "",
    levels: [
      {
        name: "8 notti",
        panels: [
          {
            p: "threads",
            nights: [
              { bed: 3.5, wake: 10 },
              { bed: 3.4, wake: 9.7 },
            ],
            usual: { bed: 3.5, wake: 10, spread: 0.5 },
            span: 13,
            axis: ["21", "00", "03", "06", "09"],
          },
        ],
      },
    ],
  };
  const fact: SmallFactData = {
    key: "sonno",
    draw: {
      kind: "dial",
      bed: 28,
      wake: 404,
      usualBed: null,
      usualWake: null,
      ok: false,
    },
    glyph: { fam: "sleep" },
    v: "6 h 16",
    w: "00:28–06:44",
    at,
    spark: {
      days: ["2026-11-29", "2026-11-30"],
      lines: [{ key: "ore", name: "ore", values: [7.2, 6.3], band: [7, 9] }],
      windows: [14],
      words: { window: "", chart: "" },
      glyph: { fam: "sleep" },
      head: { value: "6,3", unit: "h", tone: "warn" },
    },
  };
  const h = renderToStaticMarkup(<SmallFacts facts={[fact]} />);
  it("its icon, the number in its tone, the times its word, the nights' hours in its chip; no dial", () => {
    expect(h).toContain("k-glyph");
    expect(h).not.toContain("k-sfact-dial");
    expect(h).toContain('<b class="warn">6 h 16</b>');
    expect(h).toContain("<span>00:28–06:44</span>");
    expect(h.split('class="k-sfact-spark warn"')[1]).toContain('class="bd"');
  });
  it("grown, the hours stand at their place on the fitted window", () => {
    const g = renderToStaticMarkup(<Progress d={at} />);
    // 00 is 3 of 13 hours in, 09 (12 of 13) at its place too, the window's end unlabelled
    expect(g).toContain('style="left:23.1%">00</span>');
    expect(g).toContain('style="left:92.3%">09</span>');
  });
});

describe("RingBar: a ring grown into its bar (VIS-50, VIS-52)", () => {
  const D: NutrientsData = {
    macros: [
      {
        key: "protein",
        v: 110,
        zones: [
          { from: 0, level: "fair" },
          { from: 123, level: "good" },
          { from: 169, level: "fair" },
        ],
      },
      { key: "carbs", v: 235 },
      { key: "fat", v: 52 },
      { key: "fiber", v: 0 },
    ],
    foods: [
      {
        key: "a",
        name: "Pranzo",
        amount: "",
        kcal: 0,
        macros: { protein: { high: 110 } },
      },
    ],
  };
  it("its grams at its end, its zones under it; an unknown macro draws nothing", () => {
    const h = renderToStaticMarkup(<RingBar data={D} k="protein" />);
    expect(h).toContain("110");
    expect(h.match(/k-mbar-strip/g)).toHaveLength(1);
    expect(renderToStaticMarkup(<RingBar data={D} k="alcol" />)).toBe("");
  });
});

describe("The previsto hatched everywhere a part is drawn (VIS-22; Q-242 (a), its twins)", () => {
  const P: NutrientsData = {
    macros: [
      { key: "protein", v: 110, planned: 20 },
      { key: "carbs", v: 200 },
      { key: "fat", v: 50 },
      { key: "fiber", v: 20 },
    ],
  };
  it("the ring grown into its bar", () => {
    expect(renderToStaticMarkup(<RingBar data={P} k="protein" />)).toContain(
      "k-mbar-part plan",
    );
  });
});

describe("DayCard: the day's card without levels (VIS-116, VIS-70, VIS-75, PRD-23; W-47 task 4)", () => {
  const D: NutrientsData = {
    macros: [
      { key: "protein", v: 110 },
      { key: "carbs", v: 235 },
      { key: "fat", v: 52 },
      { key: "fiber", v: 30 },
    ],
    limits: [{ key: "salt", v: 4, t: 5 }],
    micros: {
      summary: "1 su 1 coperti · stime",
      groups: [
        { name: "Minerali", items: [{ name: "Ferro", v: 12, t: 11, unit: "mg" }] },
      ],
    },
  };
  const card = (over: Partial<DayCardData> = {}) =>
    renderToStaticMarkup(
      <DayCard
        d={{
          title: "Il giorno",
          now: null,
          score: null,
          energy: E,
          hours: null,
          nutrients: D,
          facts: [
            { key: "cost", draw: { kind: "none" }, v: "≈ 4,60 €", w: "costo del giorno" },
          ],
          ...over,
        }}
      />,
    );
  it("the order at rest: the verdict's head, the bars, the hours shut (Q-479 (b)), the rings, the micros' skyline (task 7), the facts; no levels", () => {
    const h = card({ weather: { sky: "rain", temp: "7°", word: "Pioggia" }, hours: H });
    const at = (s: string) => h.indexOf(s);
    expect(at("k-dc-head")).toBeGreaterThan(-1);
    expect(at("k-wxt")).toBeGreaterThan(at("k-dc-head"));
    expect(at("k-dc-hit")).toBeGreaterThan(at("k-wxt"));
    expect(at("k-hours")).toBeGreaterThan(at("k-dc-hit"));
    expect(at("k-rings")).toBeGreaterThan(at("k-hours"));
    expect(at("k-msky")).toBeGreaterThan(at("k-rings"));
    expect(at("k-sfacts")).toBeGreaterThan(at("k-msky"));
    // the bars' tap switches meals ↔ macro; no level dots
    expect(h).toContain('aria-pressed="false"');
    expect(h).not.toContain("k-lv");
    // Q-479 (b): no sky behind (W-99); the verdict first — the balance large before the weather;
    // the hours shut to their head, the «stima» tile their key
    expect(h).not.toContain("k-dh-wx");
    expect(at("k-bal")).toBeGreaterThan(at("k-dc-head"));
    expect(at("k-wxt")).toBeGreaterThan(at("k-bal"));
    expect(h).toContain('aria-label="Saldo −700 kcal sul consumo"');
    expect(h).toContain('class="k-hours shut"');
    expect(h).toContain('aria-label="Le ore: apri"');
    expect(h).not.toContain("k-hours-grid");
  });
  it("a weather on its way (W-237): its room alone, no tile, nothing said", () => {
    const h = card({ weather: "awaited" });
    expect(h).toContain('<span class="k-wxt-wrap" aria-hidden="true"></span>');
    expect(h).not.toContain('"k-wxt"');
    expect(card({})).not.toContain("k-wxt");
    const day: WeatherData = {
      ...{
        icon: "cloud",
        word: "Coperto",
        place: "",
        now: 10,
        span: { low: 8, high: 12 },
      },
      ...{ hours: [], hour: 12, facts: [], air: null, sun: null },
    };
    const wx = (room: boolean) =>
      renderToStaticMarkup(
        <Weather data={day} open={false} room={room} said="Il tempo" onTap={() => {}} />,
      );
    expect(wx(true)).toMatch(
      /^<div class="k-wx" aria-hidden="true" style="visibility:hidden">/,
    );
    expect(wx(false)).toMatch(/^<div class="k-wx"><button/);
    // under its tile, which says them, the degrees now are not said again (W-273 (4))
    expect(wx(false)).toContain("<b>10°</b>");
    const under = renderToStaticMarkup(
      <Weather data={day} open={false} headSays said="Il tempo" onTap={() => {}} />,
    );
    expect(under).not.toContain("10°");
    expect(under).toContain("<small>Coperto");
    // the day's span not known is not «0° – 0°»
    expect(under).toContain('class="range"');
    const bare = renderToStaticMarkup(
      <Weather
        data={{ ...day, now: null, span: null }}
        open={false}
        said="Il tempo"
        onTap={() => {}}
      />,
    );
    expect(bare).not.toContain('class="range"');
    expect(bare).not.toContain("0°");
  });

  it("the balance's scale (Q-479 (b)): the ruler's zones on a window around the consumo, widths adding to 100, the day's mark and the plan's", () => {
    const g = energyGeo(E);
    const s = balanceScale(E, g)!;
    expect(s.parts.reduce((a, z) => a + z.w, 0)).toBeCloseTo(100, 6);
    expect(s.parts.map((z) => z.bg)).toContain("var(--heat-good)");
    // 400 over the use is the window's end: the use sits where the bad zone starts
    expect(100 - s.parts.at(-1)!.w).toBeCloseTo(
      ((E.spend!.end - (E.spend!.end - 1100)) / 1500) * 100,
      6,
    );
    expect(s.me).toBeLessThan(100 - s.parts.at(-1)!.w);
    expect(balanceScale({ ...E, spend: null }, g)).toBeNull();
  });
  it("a fact with nothing to grow into is a plain tile, not a button", () => {
    const h = card();
    expect(h).toContain('<span class="k-sfact"><b>≈ 4,60 €</b>');
  });
});

describe("a shut fact's chart, held against the same signs as the grown one (PAT-115)", () => {
  const of = (by?: "goal" | "worked" | "norm" | "mean") => {
    const sign = { unit: "kg", ...(by ? { band: { by } } : {}) };
    const line = { key: "l", name: "l", values: [66, 65], sign };
    const h = renderToStaticMarkup(
      <SmallFacts
        facts={[
          {
            key: "goal",
            draw: { kind: "none" },
            v: "65 kg",
            w: "",
            trend: {
              days: ["2026-11-29", "2026-11-30"],
              lines: [{ ...line, band: by === "norm" ? [60, 64] : [64, 64] }],
              windows: [7],
              words: { window: "", chart: "" },
              glyph: { fam: "body" },
            },
          },
        ]}
      />,
    );
    return [
      /class="(norm|dots|bd)"/.exec(h)?.[1],
      /class="(k-flag[^"]*)"/.exec(h)?.[1] ?? null,
    ];
  };
  it("a norm a band, the usual dots, a target its line and flag, full when typed", () => {
    expect(of("norm")).toEqual(["norm", null]);
    expect(of("mean")).toEqual(["dots", null]);
    expect(of("goal")).toEqual(["bd", "k-flag own"]);
    expect(of("worked")).toEqual(["bd", "k-flag"]);
    expect(of()).toEqual(["bd", null]);
  });
});
