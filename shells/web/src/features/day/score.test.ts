import { describe, expect, it } from "vitest";
import { F } from "@lifeos/kit";
import type { DayItem, FoodTargets } from "@lifeos/core/day";
import { item, line } from "@lifeos/core/day/test-day";
import { microTargets } from "@lifeos/core/engines/targets";
import {
  foodScore,
  lineScores,
  mealScore,
  nightOf,
  nightWordsOf,
  sleepOfDay,
  sleepScore,
  waterBox,
  waterGrown,
  weighGrown,
  sleepGrown,
  weighScore,
  type ScoreContext,
} from "./score";
import { sleepRowsOf } from "@lifeos/app/day/water";
import { weightTrend } from "./weight-trend";
import { valueRefOf } from "@lifeos/core/food/value-ref";
import { addDays } from "@lifeos/core/engines/time";

const meal = (lines: DayItem["lines"]): DayItem =>
  item("meal", { subcategory: "lunch", lines });
const targets: FoodTargets = {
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
const broccoli = {
  id: "b",
  name: "Broccoli",
  itemId: "f1",
  productId: null,
  quantity: "300",
  unit: "g",
  values: {
    kcal: "34",
    protein: "2.8",
    fibre: "2.6",
    fat: "0.4",
    carbs: "6.6",
    saturatedFat: "0.04",
    salt: "0.08",
  },
};
const est = new Map([
  [
    "f1",
    {
      k: "316",
      ca: "47",
      fe: "0.7",
      mg: "21",
      vitA: "31",
      vitC: "89",
      vitD: "0",
      folate: "63",
      protein_medium: "1",
      carbs_free: "0",
      carbs_intrinsic: "1",
      fat_n3: "0.02",
      fat_sfa: "0.04",
    },
  ],
]);

// Q-184 (a), VIS-43: each ingredient row its food's score, the Library's own number for it
describe("lineScores (Q-184 (a))", () => {
  const micros = microTargets({ sex: "male", age: 24 });
  it("each line its cibo's voto per 100 kcal, by line id — the same as foodScore", () => {
    const m = meal([broccoli]);
    const out = lineScores(m, est, targets, micros);
    expect(out["b"]?.value).toBe(
      foodScore(broccoli.values, est.get("f1"), targets, micros)!.value,
    );
  });
  it("no targets, no voto: the line is left out (PRD-22)", () => {
    expect(lineScores(meal([broccoli]), est, null, micros)).toEqual({});
  });
});

describe("a food's score, per 100 kcal (meal-score.md §8)", () => {
  const micros = microTargets({ sex: "male", age: 24 });
  it("broccoli scores high on 100 kcal of it, whatever the grams", () => {
    const s = foodScore(broccoli.values, est.get("f1"), targets, micros)!;
    expect(s.value).toBeGreaterThanOrEqual(90);
  });
  it("bread, poor in micros for its energy, scores low (the dossier's 12)", () => {
    const bread = {
      kcal: "270",
      protein: "9",
      carbs: "52",
      fibre: "3",
      fat: "3",
      saturatedFat: "0.5",
      salt: "1.4",
    };
    const breadEst = {
      k: "110",
      ca: "20",
      fe: "1",
      mg: "25",
      vitA: "0",
      vitC: "0",
      vitD: "0",
      folate: "30",
      protein_medium: "1",
      carbs_free: "0",
      carbs_refined: "1",
      fat_n3: "0.05",
      fat_sfa: "0.5",
    };
    const s = foodScore(bread, breadEst, targets, micros)!;
    expect(s.value).toBeLessThan(50);
    expect(s.parts.find((p) => p.name === "densità di nutrienti")!.score).toBeLessThan(
      0.3,
    );
  });
  it("none for water or coffee, nor without the day's targets", () => {
    expect(foodScore({ kcal: "2" }, undefined, targets, micros)).toBeUndefined();
    // A cake without its micros: density unknown, the limits alone would say 100.
    const cake = {
      kcal: "480",
      protein: "7",
      carbs: "55",
      fat: "25",
      saturatedFat: "8",
      salt: "0.3",
    };
    expect(foodScore(cake, undefined, targets, micros)).toBeUndefined();
    // Basil is eaten by the gram: its 100 kcal would be 435 g.
    expect(
      foodScore(broccoli.values, est.get("f1"), targets, micros, "herbs"),
    ).toBeUndefined();
    expect(foodScore(broccoli.values, est.get("f1"), null, micros)).toBeUndefined();
  });
});

describe("a meal's score on the day", () => {
  it("parts in words with their weights; the parts that cannot be computed named", () => {
    const s = mealScore(
      meal([broccoli]),
      targets,
      est,
      microTargets({ sex: "male", age: 24 }),
    )!;
    expect(s.parts.map((p) => p.name)).toEqual([
      "densità di nutrienti",
      "limiti",
      "qualità dei carboidrati",
      "sazietà",
    ]);
    expect(s.missing).toEqual([
      "valore (manca il prezzo)",
      "porzione (conta nel giorno)",
      "qualità dei grassi (pochi dati)",
      "varietà (pochi dati)",
    ]);
    expect(s.how).toBe("/oggi/andamento/come-valutiamo?modello=food");
    expect(s.value).toBeGreaterThanOrEqual(70);
    expect(s.parts.reduce((a, p) => a + p.weight, 0)).toBeCloseTo(1, 10);
  });

  it("names the limit that decided it", () => {
    const salty = { ...broccoli, values: { ...broccoli.values, salt: "2" } };
    const s = mealScore(
      meal([salty]),
      targets,
      est,
      microTargets({ sex: "male", age: 24 }),
    )!;
    expect(s.parts.find((p) => p.name.startsWith("limiti"))!.name).toBe("limiti · sale");
  });

  it("each criterion carries each line's share of its input, by the line's id (MOD-61)", () => {
    const two = meal([broccoli, { ...broccoli, id: "l2", quantity: "300" }]);
    const s = mealScore(two, targets, est, microTargets({ sex: "male", age: 24 }))!;
    for (const p of s.parts.filter((x) => x.split)) {
      const sum = Object.values(p.split!).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 9);
      expect(Object.keys(p.split!)).toEqual([broccoli.id, "l2"]);
    }
    expect(s.parts.some((p) => p.split)).toBe(true);
  });

  it("one line alone: nothing to split", () => {
    const s = mealScore(
      meal([broccoli]),
      targets,
      est,
      microTargets({ sex: "male", age: 24 }),
    )!;
    expect(s.parts.every((p) => !p.split)).toBe(true);
  });

  it("none without the day's targets, nor for a coffee", () => {
    expect(mealScore(meal([broccoli]), null, est, null)).toBeUndefined();
    expect(
      mealScore(
        meal([{ ...broccoli, quantity: "5", values: { kcal: "2" } }]),
        targets,
        est,
        null,
      ),
    ).toBeUndefined();
  });
});

// The developer's 23 October (Europe/Rome, UTC+2).
const clock = { timeZone: "Europe/Rome", boundaryMin: 0 };
const at = (iso: string) => new Date(iso);
const night = item("sleep", {
  start: at("2026-10-22T22:30:00Z"),
  end: at("2026-10-23T06:00:00Z"),
  minute: 8 * 60,
  values: { quality: "4" },
});
const weighIn = (values: DayItem["values"], minute = 8 * 60 + 23) =>
  item("weigh_in", { minute, values: { weightKg: "76.2", ...values } });
const ctx: ScoreContext = {
  date: "2026-10-23",
  clock,
  weighings: [
    { day: "2026-10-14", kg: 75.5 },
    { day: "2026-10-15", kg: 75.6 },
    { day: "2026-10-16", kg: 75.3 },
    { day: "2026-10-18", kg: 76 },
    { day: "2026-10-19", kg: 77 },
    { day: "2026-10-20", kg: 76 },
    { day: "2026-10-21", kg: 75.4 },
    { day: "2026-10-22", kg: 77.3 },
    { day: "2026-10-23", kg: 76.2 },
  ],
  weightGoal: { value: 72.3, since: "2026-10-12", by: "2026-12-20" },
  nights: [
    ["2026-10-20", "2026-10-19T22:12:00Z", "2026-10-20T03:17:00Z"],
    ["2026-10-21", "2026-10-20T20:50:00Z", "2026-10-21T04:10:00Z"],
    ["2026-10-22", "2026-10-21T21:00:00Z", "2026-10-22T04:15:00Z"],
  ].map(([day, s, e]) => ({ day: day!, start: at(s!), end: at(e!) })),
  sex: "male",
  foods: new Map(),
  now: 14 * 60,
};

describe("a weigh-in's score", () => {
  it("fasted, after the toilet, at 08:23: reliable; gaining against a loss goal: no pace", () => {
    const w = weighIn({ fasted: true, afterToilet: true, afterTraining: false });
    const s = weighScore(w, [night, w], ctx)!;
    const part = (n: string) => s.parts.find((p) => p.name === n)!.score;
    expect(part("pesata affidabile")).toBe(1);
    expect(part("costanza delle pesate")).toBe(1);
    expect(part("ritmo vs obiettivo")).toBe(0);
    expect(s.value).toBe(60);
  });

  it("not fasted after a meal: less reliable; without a goal the pace is named missing", () => {
    const breakfast = { ...meal([broccoli]), minute: 7 * 60 };
    const w = weighIn({ fasted: false });
    const s = weighScore(w, [breakfast, w], { ...ctx, weightGoal: null })!;
    expect(s.parts.find((p) => p.name === "pesata affidabile")!.score).toBeCloseTo(0.38);
    expect(s.missing).toEqual(["ritmo (mancano i dati)"]);
  });

  it("none for a planned weigh-in", () => {
    const w = { ...weighIn({}), status: "planned" as const };
    expect(weighScore(w, [w], ctx)).toBeUndefined();
  });
});

describe("a night's score", () => {
  it("7.5 h, later than the nights before, quality 4 and energy 3", () => {
    const checkin = item("checkin", { values: { energy: "3" } });
    const s = sleepScore(night, [night, checkin], ctx)!;
    const part = (n: string) => s.parts.find((p) => p.name === n)!.score;
    expect(part("durata vs bisogno")).toBe(1);
    // Bed 00:30 against ≈ 23:21, wake 08:00 against ≈ 05:54: a gap of 1 h 37.
    expect(part("regolarità")).toBeCloseTo(0.25, 1);
    expect(part("come ti senti")).toBeCloseTo(0.625);
  });

  it("R-298 (3): his usual regularity as a bracket, only from four scored nights (MOD-43, PRD-22)", () => {
    const reg = (s: ReturnType<typeof sleepScore>) =>
      s!.parts.find((p) => p.name === "regolarità") as {
        refBand?: readonly [number, number];
      };
    expect(reg(sleepScore(night, [night], ctx)).refBand).toBeUndefined();
    // Twelve nights before, bed drifting by 20 minutes: each judged against its own week.
    const nights = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 9, 10 + i));
      const day = d.toISOString().slice(0, 10);
      const bed = new Date(d.getTime() - (2 + (i % 3) / 3) * 3600_000);
      return { day, start: bed, end: new Date(d.getTime() + 4 * 3600_000) };
    });
    const band = reg(sleepScore(night, [night], { ...ctx, nights })).refBand!;
    expect(band[0]).toBeLessThanOrEqual(band[1]);
    expect(band[0]).toBeGreaterThanOrEqual(0);
    expect(band[1]).toBeLessThanOrEqual(1);
  });

  it("regularity named missing with fewer than three nights before", () => {
    const s = sleepScore(night, [night], { ...ctx, nights: ctx.nights!.slice(1) })!;
    expect(s.missing).toEqual([
      "regolarità (mancano i dati)",
      "continuità (mancano i dati)",
    ]);
  });

  it("a broken night is one night: the hours of both pieces, the time awake scored", () => {
    // 22:30 → 01:00 and 01:50 → 08:00 local: 2 h 30 + 6 h 10 = 8 h 40 asleep, 50 min awake.
    const a = item("sleep", {
      start: at("2026-10-22T20:30:00Z"),
      end: at("2026-10-22T23:00:00Z"),
    });
    const b = item("sleep", {
      start: at("2026-10-22T23:50:00Z"),
      end: at("2026-10-23T06:00:00Z"),
    });
    const c = { ...ctx, nights: [] };
    const s = sleepScore(b, [a, b], c)!;
    const part = (n: string) => s.parts.find((p) => p.name === n)!.score;
    expect(part("durata vs bisogno")).toBe(1);
    expect(part("notte senza risvegli")).toBeCloseTo(0.25);
    expect(sleepScore(a, [a, b], c)).toBeUndefined(); // one score per night, on its last piece
    expect(sleepOfDay([a, b], c).night).toMatchObject({ asleepMin: 520, awakeMin: 50 });
    expect(nightOf([a, b], c)).toBe(b);
    expect(nightWordsOf(b, [a, b], c)).toEqual({
      value: F.hm(520),
      meta: "a letto 22:30 · sveglia 08:00 · sveglio " + F.hm(50) + " (1 volta)",
    });
    expect(nightWordsOf(a, [a, b], c)).toBeNull();
  });

  it("typed and the band's (Q-657 (a), BD-44): one night scored, with the user's quality", () => {
    const text = JSON.stringify({ print: "x", whole: true, minutes: { deepMin: 60 } });
    const band = item("sleep", {
      id: "band",
      start: at("2026-10-22T22:40:00Z"),
      end: at("2026-10-23T06:10:00Z"),
      values: { bandRead: text },
    });
    const both = [night, band];
    // within half an hour: the band's times, the quality said on the typed one
    expect(nightOf(both, ctx)).toBe(band);
    expect(sleepOfDay(both, ctx).totalMin).toBe(450);
    expect(sleepScore(night, both, ctx)).toBeUndefined();
    const felt = (s: ReturnType<typeof sleepScore>) =>
      s!.parts.find((p) => p.name === "come ti senti")!.score;
    expect(felt(sleepScore(band, both, ctx))).toBe(felt(sleepScore(night, [night], ctx)));
    // apart: the typed one, and whoever draws the night can say they differ
    const far = { ...band, start: at("2026-10-22T21:00:00Z") };
    expect(nightOf([night, far], ctx)).toBe(night);
    expect(sleepRowsOf([night, far], ctx).differ).toEqual([far]);
    expect(sleepOfDay([night, far], ctx).totalMin).toBe(450);
  });

  it("a nap is described, not scored", () => {
    const nap = item("nap", {
      start: at("2026-10-23T12:00:00Z"),
      end: at("2026-10-23T12:20:00Z"),
    });
    expect(sleepScore(nap, [night, nap], ctx)).toBeUndefined();
    expect(sleepOfDay([night, nap], ctx).totalMin).toBe(450 + 20);
  });
});

describe("the day's water", () => {
  const drink = (hhmm: number, ml: string) =>
    item("water", { minute: hhmm, values: { ml } });
  it("drunk of the need, with the training's reason and the score", () => {
    const gym = item("session", {
      start: at("2026-10-23T09:00:00Z"),
      end: at("2026-10-23T10:00:00Z"),
      minute: 11 * 60,
      values: { durationMin: "60" },
    });
    const b = waterBox(
      [night, gym, drink(9 * 60, "500"), drink(12 * 60 + 30, "500")],
      ctx,
    );
    // 2,5 l + 0,7 l of sweat; 1 l drunk and, no meal logged, food's least by 14:00
    expect(b.value).toBe(F.of(1.21, 3.2, "l"));
    expect(b.pills![0]!.t).toBe(
      F.signed(0.7, "l") + " per " + F.hm(60) + " di allenamento",
    );
    expect(b.score!.parts.map((p) => p.name)).toEqual([
      "bevuta e nel cibo vs attesa a quest’ora",
      "distribuita nel giorno",
    ]);
  });

  it("a day with its food logged: one sum, the foods with no value said, 1,5 l left to drink (FD-71)", () => {
    const food = (name: string, quantity: string) =>
      line(name, quantity, {}, { itemId: name });
    const lunch = item("meal", {
      minute: 13 * 60,
      lines: [food("Zuppa", "1000"), food("Pane", "80")],
    });
    const foods = new Map([["Zuppa", { water: "90", group: "legumes" }]]);
    const at = (soup: DayItem) =>
      waterGrown([{ day: ctx.date, items: [soup, drink(9 * 60, "1000")] }], {
        ...ctx,
        foods,
      })!;
    const g = at(lunch);
    expect(g.gauge.share).toBeCloseTo(1.9 / 2.5);
    expect(g.at.say).toBe(
      `bevuti ${F.num(1, "l")} · nel cibo ${F.num(0.9, "l")} · 1 cibo senza dato`,
    );
    // on the box two numbers with their icons, the food's a floor while a value is missing
    expect(g.at.marks!.map((m) => m.value)).toEqual([F.num(1), "≥\u00a0" + F.num(0.9)]);
    const whole = at({ ...lunch, lines: [lunch.lines[0]!] });
    expect(whole.at.marks![1]!.value).toBe(F.num(0.9));
    // twice the soup holds 1,8 l: 1 l counts, so half a litre is still to drink
    const more = at({ ...lunch, values: { servings: "2" } });
    expect(more.at.value).toBe(F.num(0.5));
    expect(more.at.say).toContain(`nel cibo ${F.num(1)} di ${F.num(1.8, "l")}`);
  });

  it("without the person's sex, only what was drunk", () => {
    const b = waterBox([drink(9 * 60, "250")], { ...ctx, sex: null });
    expect(b.value).toBe(F.num(0.25, "l"));
    expect(b.score).toBeUndefined();
  });

  it("is its instrument: the tile filled to the need, grown to the week's glasses (§276, ATT-15)", () => {
    // 23 Oct 2026 is a Friday: Monday–Thursday drawn from their own days, Saturday and Sunday empty
    const day = (d: string, ml: string) => ({
      day: d,
      items: [{ ...drink(9 * 60, ml) }],
    });
    const week = [
      day("2026-10-19", "2500"),
      day("2026-10-20", "1250"),
      { day: "2026-10-23", items: [drink(9 * 60, "1000")] },
    ];
    const g = waterGrown(week, ctx)!;
    // of 2,5 l: 1 l drunk and food's least by 14:00, 7 of the 16,5 h awake (FD-71)
    const food = 0.5 * (7 / 16.5);
    expect(g.gauge.share).toBeCloseTo((1 + food) / 2.5);
    expect([g.at.name, g.at.value, g.at.unit, g.at.say]).toEqual([
      "Ne mancano",
      F.num(1.5 - food),
      "l",
      "bevuti " + F.num(1, "l") + " · nel cibo circa " + F.num(food, "l"),
    ]);
    // no food logged: the least it gives, a guess
    expect(g.at.marks![1]!.value).toBe("≈\u00a0" + F.num(food));
    const glasses = g.at.levels[0]!.panels[0]!;
    if (glasses.p !== "glasses") throw new Error("no glasses");
    expect(glasses.days.map((x) => Math.round(x.share * 100))).toEqual([
      120, 70, 0, 0, 48, 0, 0,
    ]);
    expect(waterGrown(week, { ...ctx, sex: null })).toBeNull();
    // §290: today is the Friday (not the week's last glass); the usual is the mean of the days
    // before it that hold a drink: (120 % + 70 %) / 2
    expect(glasses.days.map((x) => !!x.today)).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(glasses.usual).toBeCloseTo((1.2 + 0.7) / 2);
    expect(glasses.says!.usual).toContain("media");
    // at 14:00 part of the need is due: dashed in today's glass, between empty and full
    const plan = glasses.days[4]!.plan!;
    expect(plan).toBeGreaterThan(0);
    expect(plan).toBeLessThan(1);
  });
});

describe("a weigh-in is its instrument (§277; ATT-28/29, VIS-111)", () => {
  it("the kg's tile filled to the way to the goal, its arrow judged by where it goes", () => {
    const g = weighGrown(weighIn({ fasted: true }), ctx)!;
    // the week from 12 Oct ≈ 75,5 kg, the last week ≈ 76,2: gained, so nothing of the way done
    expect(g.gauge.share).toBe(0);
    expect([g.gauge.trend, g.gauge.trendTone]).toEqual(["up", "warn"]);
    expect([g.at.name, g.at.unit]).toEqual(["Trend", "kg"]);
    expect(g.at.say.endsWith(" kg/sett.")).toBe(true);
    const ground = g.at.levels[0]!.panels[0]!;
    if (ground.p !== "ground") throw new Error("no ground");
    expect(ground.goal).toBe(72.3);
    expect(ground.says).toMatchObject({ unit: "kg", goal: { by: "goal" } });
    // nine weigh-ins in the 28 days, each the mean of its week
    expect(ground.smooth).toHaveLength(9);
    expect(ground.smooth[0]).toBe(75.5);
  });

  it("the waist, where measured, a dashed second line with its last value (Q-241 (a))", () => {
    // the trend's own 28 days
    const days = ctx
      .weighings!.filter((w) => w.day > addDays(ctx.date, -28) && w.day <= ctx.date)
      .map((w) => w.day);
    const waist = [
      { day: days[0]!, cm: 86 },
      { day: days.at(-1)!, cm: 84.5 },
    ];
    const t = weightTrend(ctx.weighings!, ctx.weightGoal!, ctx.date, waist)!;
    const ground = t.at.levels[0]!.panels[0]!;
    if (ground.p !== "ground") throw new Error("no ground");
    expect(ground.second!.values).toHaveLength(ground.smooth.length);
    expect(ground.second!.values.filter((v) => v !== null)).toEqual([86, 84.5]);
    expect(ground.second!.label.replace(/\s/g, " ")).toBe("vita 84,5 cm");
    expect(
      weightTrend(ctx.weighings!, ctx.weightGoal!, ctx.date, waist.slice(0, 1))!.at
        .levels[0]!.panels[0],
    ).not.toHaveProperty("second");
  });

  it("on Trend (Q-250 (a)): peso with the goal a band, vita dashed, now → goal at the head", () => {
    const days = ctx
      .weighings!.filter((w) => w.day > addDays(ctx.date, -28) && w.day <= ctx.date)
      .map((w) => w.day);
    const waist = [
      { day: days[0]!, cm: 86 },
      { day: days.at(-1)!, cm: 84.5 },
    ];
    const t = weightTrend(ctx.weighings!, ctx.weightGoal!, ctx.date, waist)!;
    const tr = t.trend!;
    expect(tr.days).toEqual(days);
    expect(tr.lines.map((l) => l.key)).toEqual(["peso", "vita"]);
    expect(tr.lines[1]!.dashed).toBe(true);
    expect(tr.lines[0]!.band).toEqual([ctx.weightGoal!.value, ctx.weightGoal!.value]);
    expect(tr.head!.value).toMatch(/^\d+,\d → \d+,\d$/);
    expect(tr.head!.unit).toBe("kg");
    expect(tr.glyph).toEqual({ fam: "body", kind: "weight" });
  });

  it("without a goal it stays the box it was", () => {
    expect(weighGrown(weighIn({}), { ...ctx, weightGoal: null })).toBeNull();
  });
});

describe("a night is its instrument (§280; ATT-31…33, VIS-111)", () => {
  it("the hours' tile filled to 7 h, grown to this night's thread and the ones before it", () => {
    const g = sleepGrown(night, [night], ctx)!;
    // 00:30–08:00 in Rome: 7 h 30 of the 7 h need
    expect(g.gauge.share).toBeCloseTo(450 / 420);
    expect([g.at.name, g.at.value]).toEqual(["Notte", "00:30–08:00"]);
    expect(g.at.say.startsWith("di solito ")).toBe(true);
    const t = g.at.levels[0]!.panels[0]!;
    if (t.p !== "threads") throw new Error("no threads");
    // the three nights of the fixture before it, then this one; all inside the 18-hour window
    expect(t.nights).toHaveLength(4);
    expect(t.nights.every((x) => x.bed >= 0 && x.wake <= 18)).toBe(true);
    expect(t.usual.spread).toBe(0.5);
    // what a tap says of it counts the nights it is the mean of (PAT-115)
    expect(t.says).toEqual({ name: "Notte", usual: "la media delle 3 notti prima" });
  });

  it("a piece that is not the night's own stays a plain box", () => {
    const other = item("weigh_in", { minute: 9 * 60, values: { weightKg: "76" } });
    expect(sleepGrown(other, [night, other], ctx)).toBeNull();
  });
});

describe("«Valore per euro»'s reference, one for every place (his Q-55 (a), §325)", () => {
  const micros = microTargets({ sex: "male", age: 24 });
  // the same food at five prices: the dearer, the less value per euro
  const priced = (cents: string, id = "f1") => ({
    foodId: id,
    productId: null,
    per100: { ...broccoli.values, cents },
  });
  const five = ["100", "200", "300", "400", "500"].map((c) => priced(c));
  it("the 80th percentile of his priced cibi; none under 5", () => {
    const ref = valueRefOf(five, est, targets, micros)!;
    const one = (c: string) =>
      valueRefOf([priced(c), ...five.slice(1)], est, targets, micros);
    expect(ref).toBeGreaterThan(0);
    // ascending per euro: 500, 400, 300, 200, 100 cents → index floor(0.8 × 4) = 3 → 200 cents
    expect(
      valueRefOf([...five.slice(1), priced("200")], est, targets, micros),
    ).toBeCloseTo(ref, 10);
    expect(one("100")).toBe(ref);
    expect(valueRefOf(five.slice(1), est, targets, micros)).toBeUndefined();
    expect(
      valueRefOf(
        [...five, { foodId: "x", productId: null, per100: { kcal: "100" } }],
        est,
        targets,
        micros,
      ),
    ).toBe(ref);
  });
  it("a marca's own estimates over its cibo's", () => {
    // the brand sits at the percentile (200 cents): its richer iron moves the reference
    const withBrand = [
      ...["100", "300", "400", "500"].map((c) => priced(c)),
      { ...priced("200"), productId: "p1" },
    ];
    const richer = new Map([...est, ["p1", { ...est.get("f1")!, fe: "3" }]]);
    expect(valueRefOf(withBrand, richer, targets, micros)).toBeDefined();
    expect(valueRefOf(withBrand, richer, targets, micros)).not.toBe(
      valueRefOf(withBrand, est, targets, micros),
    );
  });
  it("a meal on Oggi is judged on value once the reference is given", () => {
    const line = { ...broccoli, values: { ...broccoli.values, cents: "30" } };
    const m = mealScore(meal([line]), targets, est, micros);
    const ref = valueRefOf(five, est, targets, micros)!;
    const v = mealScore(meal([line]), targets, est, micros, null, undefined, ref)!;
    expect(m!.missing).toContain("valore (manca il prezzo)");
    expect(v.parts.map((p) => p.name)).toContain("valore");
  });
});
