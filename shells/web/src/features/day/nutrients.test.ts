import { F } from "@lifeos/kit";
import { describe, expect, it } from "vitest";
import type { FoodTargets } from "@lifeos/core/day";
import { day, item, line } from "@lifeos/core/day/test-day";
import { carbsRange, microTargets } from "@lifeos/core/engines/targets";
import { mealL0, mealLimits, microsOf, presentDay } from "./nutrients";
import { targetWords } from "./target-words";

const week: FoodTargets = {
  from: "week",
  since: "2026-10-10",
  kcal: 2778,
  protein: 154,
  carbs: 367,
  fat: 77,
  fibre: 39,
  sugars: 125,
  saturatedFat: 31,
  salt: 5,
};

describe("the day as a Box with Nutrients L1", () => {
  it("FD-65: a glass says its alcohol and its units in its own pasto, a fish its EPA+DHA", () => {
    const of = (itemId: string, quantity: string) =>
      line(itemId, quantity, { kcal: "80", carbs: "3" }, { itemId });
    const est = new Map<string, Record<string, string>>([
      ["wine", { alcohol: "9.6" }],
      ["salmon", { epa_dha: "1200" }],
      ["bread", {}],
    ]);
    const own = (...lines: ReturnType<typeof of>[]) =>
      mealL0(item("meal", { lines }), week, est, null, null, null, 24)!
        .micros?.groups.flatMap((g) => g.items)
        .filter((i) => i.key === "alcohol" || i.key === "epa_dha");
    expect(own(of("wine", "125"), of("salmon", "100"))).toMatchObject([
      { key: "alcohol", v: 12, t: 24, limit: true, says: "1 unità." },
      { key: "epa_dha", v: 1200, t: 250, atLeast: true },
    ]);
    expect(own(of("wine", "125"), of("bread", "100"))![0]).not.toHaveProperty("atLeast");
    expect(own(of("bread", "100")) ?? []).toEqual([]);
  });

  it("FD-20: the words name the floor that held the kcal: 1 200 when it is not the BMR", () => {
    const held = (basis: object) =>
      targetWords({
        ...week,
        kcal: 1200,
        basis: { expenditureKcal: 1400, floored: true, ...basis },
      });
    expect(held({ least: 1200 })).toMatch(/ · non sotto 1\.200\skcal · dal /);
    expect(held({})).toContain(" · non sotto il metabolismo basale · dal ");
  });

  it("FD-21: over 500 kcal a day of real deficit, muscle is kept, not built", () => {
    const words = (expenditureKcal: number) =>
      targetWords({ ...week, kcal: 2000, basis: { expenditureKcal, deficitKcal: 600 } });
    expect(words(2501)).toMatch(
      / · con oltre 500\skcal di deficit al giorno aspettati di tenere il muscolo, non di costruirne · dal /,
    );
    // at the line, or where the floor leaves less than was asked
    expect(words(2500)).not.toContain("muscolo");
  });

  it("adds the meals, eaten and planned, against the week's targets", () => {
    const d = presentDay(
      day(
        [
          item("meal", {
            values: { servings: "2" },
            lines: [line("Avena", "50", { kcal: "372", protein: "13.5", fibre: "10" })],
          }),
          item("meal", {
            status: "planned",
            lines: [line("Latte", "200", { kcal: "46", protein: "3.4", sugars: "4.8" })],
          }),
          item("water", { values: { ml: "500" } }),
        ],
        {
          untimed: [
            item("meal", {
              lines: [
                line("Mela", "150", { kcal: "52", sugars: "10.4", saturatedFat: "0" }),
              ],
            }),
          ],
        },
      ),
      week,
    )!;
    // Where the targets come from is said in Goals now (his 15 Nov), not under the box.
    expect(d.entry).toEqual({ fam: "day", title: "Il giorno" });
    expect(targetWords(week)).toBe("obiettivi della settimana dal 10 ott");
    // The kcal bar is coloured by its zones around the target: ottimo within ±5 %.
    expect(d.nutrients.kcal).toMatchObject({ v: 450, planned: 92, t: 2778 });
    expect(d.nutrients.kcal?.zones?.find((z) => z.level === "good")?.from).toBeCloseTo(
      0.95 * 2778,
    );
    expect(d.nutrients.macros.map((m) => [m.key, m.v, m.planned, m.t])).toEqual([
      ["protein", 13.5, 6.8, 154],
      ["carbs", 0, 0, 367],
      ["fat", 0, 0, 77],
      ["fiber", 10, 0, 39],
    ]);
    expect(d.nutrients.macros[0]!.sources).toEqual([["Avena", 13.5]]);
    expect(d.nutrients.limits!.map(({ key, v, t }) => ({ key, v, t }))).toEqual([
      { key: "sugars", v: 15.6, t: 125 },
      { key: "sat", v: 0, t: 31 },
      { key: "salt", v: 0, t: 5 },
    ]);
    // Total sugars, not free ones: no zones; the others have theirs.
    expect(d.nutrients.limits![0]!.zones).toBeUndefined();
    expect(d.nutrients.limits![2]!.zones!.map((z) => +z.from.toFixed(3))).toEqual([
      0, 5, 7.5, 12.5,
    ]);
  });

  it("zones every bar (dossiers/ranges.md): protein per kg of the reference weight", () => {
    const meal = item("meal", {
      lines: [line("Pollo", "500", { kcal: "110", protein: "28.1" })],
    });
    const d = presentDay(day([meal]), week, new Map(), null, 75.6)!;
    const protein = d.nutrients.macros[0]!;
    expect(protein.v).toBeCloseTo(140.5);
    expect(protein.zones!.map((z) => [z.level, Math.round(z.from)])).toEqual([
      ["bad", 0],
      ["fair", 63],
      ["good", 121],
      ["fair", 166],
    ]);
  });

  it("without targets, the zones scale with what the day holds", () => {
    const meal = item("meal", {
      lines: [line("Pane", "100", { kcal: "270", salt: "1.2" })],
    });
    const d = presentDay(day([meal]), null)!;
    expect(d.nutrients.limits!.map((l) => l.key)).toEqual(["sugars", "sat", "salt"]);
    // Fat 20–35 % of 270 kcal.
    expect(d.nutrients.macros[2]!.zones![2]).toEqual({ from: 6, level: "good" });
  });

  it("leaves out what was left out of the plan, and says when there are no targets", () => {
    const d = presentDay(
      day([
        item("meal", {
          status: "planned",
          values: { leftOut: true },
          lines: [line("Latte", "200", { kcal: "46" })],
        }),
      ]),
      null,
    )!;
    expect(d.entry.meta).toBeUndefined();
    expect(targetWords(null)).toBe(
      "obiettivi da calcolare: servono pesate e sesso, anno e altezza nelle impostazioni",
    );
    expect(d.nutrients.kcal).toEqual({ v: 0, planned: 0, t: null });
    // Nothing to scale the limits with.
    expect(d.nutrients.limits).toEqual([]);
  });

  it("splits the eaten macros into kinds when the foods' estimates are given", () => {
    const meal = item("meal", {
      lines: [
        { ...line("Avena", "100", { protein: "13.5", fibre: "10" }), itemId: "oats" },
        line("Mela", "100", { fibre: "2" }),
      ],
    });
    const d = presentDay(
      day([meal]),
      null,
      new Map([
        ["oats", { protein_high: "1", fibre_betaglucan: "4", fibre_insoluble: "6" }],
      ]),
    )!;
    const parts = Object.fromEntries(d.nutrients.macros.map((m) => [m.key, m.parts]));
    expect(parts).toEqual({
      protein: { high: 13.5 },
      carbs: {},
      fat: {},
      fiber: { betaglucan: 4, insoluble: 6, none: 2 },
    });
    expect(presentDay(day([meal]), null)!.nutrients.macros[0]!.parts).toBeUndefined();
  });

  it("is not there on a day with no meals and no targets", () => {
    expect(presentDay(day([item("water")]), null)).toBeNull();
    // said roughly it is a day with food, with none logged and no target (BD-46)
    const said = presentDay(day([]), null, new Map(), null, null, true)!.nutrients;
    expect([said.kcal, said.limits]).toEqual([{ v: 0, planned: 0, t: null }, []]);
  });
});

describe("the day's vitamins and minerals", () => {
  const targets = microTargets({ sex: "male", age: 30 });

  it("short of an AI is never pessimo; a PRI is pessimo only under its AR (FD-40, Q-408 (a))", () => {
    const state = (eaten: Parameters<typeof microsOf>[0]) =>
      microsOf(eaten, targets).groups[0]!.items[0]!.state;
    // AI: vitamin D 15 µg, selenio 70 µg — a trace is still «ok»
    expect(state({ vitD: 1 })).toBe("warn");
    expect(state({ se: 10 })).toBe("warn");
    // PRI with an AR: iron 11 mg, AR 6
    expect(state({ fe: 5 })).toBe("bad");
    expect(state({ fe: 7 })).toBe("warn");
    expect(state({ fe: 12 })).toBe("good");
    // over an upper level that judges the day's food: still bad
    expect(state({ vitD: 120 })).toBe("bad");
  });

  it("counts what the previsti still bring, kept apart to be drawn hatched (FD-34, W-142)", () => {
    const m = microsOf({ fe: 5 }, targets, undefined, false, { fe: 7, ca: 400 });
    const by = Object.fromEntries(
      m.groups.flatMap((g) => g.items).map((i) => [i.name, i]),
    );
    // 5 mg eaten is under the AR; with the 7 planned it is past its PRI
    expect([by["Ferro"]!.v, by["Ferro"]!.planned, by["Ferro"]!.state]).toEqual([
      5,
      7,
      "good",
    ]);
    // only planned so far: the row is there, nothing eaten
    expect([by["Calcio"]!.v, by["Calcio"]!.planned]).toEqual([0, 400]);
    expect(microsOf({ fe: 5 }, targets).groups[0]!.items[0]!.planned).toBeUndefined();
  });

  it("shows only what some food carried, judged against E5's targets", () => {
    const m = microsOf({ ca: 1180, fe: 4, vitD: 9, na: 2600 }, targets);
    // vitamin D is shown, never counted: the sun is not logged (Q-408 (a), FD-40)
    expect(m.summary).toBe("1 su 3 coperti · stime");
    expect(
      m.groups.map((g) => [g.name, g.items.map((i) => [i.name, i.t, i.state])]),
    ).toEqual([
      ["Vitamine", [["D", 15, "warn"]]],
      [
        "Minerali",
        [
          ["Calcio", 950, "good"],
          ["Ferro", 11, "bad"],
          ["Sodio", 2000, "bad"],
        ],
      ],
    ]);
  });

  it("says what is missing for the targets", () => {
    const m = microsOf({ k: 3000 }, null);
    expect(m.summary).toBe("stime · per gli obiettivi servono sesso ed età");
    expect(m.groups[0]!.items[0]).toEqual({
      key: "k",
      name: "Potassio",
      v: 3000,
      t: null,
      unit: "mg",
    });
  });

  it("on a cibo's own box draws every micro, one not stored «—» and unjudged (FOOD-41, PAT-13, W-171)", () => {
    const m = microsOf({ vitC: 0, k: 300 }, null, undefined, true);
    const items = m.groups.flatMap((g) => g.items);
    expect(items).toHaveLength(16);
    expect(items.find((i) => i.key === "vitC")).toMatchObject({ v: 0 });
    expect(items.find((i) => i.key === "vitC")?.unknown).toBeUndefined();
    expect(items.find((i) => i.key === "vitA")).toMatchObject({ v: 0, unknown: true });
    expect(items.find((i) => i.key === "vitA")?.state).toBeUndefined();
    // elsewhere (a meal, the day) only what some food carried
    expect(
      microsOf({ vitC: 0, k: 300 }, null).groups.flatMap((g) => g.items),
    ).toHaveLength(2);
  });
});

describe("a meal's thin bars (L0)", () => {
  const oats = line("Avena", "50", {
    kcal: "372",
    protein: "13",
    carbs: "60",
    fat: "7",
    fibre: "10",
  });
  it("what it brought against the day's targets; planned counts what it will bring", () => {
    const done = mealL0(item("meal", { lines: [oats] }), week)!;
    expect(done.macros.map((m) => [m.key, m.v, m.t])).toEqual([
      ["protein", 6.5, 154],
      ["carbs", 30, 367],
      ["fat", 3.5, 77],
      ["fiber", 5, 39],
    ]);
    const planned = mealL0(item("meal", { status: "planned", lines: [oats] }), null)!;
    expect(planned.macros[0]).toMatchObject({ v: 6.5, t: null });
  });

  it("a meal carries its limits against the day's targets, with no fascia of its own (FD-35)", () => {
    const salty = line("Pane", "100", {
      kcal: "260",
      protein: "8",
      carbs: "50",
      fat: "3",
      fibre: "3",
      sugars: "4",
      saturatedFat: "1",
      salt: "1.2",
    });
    const m = mealL0(item("meal", { lines: [salty] }), week)!;
    expect(m.limits?.map((l) => l.key)).toEqual(["sugars", "sat", "salt"]);
    expect(m.limits?.find((l) => l.key === "salt")?.v).toBeCloseTo(1.2);
    expect(m.limits?.every((l) => l.t > 0 && !l.zones)).toBe(true);
    expect(mealL0(item("meal", { lines: [salty] }), null)!.limits).toBeUndefined();
  });

  it("a misura no riga carries is unknown, never 0: drawn «—», unjudged (FOOD-41, Q-280 (a))", () => {
    const waffle = line("Waffle", "100", {
      kcal: "500",
      protein: "6",
      carbs: "60",
      fat: "25",
    });
    const m = mealL0(item("meal", { lines: [waffle] }), week)!;
    expect(m.macros.find((x) => x.key === "fiber")).toMatchObject({ unknown: true });
    expect(m.macros.find((x) => x.key === "protein")!.unknown).toBeUndefined();
    expect(m.limits?.filter((l) => l.unknown).map((l) => l.key)).toEqual([
      "sugars",
      "sat",
      "salt",
    ]);
    // a 0 typed is known: drawn and judged as 0
    const typed = line("Riso", "100", {
      kcal: "350",
      protein: "7",
      carbs: "78",
      fat: "1",
      fibre: "0",
    });
    expect(
      mealL0(item("meal", { lines: [typed] }), week)!.macros[3]!.unknown,
    ).toBeUndefined();
  });

  it("a misura some righe lack is a floor (Q-282 (a)); every riga carrying it is not", () => {
    const estimate = line("Tarallini", "100", {
      kcal: "450",
      protein: "9",
      carbs: "54",
      fat: "21",
    });
    const walnuts = line("Noci", "15", {
      kcal: "650",
      protein: "15",
      carbs: "14",
      fat: "65",
      fibre: "7",
      salt: "0.1",
    });
    const m = mealL0(item("meal", { lines: [estimate, walnuts] }), week)!;
    expect(m.macros.find((x) => x.key === "fiber")).toMatchObject({ atLeast: true });
    expect(m.macros.find((x) => x.key === "protein")!.atLeast).toBeUndefined();
    expect(m.limits?.find((l) => l.key === "salt")).toMatchObject({ atLeast: true });
    expect(m.limits?.find((l) => l.key === "sugars")).toMatchObject({ unknown: true });
  });

  it("nothing to draw for a coffee, nor for what is not a meal", () => {
    expect(
      mealL0(item("meal", { lines: [line("Caffè", "30", { kcal: "2" })] }), week),
    ).toBeNull();
    expect(mealL0(item("water", {}), week)).toBeNull();
  });

  it("a meal's protein is zoned per kg (ISSN: 0.25 g/kg makes the most of it)", () => {
    const m = mealL0(
      item("meal", { lines: [line("Pollo", "100", { kcal: "110", protein: "23" })] }),
      week,
      new Map(),
      75.6,
    )!;
    expect(m.macros[0]!.zones).toEqual([
      { from: 0, level: "fair" },
      { from: 18.9, level: "good" },
    ]);
  });

  it("its other macros are judged against the day's ranges scaled to its energy (his §146)", () => {
    const m = mealL0(
      item("meal", { lines: [line("Pollo", "100", { kcal: "110", protein: "23" })] }),
      week,
      new Map(),
      75.6,
    )!;
    const k = 110 / week.kcal!;
    const day = carbsRange({ weightKg: 75.6, kcal: week.kcal! }).zones;
    expect(m.macros[1]!.zones).toEqual(day.map((z) => ({ ...z, from: z.from * k })));
  });

  it("FD-55: with its portion a pasto's macros are judged with its ruolo's other pasti (Q-73)", () => {
    const meal = item("meal", {
      lines: [line("Pollo", "100", { kcal: "110", protein: "23" })],
    });
    const zones = [
      { from: 0, level: "bad" as const },
      { from: 300, level: "fair" as const },
      { from: 425, level: "good" as const },
      { from: 575, level: "fair" as const },
      { from: 700, level: "bad" as const },
    ];
    const range = {
      unit: "g",
      source: "x",
      zones: [{ from: 0, level: "good" as const }],
    };
    const portion = {
      usual: 0.25,
      learnt: true,
      centre: 500,
      moved: [],
      ranges: {
        kcal: { unit: "kcal", source: "x", zones },
        protein: range,
        carbs: range,
        fat: range,
        fibre: range,
      },
    };
    const alone = { kcal: 110, protein: 23, carbs: 0, fat: 0, fibre: 0 };
    const m = mealL0(meal, week, new Map(), 75.6, null, { portion, got: alone })!;
    // Q-73: its ruolo holds more than this meal — the others ride on its bars, judged with it
    const ruolo = { ...alone, kcal: 510, protein: 43 };
    const two = mealL0(meal, week, new Map(), 75.6, null, { portion, got: ruolo })!;
    // the kcal keeps the day's target and no verdict until the band on top says whose it is (W-17)
    expect(two.kcal).toEqual({ v: 110, t: week.kcal });
    expect(m.kcal).toEqual({ v: 110, t: week.kcal });
    expect(two.macros[0]).toMatchObject({ v: 23, others: 20 });
    expect(two.macros[1]!.others).toBeUndefined();
    expect(mealL0(meal, week, new Map(), 75.6)!.kcal).toEqual({ v: 110, t: week.kcal });
  });

  it("FD-65 «Composti»: caffeine against 400 mg, creatine against 3 g, taurine against 3 g", () => {
    const d = presentDay(
      day([
        item("meal", {
          lines: [
            { ...line("Capsula", "7.2", { kcal: "0" }), itemId: "coffee" },
            { ...line("Creatina", "3.4", { kcal: "0" }), itemId: "creatine" },
            { ...line("Energy drink", "250", { kcal: "45" }), itemId: "energy" },
          ],
        }),
      ]),
      week,
      new Map([
        ["coffee", { caffeine: "1389" }],
        ["creatine", { creatine: "100" }],
        ["energy", { caffeine: "32", taurine: "400" }],
      ]),
    )!;
    const other = d.nutrients.micros!.groups.find((g) => g.name === "Composti")!;
    expect(other.items.map((i) => [i.name, Math.round(i.v), i.t])).toEqual([
      ["Caffeina", 180, 400],
      ["Creatina", 3, 3],
      ["Taurina", 1000, 3000],
    ]);
    expect(other.items[2]!.zones!.map((z) => [Math.round(z.from), z.level])).toEqual([
      [0, "good"],
      [3000, "bad"],
    ]);
    expect(other.items[0]!.zones!.map((z) => z.level)).toEqual(["good", "bad", "danger"]);
  });

  it("a meal's leucine, estimated from its protein's quality", () => {
    const m = mealL0(
      item("meal", {
        lines: [
          { ...line("Skyr", "250", { kcal: "63", protein: "11" }), itemId: "skyr" },
        ],
      }),
      week,
      new Map([["skyr", { protein_high: "1" }]]),
      75.6,
    )!;
    // 27.5 g of high-quality protein × 9 % ≈ 2.5 g.
    expect(m.macros[0]!.extras![0]!.t).toBe(
      "leucina " + F.approx(2.475, "g") + " (stima, 2,5 g ideale)",
    );
    expect(m.macros[0]!.extras![0]!.state).toBe("good");
  });

  it("zones the kinds a guideline speaks of, and only those", () => {
    const d = presentDay(
      day([
        item("meal", {
          lines: [{ ...line("Olio", "20", { kcal: "900", fat: "100" }), itemId: "oil" }],
        }),
      ]),
      week,
      new Map([
        ["oil", { fat_mufa: "0.7", fat_pufa6: "0.1", fat_n3: "0.01", fat_sfa: "0.14" }],
      ]),
      null,
      75.6,
    )!;
    const fat = d.nutrients.macros.find((m) => m.key === "fat")!;
    expect(Object.keys(fat.partZones!).sort()).toEqual(["n3", "pufa6", "sfa", "trans"]);
    expect(d.nutrients.macros.find((m) => m.key === "protein")!.partZones).toEqual({});
  });
});

describe("a meal's window (L2)", () => {
  const cod = {
    ...line("Merluzzo", "200", { kcal: "80", protein: "17.7", fat: "0.7" }),
    itemId: "cod",
  };
  const pasta = {
    ...line("Pasta", "80", {
      kcal: "359",
      protein: "13",
      carbs: "71",
      fat: "1.5",
      fibre: "3",
    }),
    itemId: "pasta",
  };
  const est = new Map([
    ["cod", { protein_high: "1", fat_n3: "0.4", fat_sfa: "0.3", fat_mufa: "0.3" }],
    [
      "pasta",
      {
        protein_low: "1",
        carbs_refined: "0.97",
        carbs_free: "0.03",
        fat_pufa6: "1",
        fibre_insoluble: "1",
      },
    ],
  ]);
  const meal = item("meal", { lines: [cod, pasta] });

  it("its foods, each with its grams per macro and kind, and its kcal in the chip", () => {
    const m = mealL0(meal, week, est)!;
    expect(
      m.foods!.map((f) => [f.key, f.amount.replace(/ /g, " "), Math.round(f.kcal)]),
    ).toEqual([
      ["Merluzzo", "200 g · 160 kcal", 160],
      ["Pasta", "80 g · 287 kcal", 287],
    ]);
    expect(m.foods![0]!.macros.protein).toEqual({ high: 35.4 });
    // Without estimates the kinds are unknown: one piece per macro.
    expect(mealL0(meal, week)!.foods![1]!.macros.carbs).toEqual({ all: 56.8 });
  });

  it("notes: the carbs' glycaemic load and free sugars, where the omega-3 came from", () => {
    const m = mealL0(meal, week, est)!;
    const carbs = m.macros[1]!.extras!.map((x) => [x.t.replace(/ /g, " "), x.state]);
    // 55.1 g refined × 70 % + 1.7 g free × 65 % ≈ 39.7: high.
    expect(carbs).toEqual([
      ["carico glicemico ≈ 40 (stima)", "bad"],
      ["zuccheri liberi 1,7 g", undefined],
    ]);
    expect(m.macros[2]!.extras![0]!.t.replace(/ /g, " ")).toBe(
      "omega-3 0,6 g, per lo più da Merluzzo",
    );
  });

  it("warns when inulin is most of the fibre", () => {
    const inulin = {
      ...line("Inulina", "8", { kcal: "200", carbs: "5", fibre: "90" }),
      itemId: "in",
    };
    const m = mealL0(
      item("meal", { lines: [inulin] }),
      week,
      new Map([["in", { fibre_inulin: "1" }]]),
    )!;
    expect(m.macros[3]!.extras![0]!.state).toBe("warn");
  });

  it("its micros counted against the day's need, as the Elenco counts them (Q-192)", () => {
    const m = mealL0(meal, week, new Map([["cod", { k: "300" }]]), null, [
      { micro: "k", value: 3500, unit: "mg", kind: "AI" } as never,
    ])!;
    // 600 of 3.500 mg of potassium: 0 of 1 covered, the Library's own words (one truth)
    expect(m.micros!.summary).toBe("0 su 1 coperti · stime");
    const k = m.micros!.groups[0]!.items.find((i) => i.name === "Potassio")!;
    // the pasta carries no potassium: 600 mg is the cod's alone, a floor (Q-283 (a))
    expect(k).toEqual({
      key: "k",
      name: "Potassio",
      v: 600,
      t: 3500,
      unit: "mg",
      atLeast: true,
    });
  });

  it("a micro some righe's cibi lack is a floor (Q-283 (a)): a stima carries none", () => {
    const estimate = {
      ...line("Tarallini", "100", { kcal: "450", protein: "9", carbs: "54", fat: "21" }),
      itemId: null,
    };
    const both = item("meal", { lines: [...meal.lines, estimate] });
    const m = mealL0(both, week, new Map([["cod", { k: "300" }]]), null, [
      { micro: "k", value: 3500, unit: "mg", kind: "AI" } as never,
    ])!;
    expect(m.micros!.groups[0]!.items.find((i) => i.name === "Potassio")).toMatchObject({
      atLeast: true,
    });
  });
});

describe("mealLimits (FD-33, his §183): a meal's limits against the day's", () => {
  const targets = {
    kcal: 2000,
    sugars: 50,
    saturatedFat: 22,
    salt: 5,
  } as unknown as Parameters<typeof mealLimits>[2];
  it("free sugars from the kinds when known, saturated fat, salt", () => {
    const v = (f: string) => ({ sugars: 30, saturatedFat: 10, salt: 2 })[f] ?? 0;
    const l = mealLimits(v, 8, targets);
    expect(l.map((x) => [x.key, x.v, x.t])).toEqual([
      ["sugars", 8, 50],
      ["sat", 10, 22],
      ["salt", 2, 5],
    ]);
    expect(mealLimits(v, null, targets)[0]!.v).toBe(30);
  });
  it("none without the day's kcal", () => {
    expect(mealLimits(() => 1, null, null)).toEqual([]);
  });
});

describe("a stima among the day's pasti (FD-06, W-56)", () => {
  const targets = [
    { micro: "vitC", value: 80, unit: "mg", kind: "PRI" },
    { micro: "fe", value: 11, unit: "mg", kind: "PRI" },
  ] as never;
  const estimates = new Map([["cod", { vitC: "10", fe: "2" }]]);
  const cod = item("meal", {
    lines: [{ ...line("Merluzzo", "100", { kcal: "80", protein: "18" }), itemId: "cod" }],
  });
  const mealEstimate = (values: Record<string, string>) =>
    item("meal", {
      values: { estimated: true },
      lines: [{ ...line("Panino", "100", values), itemId: null }],
    });
  const micro = (n: ReturnType<typeof mealL0>, k: string) =>
    n!.micros!.groups.flatMap((g) => g.items).find((i) => i.key === k);
  const all = { kcal: "600", protein: "20", carbs: "70", fat: "25" };

  it("the day's micros it does not say are floors; the ones it says are summed", () => {
    const of = (d: ReturnType<typeof day>) =>
      presentDay(d, week, estimates, targets)!.nutrients;
    const d = of(day([cod, mealEstimate({ ...all, vitC: "30" })]));
    expect(micro(d, "vitC")).toMatchObject({ v: 40 });
    expect(micro(d, "vitC")!.atLeast).toBeUndefined();
    expect(micro(d, "fe")).toMatchObject({ v: 2, atLeast: true });
    // a day of cibi alone is as before
    expect(micro(of(day([cod])), "fe")!.atLeast).toBeUndefined();
  });
  it("its own box asks every micro, «—» while unknown, with no cibo on the day too", () => {
    const d = mealL0(
      mealEstimate({ ...all, vitC: "30" }),
      week,
      new Map(),
      null,
      targets,
    );
    expect(micro(d, "vitC")).toMatchObject({ v: 30 });
    expect(micro(d, "vitC")!.unknown).toBeUndefined();
    expect(micro(d, "fe")).toMatchObject({ unknown: true });
  });
  it("its sugars are its label's until the free ones are typed", () => {
    const sugars = (v: Record<string, string>) =>
      mealL0(mealEstimate({ ...all, ...v }), week, estimates)!.limits!.find(
        (l) => l.key === "sugars",
      )!;
    expect(sugars({ sugars: "12" })).toMatchObject({ v: 12 });
    expect(sugars({ sugars: "12", carbs_free: "5" })).toMatchObject({
      v: 5,
      name: "Zuccheri liberi",
    });
  });
});
