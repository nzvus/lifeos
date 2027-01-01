import { F } from "@lifeos/kit";
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item, line as food } from "@lifeos/core/day/test-day";
import { caffeineLeft } from "@lifeos/core/food/compounds";
import { details, estimateWaits } from "./details";
import { caffeineDoses, withCompounds, type CompoundContext } from "./compounds";
import { present } from "./present";

/** F joins numbers and units with a no-break space; the tests read plain ones. */
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, " "));
const line = (name: string, itemId: string, quantity: string, kcal: string) =>
  food(name, quantity, { kcal }, { itemId });
const set = (reps: number, kg: string, warmup = false) =>
  ({ reps, loadKg: kg, warmup, durationS: null, done: true }) as DayItem["sets"][number];

describe("a voce's status is its shape, never a word (VIS-22)", () => {
  it("a previsto or saltato pasto adds no «previsto» / «saltato» tile", () => {
    for (const status of ["planned", "skipped"] as const)
      expect(details(item("meal", { status })).foot).toBe("");
  });
});

describe("what an open box shows", () => {
  it("the saved meal it is of, one of its dish's ricette or not; none on a kind never eaten", () => {
    const it$ = { id: "w1", name: "Con le noci" } as DayItem["item"];
    expect(details(item("meal", { item: it$ })).way).toBe("w1");
    expect(details(item("meal")).way).toBeUndefined();
    expect(details(item("trip", { item: it$ })).way).toBeUndefined();
  });
  it("what every voce has, each apart for its own tile (OBJ-79, VIS-111, PAT-108)", () => {
    const d = details(
      item("steps", {
        values: { steps: "8000" },
        source: "device",
        confidence: "0.8",
        note: "in montagna",
      }),
    );
    expect(plain(d.voce)).toEqual({
      note: "in montagna",
      estimate: "80 %",
      origin: "da un dispositivo",
    });
  });

  it("an origine that says nothing gets no tile: typed, and v1's «importato»", () => {
    expect(details(item("steps", { source: "typed" })).voce).toEqual({});
    expect(details(item("steps", { source: "import" })).voce).toEqual({});
  });

  it("foods of a blocco say no origine: their «Ripeti» key does (PL-44)", () => {
    const of = (blockId: string | null) =>
      details(item("meal", { source: "template", blockId })).voce.origin;
    expect([of("b1"), of(null)]).toEqual([undefined, "da una scheda"]);
    // a peso its repeat wrote is from no scheda (W-283)
    const kg = item("weigh_in", { source: "template", blockId: "b1" });
    expect(details(kg).voce).toEqual({});
  });

  it("no «Orario» line: the rail says a voce's time (rule 3)", () => {
    const start = new Date("2026-11-10T07:10:00Z");
    const end = new Date("2026-11-10T07:40:00Z");
    const d = details(item("trip", { start, end, minute: 430 }));
    expect(d.lines.map((l) => l.label)).not.toContain("Orario");
  });

  it("a count's tile takes the dot of the thousands, a weight's does not (door-7)", () => {
    const whole = (d: ReturnType<typeof details>) =>
      d.stats.filter((x) => x.whole).map((x) => x.key);
    expect(whole(details(item("steps", { values: { steps: "8000" } })))).toContain(
      "steps",
    );
    expect(whole(details(item("weigh_in", { values: { weightKg: "75.6" } })))).toEqual(
      [],
    );
  });

  it("a weigh-in: every field it asks a tile, in its order, an empty one «—» (Q-387 (a))", () => {
    const d = details(item("weigh_in", { values: { weightKg: "75.6", fasted: true } }));
    // The weight is the box's own number: first, with its number — open, its tile is where
    // he changes it (R7, his §311); then the type's fields in order, set or not.
    expect(d.stats.map((x) => [x.key, x.value])).toEqual([
      ["weightKg", F.num(75.6, "kg")],
      ["bodyFatPct", "—"],
      ["waistCm", "—"],
      ["hipCm", "—"],
      ["neckCm", "—"],
      ["abdomenCm", "—"],
      ["fasted", "sì"],
      ["afterToilet", "—"],
      ["afterTraining", "—"],
    ]);
    const by = (k: string) => d.stats.find((x) => x.key === k)!;
    expect(by("weightKg").num).toBe(75.6);
    // an empty number is typed where it is, starting empty
    expect(Number.isNaN(by("waistCm").num)).toBe(true);
    // a yes/no changes on its tap (W-124); not set, «—» first (Q-387 (a))
    expect(plain(by("fasted").choice)).toEqual({
      value: "true",
      options: [
        { value: "true", label: "sì" },
        { value: "false", label: "no" },
      ],
      bool: true,
    });
    expect(by("afterToilet").choice).toMatchObject({
      value: "",
      unset: true,
      bool: true,
    });
    // its drawing behind, its family's colour; fainter when «no» or not set (W-125 A)
    expect(by("fasted").drawn).toEqual({ field: "fasted", fam: "food", quiet: false });
    expect(by("afterTraining").drawn).toEqual({
      field: "afterTraining",
      fam: "train",
      quiet: true,
    });
  });

  it("a voce with its own pieces gets no empty tiles: a sessione, a movimento", () => {
    expect(details(item("session", {})).stats.filter((x) => x.value === "—")).toEqual([]);
  });

  it("a session: each exercise with its working sets, warm-ups left out", () => {
    const ex = item("session_exercise", {
      item: { id: "e", name: "Panca", drawing: {} },
      sets: [set(8, "30", true), set(9, "60"), set(9, "60"), set(7, "55")],
    });
    const d = details(item("session", { children: [ex] }));
    expect(plain(d.lines)).toEqual([
      { label: "Panca", value: "9, 9 × 60 kg · 7 × 55 kg" },
    ]);
  });

  it("a meal: its foods with amounts and kcal; an estimate and a note in the foot", () => {
    const d = details(
      item("meal", {
        lines: [line("Gnocchi", "g", "300", "150")],
        confidence: "0.6",
        note: "al ristorante",
      }),
    );
    expect(plain(d.lines[0])).toEqual({
      label: "Gnocchi",
      // the food open in the Library, from its tile (his §241 (g), §369; PAT-105)
      href: "/cibo/elenco?vista=cibi&apri=g",
      value: "300 g · 450 kcal",
      // typed in place on the timeline (his §261): its line, the amount as shown, its unit
      // and its food, brand and pack: the «marca · confezione» drop-down (Q-238 (a))
      edit: {
        id: d.lines[0]!.edit!.id,
        amount: 300,
        unit: "g",
        servings: 1,
        item: "g",
        product: null,
        pack: null,
      },
    });
    expect(plain(d.foot)).toBe("stima (affidabilità 60 %) · al ristorante");
  });

  it("a line of 0,25 g opens on 0,25, as stored, never 0,3 (W-279)", () => {
    const d = details(item("meal", { lines: [line("Zafferano", "g", "0.25", "310")] }));
    expect(d.lines[0]!.edit!.amount).toBe(0.25);
  });

  it("a meal's cost: each line's, the meal's as a tile, «senza prezzo» only beside a priced one", () => {
    const priced = {
      ...line("Avena", "g", "80", "370"),
      values: { kcal: "370", cents: "13" },
    };
    const d = details(item("meal", { lines: [priced, line("Burro", "g", "10", "740")] }));
    expect(plain(d.lines.map((l) => l.value))).toEqual([
      "80 g · 296 kcal · ≈ 0,10 €",
      "10 g · 74 kcal · senza prezzo",
    ]);
    expect(plain(d.stats.find((x) => x.label === "Costo"))).toEqual({
      key: "cost",
      label: "Costo",
      value: "≈ 0,10 €",
    });
  });

  it("leaves a meal's foods out when its window lists them (L2 chips)", () => {
    const meal = item("meal", { lines: [line("Gnocchi", "g", "300", "150")] });
    expect(details(meal, { foods: false }).lines).toEqual([]);
  });
});

describe("caffeine and creatine as the boards draw them", () => {
  const compounds = new Map([
    ["coffee", { caffeine: "1389" }],
    ["creatine", { creatine: "100" }],
  ]);
  const at = new Date("2026-10-15T06:33:00Z");
  const coffee = item("meal", {
    start: at,
    lines: [line("Capsula", "coffee", "7.2", "0")],
  });
  const ctx: CompoundContext = {
    compounds,
    doses: caffeineDoses([coffee], compounds),
    bed: { at: new Date("2026-10-15T21:30:00Z"), known: false },
    creatine: { stores: 0.76, trend: "up", sinceDose: 0, history: [0.7, 0.76] },
  };

  // His clock: Rome, UTC+2 on 15 Oct.
  const timeOf = (d: Date) =>
    d.toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Rome",
    });
  const capsule = (iso: string, id = "x") =>
    item("meal", {
      id,
      start: new Date(iso),
      lines: [line("Capsula", "coffee", "7.2", "0")],
    });

  it("a morning coffee says only its mg: nothing to decide at bedtime (FOOD-40, test 8.3)", () => {
    const e = withCompounds(present(coffee), coffee, { ...ctx, timeOf });
    expect(e.title).toBe("Caffè");
    expect(plain(e.value)).toBe("≈ 100 mg");
    expect(e.pills).toEqual([]);
    expect(e.meta).toBe("");
    expect(caffeineLeft(ctx.doses, ctx.bed!.at)).toBeCloseTo(100 / 2 ** 3, 0);
  });

  it("a coffee after the last-coffee time says so, at his usual bedtime (test 8.4)", () => {
    // 16:00 local, usual bed 00:28 → last coffee 15:28; ≈ 31 mg left: good, so no bed pill.
    const four = capsule("2026-10-15T14:00:00Z");
    const usual = {
      ...ctx,
      timeOf,
      doses: caffeineDoses([four], compounds),
      bed: { at: new Date("2026-10-15T22:28:00Z"), known: false, usual: true },
    };
    expect(plain(withCompounds(present(four), four, usual).pills)).toEqual([
      { t: "dopo le 15:28: tocca il sonno", state: "warn" },
    ]);
  });

  it("two late coffees: bad at bedtime, said with when; five a day: over 400 (test 8.5)", () => {
    const late = capsule("2026-10-15T19:00:00Z");
    const two = {
      ...ctx,
      timeOf,
      doses: caffeineDoses([late, { ...late, id: "l2" }], compounds),
    };
    const e = withCompounds(present(late), late, two);
    expect(plain(e.pills)).toEqual([
      { t: "alle 23:30: pessimo", state: "bad" },
      { t: "dopo le 14:30: tocca il sonno", state: "warn" },
    ]);
    expect(plain(e.meta)).toBe("ne restano ≈ 141 mg");
    const five = [0, 1, 2, 3, 4].map((n) =>
      capsule("2026-10-15T0" + (5 + n) + ":00:00Z", "c" + n),
    );
    const many = { ...ctx, timeOf, doses: caffeineDoses(five, compounds) };
    expect(plain(withCompounds(present(five[0]!), five[0]!, many).pills)).toContainEqual({
      t: "oggi ≈ 500 mg: oltre 400",
      state: "bad",
    });
  });

  it("creatine alone is a supplement with its days; inside a meal, a pill", () => {
    const alone = item("meal", { lines: [line("Creatina", "creatine", "3.4", "0")] });
    const e = withCompounds(present(alone), alone, ctx);
    expect(plain([e.title, e.value, e.meta])).toEqual([
      "Creatina",
      "3,4 g",
      "integratore · scorte ≈ 76 % · in aumento",
    ]);
    const meal = item("meal", {
      lines: [
        line("Creatina", "creatine", "3.4", "0"),
        line("Riso", "rice", "100", "350"),
      ],
    });
    expect(plain(withCompounds(present(meal), meal, ctx).pills)).toContainEqual({
      t: "creatina 3,4 g",
    });
  });
});

describe("a pasto «stima» typed in its box (FD-92, Q-277 (a))", () => {
  const estimate = (values: Record<string, string>) =>
    item("meal", {
      values: { estimated: true },
      confidence: "0.60",
      lines: [{ ...line("30 Tarallini", "", "100", "0"), itemId: null, values }],
    });
  it("its label numbers are tiles, «—» while unknown, kcal first; it waits until all four", () => {
    const fresh = estimate({});
    expect(plain(details(fresh).stats).map((x) => [x.key, x.value])).toEqual([
      ["stima:kcal", "—"],
      ["stima:protein", "—"],
      ["stima:carbs", "—"],
      ["stima:fat", "—"],
    ]);
    expect(Number.isNaN(details(fresh).stats[0]!.num)).toBe(true);
    expect(estimateWaits(fresh)).toBe(true);
    expect(estimateWaits(estimate({ kcal: "450", protein: "9", carbs: "54" }))).toBe(
      true,
    );
    expect(
      estimateWaits(estimate({ kcal: "450", protein: "9", carbs: "54", fat: "21" })),
    ).toBe(false);
  });
  it("its tiles say the total of its porzioni, as its head does (estimates-3)", () => {
    const two = estimate({ kcal: "300" });
    two.values["servings"] = "2.0000";
    expect(details(two).stats.find((x) => x.key === "stima:kcal")).toMatchObject({
      value: F.num(600, "kcal"),
      num: 600,
    });
    expect(present(two).value).toBe("600");
  });
  it("its head says its kcal or nothing, never the riga's placeholder «100 g»", () => {
    expect(present(estimate({})).value).toBe("");
    expect(present(estimate({ kcal: "450" })).value).toBe("450");
  });
  it("a stima's riga reads its kcal, never «stima», its amount not typed, even beside a cibo (the user's 24 Dec)", () => {
    const mixed = item("meal", {
      values: { estimated: true },
      lines: [
        { ...line("30 Tarallini", "", "100", "450"), itemId: null },
        line("Noci", "n", "15", "650"),
      ],
    });
    const [s0, n0] = details(mixed).lines;
    expect(plain(s0!.value)).toBe("450 kcal");
    // not typed yet: unknown, never 0 (FD-06)
    const bare = item("meal", {
      values: { estimated: true },
      lines: [{ ...line("30 Tarallini", "", "100", "0"), itemId: null, values: {} }],
    });
    expect(details(bare).lines[0]!.value).toBe("—");
    expect(s0!.edit?.mealEstimate).toBe(true);
    expect(n0!.edit?.mealEstimate).toBeUndefined();
    expect(estimateWaits(mixed)).toBe(false);
  });
  it("a pasto of cibi is no stima", () => {
    expect(estimateWaits(item("meal", { lines: [line("Noci", "n", "15", "650")] }))).toBe(
      false,
    );
  });
});

describe("W-122: no voce has a page from the day; a sessione keeps its gym mode", () => {
  it("every kind: no `/voce/` link (its box draws none, PlanBox, his §130)", () => {
    for (const k of [
      "water",
      "weigh_in",
      "steps",
      "sleep",
      "nap",
      "meal",
      "chore",
      "movement",
    ])
      expect(present(item(k)).href, k).toBeUndefined();
    expect(present(item("chore", { note: "Lavatrice" })).href).toBeUndefined();
  });
  it("a sessione: its gym mode, for its rail key", () => {
    expect(present(item("session", { id: "x" })).href).toBe("/corpo/sessione/x");
  });
});

it("kcal of a stima or a session, and minutes, take the dot of the thousands (door-7)", () => {
  const grouped = (d: ReturnType<typeof details>) =>
    d.stats.filter((x) => x.grouped).map((x) => x.key);
  const estimate = item("meal", {
    values: { estimated: true },
    lines: [{ ...line("Pizza", "", "100", "0"), itemId: null, values: {} }],
  });
  expect(grouped(details(estimate))).toEqual(["stima:kcal"]);
  expect(grouped(details(item("weigh_in", { values: { weightKg: "75.6" } })))).toEqual(
    [],
  );
});
