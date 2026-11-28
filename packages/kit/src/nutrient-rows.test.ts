import { describe, expect, it } from "vitest";
import {
  energyStrip,
  kcalRamp,
  nutrientsL1 as rows,
  shade,
  type NutrientsData,
} from "./nutrient-rows";
import { energyL1 } from "./energy-rows";

/** F writes a no-break space between a number and its unit; the cases read plain. */
const nutrientsL1 = (d: NutrientsData) =>
  JSON.parse(JSON.stringify(rows(d)).replace(/\u00a0/g, " ")) as ReturnType<typeof rows>;

describe("Nutrients L1", () => {
  it("FD-55, PAT-108: the rest of its whole is the fill's first piece and is judged with it (Q-73)", () => {
    const zones = [
      { from: 0, level: "bad" as const },
      { from: 300, level: "fair" as const },
      { from: 425, level: "good" as const },
      { from: 575, level: "fair" as const },
      { from: 700, level: "bad" as const },
    ];
    const one = { v: 450, t: 500, zones };
    const data = (kcal: typeof one & { others?: number }) => ({
      kcal,
      macros: [
        {
          key: "protein" as const,
          v: 20,
          zones: [
            { from: 0, level: "fair" as const },
            { from: 30, level: "good" as const },
          ],
          ...(kcal.others ? { others: 15 } : {}),
        },
      ],
    });
    const alone = nutrientsL1(data(one));
    const two = nutrientsL1(data({ ...one, others: 400 }));
    // alone: in range; with the ruolo's other 400 kcal the same pasto is over, and the bar holds 850
    expect(alone.kcal!.bar).toEqual({ w: "69.2%", pw: "0.0%" });
    expect(two.kcal!.bar).toEqual({ w: "95.2%", pw: "0.0%", ow: "44.8%" });
    expect(energyL1(data(one))!.level).toBe("good");
    expect(energyL1(data({ ...one, others: 400 }))!.level).toBe("bad");
    expect(alone.macros[0]!.level).toBe("fair");
    expect(two.macros[0]!.level).toBe("good");
    expect(two.kcal!.aria).toContain("400 kcal dal resto");
  });

  it("draws kcal against the target, the planned part inside the track", () => {
    const { kcal } = nutrientsL1({
      kcal: { v: 1738, planned: 262, t: 2090 },
      macros: [],
    });
    expect(kcal).toMatchObject({
      v: "1.738",
      t: "2.090 kcal",
      // The total with the plan written out (FD-34 «→»), not «+262» to add up in his head.
      withPlan: "2.000",
      bar: { w: "83.2%", pw: "12.5%" },
    });
    const m = nutrientsL1({
      macros: [{ key: "protein", v: 120, planned: 30.5, t: 168 }],
    }).macros[0];
    expect(m).toMatchObject({ value: "120", withPlan: "150,5" });
    expect(
      nutrientsL1({ macros: [{ key: "protein", v: 120 }] }).macros[0]!.withPlan,
    ).toBeNull();
    const over = nutrientsL1({ kcal: { v: 2200, planned: 300, t: 2000 }, macros: [] });
    expect(over.kcal?.bar).toEqual({ w: "100.0%", pw: "0.0%" });
  });

  it("has no bar and no target without a target", () => {
    const { kcal, macros } = nutrientsL1({
      kcal: { v: 900 },
      macros: [{ key: "protein", v: 50.25 }],
    });
    expect(kcal).toMatchObject({ t: null, bar: null, aria: "Energia: 900 kcal" });
    // VIS-11: without a target the unit goes on the number itself.
    expect(macros[0]).toMatchObject({ target: null, mark: null });
    expect(macros[0]!.value).toMatch(/^50,3\sg$/);
    expect(macros[0]!.segs).toEqual([
      { w: "95.2%", bg: shade("protein", 1), planned: false, dim: false },
    ]);
  });

  it("draws the macros without targets on one shared scale", () => {
    const { macros } = nutrientsL1({
      macros: [
        { key: "protein", v: 38 },
        { key: "carbs", v: 6.3 },
      ],
    });
    // scale = 38 × 1,05 = 39,9
    expect(macros.map((m) => m.segs[0]!.w)).toEqual(["95.2%", "15.8%"]);
  });

  it("puts the tick at the target on a scale with room past it, planned hatched", () => {
    const [m] = nutrientsL1({
      macros: [{ key: "carbs", v: 100, planned: 20, t: 200 }],
    }).macros;
    // scale = max(200 × 1,25, 120 × 1,05) = 250
    expect(m!.mark).toBe("80.0%");
    expect(m!.segs.map((s) => [s.w, s.planned])).toEqual([
      ["40.0%", false],
      ["8.0%", true],
    ]);
    expect(m!.aria).toBe("Carboidrati 100 g su 200 g, 20 g previsti");
  });

  it("a cibo's own box: its one source is itself, so no «da dove» (his §241 (h))", () => {
    const [m] = nutrientsL1({
      macros: [{ key: "protein", v: 8, t: 40, sources: [["Latte scremato", 8]] }],
    }).macros;
    expect(m!.sources).toEqual([]);
  });

  it("shades by kind in the fixed order, and lists five sources then the rest", () => {
    const [m] = nutrientsL1({
      macros: [
        {
          key: "protein",
          v: 30,
          t: 40,
          parts: { low: 10, high: 20 },
          sources: [
            ["A", 10],
            ["B", 8],
            ["C", 5],
            ["D", 3],
            ["E", 2],
            ["F", 1.5],
            ["G", 0.5],
          ],
        },
      ],
    }).macros;
    expect(m!.kinds.map((k) => k.name)).toEqual(["qualità alta", "qualità bassa"]);
    expect(m!.segs.map((s) => s.bg)).toEqual([
      shade("protein", 1),
      shade("protein", 0.3),
    ]);
    expect(m!.sources.map((s) => [s.name, s.g, s.w])).toEqual([
      ["A", "10", "100%"],
      ["B", "8", "80%"],
      ["C", "5", "50%"],
      ["D", "3", "30%"],
      ["E", "2", "20%"],
      ["e altri 2", "2", "0%"],
    ]);
  });

  it("writes the micros against their targets, each in its group's colour, the fine ones marked (his 19 Nov)", () => {
    const { micros } = nutrientsL1({
      macros: [],
      micros: {
        summary: "1 su 2 coperti",
        groups: [
          {
            name: "Vitamine",
            items: [
              { name: "D", v: 4, t: 15, unit: "µg", state: "bad" },
              { name: "C", v: 120, t: 110, unit: "mg", state: "good" },
              { name: "K", v: 50, t: null, unit: "µg" },
            ],
          },
        ],
      },
    });
    expect(micros!.groups[0]!.items.map((i) => [i.v, i.w, i.ok])).toEqual([
      ["4 / 15 µg", "27%", false],
      ["120 / 110 mg", "100%", true],
      ["50 µg", "0%", false],
    ]);
    // a group's colour, lighter for each next item (as a macro's kinds)
    const c = micros!.groups[0]!.items.map((i) => i.color);
    expect(c[0]).toBe("color-mix(in srgb, var(--crit-1) 100%, var(--sheet))");
    expect(c[1]).toContain("var(--crit-1) 82%");
  });

  it("judges the maxima as ceilings", () => {
    const { limits } = nutrientsL1({
      macros: [],
      limits: [
        { key: "sugars", v: 78, t: 94 },
        { key: "salt", v: 6, t: 5 },
        { key: "sat", v: 9.6, t: 23 },
      ],
    });
    expect(limits.map((l) => [l.v, l.t, l.w, l.color])).toEqual([
      ["78", "94 g", "83%", "var(--herb)"],
      ["6", "5 g", "100%", "var(--tomato)"],
      ["9,6", "23 g", "42%", "var(--herb)"],
    ]);
  });
});

describe("L0: a meal box's thin bars", () => {
  it("each macro's kinds as shares of its target; past it, the bar is full", async () => {
    const { nutrientsL0 } = await import("./nutrient-rows");
    const rows = nutrientsL0({
      macros: [
        { key: "protein", v: 37.7, t: 150, parts: { high: 35.4, low: 2.3 } },
        { key: "fiber", v: 40, t: 30 },
        { key: "carbs", v: 0, t: 300 },
        { key: "fat", v: 10 },
      ],
    });
    expect(rows[0]!.segs.map((s) => s.w)).toEqual(["23.6%", "1.5%"]);
    expect(rows[0]!.value).toBe("38\u00a0g");
    expect(rows[1]!.segs).toEqual([expect.objectContaining({ w: "100.0%" })]);
    expect(rows[2]!.segs).toEqual([]);
    // No target: the macros without one share a scale (here only fat: full).
    expect(rows[3]!.segs[0]!.w).toBe("100.0%");
    expect(rows[0]!.aria).toContain("dell’obiettivo");
  });
});

describe("the heat bar (dossiers/ranges.md §6)", () => {
  const zones = [
    { from: 0, level: "bad" as const },
    { from: 62.7, level: "fair" as const },
    { from: 121, level: "good" as const },
    { from: 166, level: "fair" as const },
    { from: 227, level: "bad" as const },
  ];
  it("draws the zones on a strip of their own and says the value's zone", () => {
    const m = rows({ macros: [{ key: "protein", v: 140.7, t: 154, zones }] }).macros[0]!;
    expect(m.word).toBe("ottimo");
    expect(m.state).toBe("good");
    expect(m.aria).toContain("ottimo");
    // The scale shows the whole good zone: max(154 × 1.25, 166 × 1.1) = 192.5.
    expect(m.strip!.zones.map((z) => [z.w, z.c])).toEqual([
      ["32.6%", "var(--heat-bad)"],
      ["30.3%", "var(--heat-fair)"],
      ["23.4%", "var(--heat-good)"],
      ["13.8%", "var(--heat-fair)"],
      ["0.0%", "var(--heat-bad)"],
    ]);
    expect(m.strip).toMatchObject({ at: "73.1%", to: null });
  });
  it("judges where the plan takes the day, and marks it", () => {
    const m = rows({ macros: [{ key: "protein", v: 100, planned: 40, t: 154, zones }] })
      .macros[0]!;
    expect(m.word).toBe("→ ottimo");
    expect(m.aria).toContain("ottimo con il previsto");
    expect(m.strip).toMatchObject({ at: "51.9%", to: "72.7%" });
  });
  it("judges a limit by its zones, its bar running to twice the limit", () => {
    const salt = [
      { from: 0, level: "good" as const },
      { from: 5, level: "fair" as const },
      { from: 7.5, level: "bad" as const },
      { from: 12.5, level: "danger" as const },
    ];
    const l = rows({ macros: [], limits: [{ key: "salt", v: 11.6, t: 5, zones: salt }] })
      .limits[0]!;
    expect(l.strip!.at).toBe("95.2%"); // 11.6 of max(11.6 × 1.05, 10)
    expect(l.word).toBe("pessimo");
    expect(l.strip!.zones[3]).toMatchObject({ danger: true });
    expect(l.strip!.mean).toBeNull();
    const m = rows({
      macros: [],
      limits: [{ key: "salt", v: 11.6, t: 5, zones: salt, mean: 6, meanDays: 3 }],
    }).limits[0]!;
    expect(m.strip!.mean).toBe("49.3%"); // 6 of 12.18
    const p = rows({
      macros: [],
      limits: [{ key: "salt", v: 2, planned: 3, t: 5, zones: salt }],
    }).limits[0]!;
    // The plan's 3 g hatched after the 2 eaten, on a bar to 10 g; judged at 5 g.
    expect([p.w, p.pw, p.word]).toEqual(["20%", "30%", "→ ok"]);
    expect(m.aria).toContain("media di 3 giorni");
  });
  it("judges a kind a guideline speaks of on its own scale; the others as before", () => {
    const m = rows({
      macros: [
        {
          key: "fat",
          v: 60,
          t: 77,
          parts: { mufa: 30, n3: 0.8, sfa: 29.2 },
          partZones: {
            n3: [
              { from: 0, level: "fair" },
              { from: 1.5, level: "good" },
            ],
          },
        },
      ],
    }).macros[0]!;
    const n3 = m.kinds.find((k) => k.name === "omega-3")!;
    expect([n3.word, n3.w, n3.fill]).toEqual(["ok", "35.6%", "var(--warn)"]); // 0.8 of 2.25
    expect(n3.c).toContain("var(--macro-fat)");
    expect(m.kinds.find((k) => k.name === "monoinsaturi")!.strip).toBeNull();
  });
  it("without zones, nothing changes", () => {
    const m = rows({ macros: [{ key: "protein", v: 140.7, t: 154 }] }).macros[0]!;
    expect(m).toMatchObject({ strip: null, word: null });
  });

  describe("L2, a meal's window", () => {
    const dinner: NutrientsData = {
      foods: [
        {
          key: "p",
          name: "Passata",
          amount: "140 g",
          kcal: 40,
          macros: { carbs: { refined: 0.7, intrinsic: 6.3 }, protein: { low: 1.8 } },
        },
        {
          key: "c",
          name: "Merluzzo",
          amount: "200 g",
          kcal: 160,
          macros: { protein: { high: 35.4 } },
        },
      ],
      macros: [
        { key: "protein", v: 37.2, parts: { high: 35.4, low: 1.8 } },
        { key: "carbs", v: 7, parts: { refined: 0.7, intrinsic: 6.3 } },
      ],
    };

    it("draws each bar per food, shaded by kind, and dims the others when one is picked", () => {
      const all = rows(dinner);
      expect(all.foods.map((f) => [f.name, f.tone])).toEqual([
        ["Passata", 0.75],
        ["Merluzzo", 1],
      ]);
      const protein = all.macros[0]!;
      expect(protein.segs).toHaveLength(2);
      expect(protein.segs[0]!.bg).toBe(shade("protein", 0.3));
      expect(all.macros[1]!.segs[0]!.bg).toMatch(/^linear-gradient/);
      const picked = rows(dinner, "c");
      expect(picked.foods[1]!.pressed).toBe(true);
      expect(picked.macros[0]!.segs.map((s) => s.dim)).toEqual([true, false]);
      expect(picked.macros[0]!.sources.map((s) => [s.name, s.dim])).toEqual([
        ["Merluzzo", false],
        ["Passata", true],
      ]);
    });

    it("says which foods each kind came from, and leaves «da dove» out for a single food", () => {
      const protein = rows(dinner).macros[0]!;
      expect(protein.kinds.map((k) => k.from)).toEqual(["Merluzzo 35,4", "Passata 1,8"]);
      const carbs = rows(dinner).macros[1]!;
      expect(carbs.sources).toEqual([]);
      expect(carbs.kinds.map((k) => k.from)).toEqual([null, null]);
    });
  });
});

describe("the ruler under a judged bar (2026-10-25)", () => {
  it("every zone a stretch, a tick at each change, close labels dropped, the tip's colour", async () => {
    const { heatStrip } = await import("./nutrient-rows");
    const s = heatStrip(
      [
        { from: 0, level: "bad" },
        { from: 63, level: "fair" },
        { from: 122, level: "good" },
        { from: 168, level: "fair" },
        { from: 200, level: "bad" },
      ],
      208.75,
      146,
    );
    expect(s.rule.map((r) => r.level)).toEqual(["bad", "fair", "good", "fair", "bad"]);
    expect(s.ticks.map((t) => t.label)).toEqual(["63", "122", "168", "200"]);
    expect(
      heatStrip(
        [
          { from: 0, level: "good" },
          { from: 25, level: "fair" },
          { from: 29, level: "bad" },
        ],
        100,
        10,
      ).ticks.map((t) => t.label),
    ).toEqual(["25", ""]);
    expect(s.tip).toBe("var(--heat-good)");
  });
});

describe("energyStrip: a closed meal's strip (VIS-40)", () => {
  const meal: NutrientsData = {
    kcal: { v: 500, t: 2000 },
    macros: [
      { key: "protein", v: 25 },
      { key: "carbs", v: 50 },
      { key: "fat", v: 0 },
      { key: "fiber", v: 50 },
    ],
  };
  it("each macro's share of the energy, as long as the meal's share of the day", () => {
    // 100 + 200 + 0 + 100 = 400 kcal from the macros; the meal is 500 / 2000 = 25 % of the day.
    expect(energyStrip(meal)).toEqual([
      { w: 6.3, c: "var(--macro-protein)" },
      { w: 12.5, c: "var(--macro-carbs)" },
      { w: 6.3, c: "var(--macro-fiber)" },
    ]);
  });
  it("the whole width with no target, nothing with no energy", () => {
    const w = energyStrip({ ...meal, kcal: { v: 500 } }).reduce((a, s) => a + s.w, 0);
    expect(w).toBeCloseTo(100, 0);
    expect(energyStrip({ macros: [{ key: "protein", v: 0 }] })).toEqual([]);
  });
});

describe("the kcal bar coloured by its zones, a gradual ramp (VIS-50, VIS-52; his 17 Nov)", () => {
  const zones = [
    { from: 0, level: "bad" as const },
    { from: 1700, level: "fair" as const },
    { from: 1900, level: "good" as const },
    { from: 2300, level: "fair" as const },
  ];
  it("each zone's colour at its middle, blended to the next", () => {
    const r = kcalRamp([
      { w: "50%", c: "var(--heat-bad)", danger: false },
      { w: "50%", c: "var(--heat-good)", danger: false },
    ]);
    expect(r).toBe(
      "linear-gradient(to right, var(--heat-bad) 25.0%, var(--heat-good) 75.0%)",
    );
  });
  it("a day with zones gets the ramp laid over the whole ruler; without zones, none", () => {
    const k = rows({ kcal: { v: 2000, t: 2100, zones }, macros: [] }).kcal!;
    expect(k.ramp!.image).toContain("var(--heat-good)");
    // the fill is 2000 of a scale of max(2100 × 1.3, 2000 × 1.05) = 2730: the ramp is 136.5 %
    expect(k.ramp!.size).toBe("136.5% 100%");
    expect(rows({ kcal: { v: 2000, t: 2100 }, macros: [] }).kcal!.ramp).toBeNull();
  });
});

describe("a micro is a macro's row (VIS-50, VIS-52; his 19 Nov «gli stessi criteri delle macro»)", () => {
  it("its amount / target with the unit once, the target's tick, the zones ruler", () => {
    const { micros } = rows({
      macros: [],
      micros: {
        summary: "",
        groups: [
          {
            name: "Vitamine",
            items: [
              {
                name: "C",
                v: 80,
                t: 110,
                unit: "mg",
                zones: [
                  { from: 0, level: "bad" },
                  { from: 77, level: "fair" },
                  { from: 110, level: "good" },
                ],
              },
            ],
          },
        ],
      },
    });
    const c = micros!.groups[0]!.items[0]!;
    expect(c.amount).toBe("80");
    expect(c.target!.replace(/ /g, " ")).toBe("110 mg");
    // the tick at the target on a scale of max(80 × 1,05, 110 × 1,5) = 165
    expect(c.mark).toBe("66.7%");
    expect(c.strip!.ticks.length).toBeGreaterThan(0);
  });
});

describe("energyL1 — the kcal as a cell among the macros (PAT-105, his §178)", () => {
  it("each macro's kcal and each ingredient's, the largest first", () => {
    const e = energyL1({
      kcal: { v: 210 },
      macros: [
        { key: "protein", v: 10 },
        { key: "fat", v: 10 },
        { key: "carbs", v: 20 },
      ],
      foods: [
        { key: "a", name: "A", amount: "50 g", kcal: 60, macros: {} },
        { key: "b", name: "B", amount: "50 g", kcal: 150, macros: {} },
      ],
    })!;
    expect(e.byMacro.map((m) => [m.key, m.v])).toEqual([
      ["protein", "40 kcal"],
      ["fat", "90 kcal"],
      ["carbs", "80 kcal"],
    ]);
    expect(e.byFood.map((f) => f.name)).toEqual(["B", "A"]);
    expect(e.segs).toHaveLength(2);
  });
  it("one food alone (a cibo's own «Nutrienti»): no «da dove» (his §241 (h), §321)", () => {
    const e = energyL1({
      kcal: { v: 100 },
      macros: [{ key: "carbs", v: 25 }],
      foods: [{ key: "a", name: "Carote", amount: "100 g", kcal: 100, macros: {} }],
    })!;
    expect(e.byFood).toEqual([]);
    expect(e.byMacro).toHaveLength(1);
  });
  it("nothing with energy: no cell", () => {
    expect(energyL1({ macros: [] })).toBeNull();
  });
});

describe("energyStrip by kinds: each macro split in its kinds' shades (VIS-106, his §180)", () => {
  it("a macro with kinds is as many stretches, in proportion to their grams", () => {
    const s = energyStrip({
      macros: [{ key: "protein", v: 20, parts: { high: 15, low: 5 } }],
    });
    expect(s).toHaveLength(2);
    expect(s[0]!.w).toBeCloseTo(75, 0);
    expect(s[1]!.w).toBeCloseTo(25, 0);
  });
});

describe("the day's balance on the kcal bar (W-14, Q-61 (a); bars-study §22.1; VIS-50)", () => {
  const zones = [
    { from: 0, level: "bad" as const },
    { from: 1700, level: "fair" as const },
    { from: 1900, level: "good" as const },
    { from: 2300, level: "fair" as const },
  ];
  // 308 eaten + 1.051 planned = 1.359 against a spend of 2.360 ± 150, 1.070 so far
  const spend = { end: 2360, sd: 150, sofar: 1070 };
  it("the spend, its band, «finora» and the gap on the bar's one scale, the gap's number on it", () => {
    const k = nutrientsL1({
      kcal: { v: 308, planned: 1051, t: 2100, zones, spend },
      macros: [],
    }).kcal!;
    // scale = max(2.100 × 1,3, 1.359 × 1,05, 2.510 × 1,05) = 2.730
    expect(k.spend).toEqual({
      band: { left: "81.0%", w: "11.0%" },
      at: "86.4%",
      sofar: "39.2%",
      gap: {
        left: "49.8%",
        w: "36.7%",
        mid: "68.1%",
        text: "−1.000 kcal",
        // today's deficit is not judged before the day ends (FD-34)
        tone: "var(--ink)",
      },
    });
    expect(k.aria).toContain(
      "consumo stimato 2.360 kcal ± 150 kcal, finora 1.070 kcal, deficit 1.000 kcal",
    );
  });
  it("a surplus reads «+», a past day has no «finora», no spend draws nothing", () => {
    const over = nutrientsL1({
      kcal: { v: 2600, t: 2100, zones, spend: { end: 2300, sd: 200 } },
      macros: [],
    }).kcal!;
    expect(over.spend!.gap.text).toBe("+300 kcal");
    expect(over.spend!.gap.tone).toBe(over.strip!.tip);
    expect(over.spend!.sofar).toBeNull();
    expect(
      nutrientsL1({ kcal: { v: 2000, t: 2100, zones }, macros: [] }).kcal!.spend,
    ).toBeNull();
  });
});
