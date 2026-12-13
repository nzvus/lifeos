import { describe, expect, it } from "vitest";
import type { FoodChoice } from "@lifeos/core/food/choices";
import { inLibrary } from "@lifeos/core/kinds/catalog";
import type { LibraryRow } from "./library";
import {
  brandSaysPerKg,
  exerciseRows,
  exerciseUsual,
  setsWords,
  foodPage,
  likelyFoods,
  mealPage,
  nameOfId,
  foodRows,
  foodTwins,
  headValue,
  listRows,
  recipeRows,
  sortValue,
} from "./library";

const food = (
  key: string,
  name: string,
  per100: Record<string, string>,
  uses = 0,
): FoodChoice => ({
  key,
  foodId: key,
  productId: null,
  name,
  brand: null,
  unit: "g",
  per100,
  uses,
  lastQty: null,
});
const foods = [
  food("oats", "Avena", { kcal: "372", protein: "13.5" }, 5),
  food("skyr", "Skyr", { kcal: "63", protein: "11" }, 2),
  food("salt", "Sale", {}),
];

describe("Libreria's lists", () => {
  it("marks an assunzione, so its row shows no kcal (his §240)", () => {
    const coffee = {
      ...food("cafe", "Caffè", { kcal: "2" }),
      intake: { dose: "30", doseName: "tazzina", chosen: true },
    };
    const [c, o] = foodRows([coffee, foods[0]!]);
    expect(c).toMatchObject({ key: "cafe", intake: true });
    expect(o).not.toHaveProperty("intake");
  });
  it("«Di solito» (PAT-107): the usual, a meal's tile only where it differs; his own hides them", () => {
    const u = (value: number, ctx: "breakfast" | "dinner") => ({ value, ctx });
    const cheese = {
      ...food("parm", "Grana", {}, 6),
      lastQty: "30",
      recent: [
        u(30, "dinner"),
        u(10, "breakfast"),
        u(10, "breakfast"),
        u(10, "breakfast"),
      ],
    };
    expect(foodRows([cheese])[0]!.usual).toEqual({ value: 10, set: false, roles: [] });
    const both = {
      ...cheese,
      recent: [...cheese.recent, u(30, "dinner"), u(30, "dinner"), u(10, "breakfast")],
    };
    // 10 ×4 and 30 ×3: the usual 10; breakfast says it again (no tile), dinner differs
    expect(foodRows([both])[0]!.usual).toEqual({
      value: 10,
      set: false,
      roles: [{ role: "dinner", value: 30 }],
    });
    expect(foodRows([{ ...both, set: 15 }])[0]!.usual).toEqual({
      value: 15,
      set: true,
      roles: [],
    });
    expect(foodRows([food("salt", "Sale", {})])[0]).not.toHaveProperty("usual");
  });
  it("a marca's own price shows even when its cibo's is the same; an inherited one never (PRD-22, his §317)", () => {
    const savoiardi = food("sav", "Savoiardi", { kcal: "376", cents: "45" });
    const brandOf = (own: boolean): FoodChoice => ({
      ...food("sav:son", "Savoiardi", { kcal: "376", cents: "45" }),
      foodId: "sav",
      productId: "son",
      brand: "Sondey",
      ...(own ? { ownPrice: true as const } : {}),
    });
    expect(foodRows([savoiardi, brandOf(true)])[0]!.products![0]!.perKg).toBe(4.5);
    expect(foodRows([savoiardi, brandOf(false)])[0]!.products![0]!.perKg).toBeNull();
  });
  it("a marca says its €/kg only when no confezione of it is priced (Q-436 (a), W-149 (5))", () => {
    expect(brandSaysPerKg({ perKg: 1.7, packs: [{ cents: 136 }] })).toBe(false);
    expect(brandSaysPerKg({ perKg: 1.7, packs: [{ cents: null }, {}] })).toBe(true);
    expect(brandSaysPerKg({ perKg: 1.7 })).toBe(true);
    expect(brandSaysPerKg({ perKg: null, packs: [] })).toBe(false);
  });
  it("sorts by a nutrient, per 100 kcal, use or name; no value last", () => {
    const rows = foodRows(foods);
    expect(listRows(rows, "", "kcal").map((r) => r.key)).toEqual([
      "oats",
      "skyr",
      "salt",
    ]);
    expect(listRows(rows, "", "proteinPerKcal").map((r) => r.key)).toEqual([
      "skyr",
      "oats",
      "salt",
    ]);
    expect(listRows(rows, "", "use")[0]!.key).toBe("oats");
    expect(listRows(rows, "", "name").map((r) => r.name)).toEqual([
      "Avena",
      "Sale",
      "Skyr",
    ]);
    expect(listRows(rows, "SKY", "use").map((r) => r.key)).toEqual(["skyr"]);
    // a kin's name tapped (PAT-103, §160): the exact name first, before more used ones
    const many = foodRows([
      food("g2", "Gelato proteico al pistacchio", {}, 9),
      food("g", "Gelato Proteico", {}),
    ]);
    expect(listRows(many, "gelato proteico", "use").map((r) => r.key)).toEqual([
      "g",
      "g2",
    ]);
    expect(sortValue(rows[2]!, "protein")).toBeNull();
    const withProduct = foodRows([
      ...foods,
      { ...foods[1]!, key: "skyr:p", productId: "p", brand: "Lidl", uses: 4 },
    ]);
    expect(withProduct.find((r) => r.key === "skyr")).toMatchObject({
      sub: "1 marca",
      uses: 6,
    });
    expect(withProduct).toHaveLength(3);
  });

  it("gives a saved meal its parts' totals and names", () => {
    const [r] = recipeRows(
      [
        {
          key: "recipe:1",
          recipeId: "1",
          name: "Porridge",
          parts: [
            { key: "oats", quantity: "50" },
            { key: "skyr", quantity: "100" },
          ],
          uses: 1,
        },
      ],
      foods,
    );
    expect(r!.values).toEqual({ kcal: 249, protein: 17.75 });
    expect(r!.sub).toBe("Avena, Skyr");
  });

  it("gives a food's page its products and the saved meals with it, each to open (PAT-30)", () => {
    const all = [
      ...foods,
      { ...foods[1]!, key: "skyr:p", productId: "p", brand: "Lidl" },
    ];
    const page = foodPage(
      all,
      [
        {
          key: "recipe:1",
          recipeId: "1",
          name: "Porridge",
          parts: [{ key: "skyr:p", quantity: "150" }],
          uses: 0,
        },
      ],
      "skyr",
    );
    expect(page).toMatchObject({
      name: "Skyr",
      products: [{ brand: "Lidl" }],
      meals: [{ id: "1", name: "Porridge", quantity: "150" }],
    });
    expect(foodPage(all, [], "nope")).toBeNull();
  });

  it("gives a saved meal's page its foods and totals", () => {
    const recipes = [
      {
        key: "recipe:1",
        recipeId: "1",
        name: "Porridge",
        parts: [{ key: "oats", quantity: "50" }],
        uses: 3,
      },
    ];
    expect(mealPage(foods, recipes, "1")).toMatchObject({
      name: "Porridge",
      parts: [{ name: "Avena", quantity: "50", href: "/cibo/cibo/oats" }],
      totals: { kcal: 186 },
    });
    expect(mealPage(foods, recipes, "2")).toBeNull();
  });
});

describe("a thing opened in the Elenco by its id (his §369, Q-76 (a); PAT-105)", () => {
  const row = (name: string, id: string): LibraryRow => ({
    key: "k-" + id,
    name,
    sub: "",
    uses: 0,
    values: {},
    obj: { type: "food", id, verbs: [], newHref: "", typeName: "Cibo" },
  });
  it("the link tile's address carries the id, never the line's name", () => {
    expect(inLibrary("cibi", "f1")).toBe("/cibo/elenco?vista=cibi&apri=f1");
    expect(inLibrary("pasti", "r1")).toBe("/cibo/elenco?vista=pasti&apri=r1");
  });
  it("the id gives the row's name today — a line logged under an old name still finds it", () => {
    const rows = [row("Caffè macinato", "f1"), row("Gnocchi di patate", "f2")];
    expect(nameOfId(rows, "f1")).toBe("Caffè macinato");
  });
  it("a thing gone or archived opens nothing", () => {
    expect(nameOfId([row("Avena", "f1")], "f9")).toBeUndefined();
  });
});

describe("a list's sort, both ways (PAT-42; his W-21)", () => {
  const row = (name: string, uses: number, kcal?: number) => ({
    key: name,
    name,
    uses,
    values: kcal === undefined ? {} : { kcal },
  });
  const rows = [row("Pane", 3, 270), row("Avena", 9, 370), row("Acqua", 1)];
  const names = (...a: Parameters<typeof listRows>) => listRows(...a).map((r) => r.name);

  it("a number starts from the highest, a name from A; the other way turns it round", () => {
    expect(names(rows, "", "use")).toEqual(["Avena", "Pane", "Acqua"]);
    expect(names(rows, "", "use", "up")).toEqual(["Acqua", "Pane", "Avena"]);
    expect(names(rows, "", "name")).toEqual(["Acqua", "Avena", "Pane"]);
    expect(names(rows, "", "name", "down")).toEqual(["Pane", "Avena", "Acqua"]);
  });

  it("a row with no value for the key is last whatever the way", () => {
    expect(names(rows, "", "kcal")).toEqual(["Avena", "Pane", "Acqua"]);
    expect(names(rows, "", "kcal", "up")).toEqual(["Pane", "Avena", "Acqua"]);
  });

  it("a row of any type sorts: a name and a use are enough (a scheda, a percorso)", () => {
    const bare = [
      { key: "a", name: "Push", uses: 2 },
      { key: "b", name: "Pull", uses: 5 },
    ];
    expect(listRows(bare, "", "use").map((r) => r.key)).toEqual(["b", "a"]);
    expect(listRows(bare, "pu", "name").map((r) => r.key)).toEqual(["b", "a"]);
  });
});

describe("the foods by their score", () => {
  it("sorts by the score per 100 kcal, unjudged foods last", () => {
    const row = (name: string, value: number | null) => ({
      key: name,
      name,
      sub: "",
      uses: 0,
      values: {},
      ...(value === null ? {} : { score: { value, parts: [], missing: [] } }),
    });
    const rows = [row("Pane", 12), row("Acqua", null), row("Broccoli", 100)];
    expect(listRows(rows, "", "score").map((r) => r.name)).toEqual([
      "Broccoli",
      "Pane",
      "Acqua",
    ]);
    expect(sortValue(rows[0]!, "score")).toBe(12);
  });
});

describe("an exercise found by a merged name («Unisci»)", () => {
  it("«run» finds Corsa, which shows its own name only", () => {
    const rows = exerciseRows(
      [
        { id: "c", name: "Corsa", pattern: "run", aliases: ["Run"] },
        { id: "p", name: "Panca piana", pattern: "horizontal_press" },
      ],
      new Map(),
      (d) => d,
    );
    const found = listRows(rows, "run", "name");
    expect(found.map((r) => r.name)).toEqual(["Corsa"]);
    expect(found[0]!.sub).toBe("mai fatto");
  });
});

describe("an esercizio's box (PAT-30 level 1, ATT-43, ATT-44; Deliver ③)", () => {
  it("its trend is the best e1RM per session, oldest first, sessions with none left out", () => {
    const log = new Map([
      [
        "p",
        [
          { day: "2026-11-17", sets: [], best: 82 },
          { day: "2026-11-10", sets: [], best: null },
          { day: "2026-11-03", sets: [], best: 80 },
        ],
      ],
    ]);
    const [row] = exerciseRows(
      [
        {
          id: "p",
          name: "Panca piana",
          pattern: "horizontal_press",
          equipment: "barbell",
        },
      ],
      log as never,
      (d) => d,
      (x) => [x.pattern ?? "", x.equipment ?? ""],
    );
    expect(row!.exercise!.trend).toEqual([
      { d: "2026-11-03", v: 80 },
      { d: "2026-11-17", v: 82 },
    ]);
    expect(row!.exercise!.facts).toEqual(["horizontal_press", "barbell"]);
  });

  it("carries its own values for the tiles held to change them, null when not set (PAT-13, his §311)", () => {
    const [row] = exerciseRows(
      [{ id: "p", name: "Panca", pattern: "horizontal_press", loadStepKg: 2.5 }],
      new Map(),
      (d) => d,
    );
    expect(row!.exercise!.set).toEqual({
      pattern: "horizontal_press",
      equipment: null,
      sides: null,
      loadStepKg: 2.5,
      restS: null,
      muscles: [],
      warmup: true,
      setupS: null,
    });
  });
});

describe("an esercizio's box as tiles (his §329; OBJ-62, OBJ-63, PAT-107, REL-20, REL-22)", () => {
  const set = (reps: number, kg: number | null) => ({
    reps,
    loadKg: kg === null ? null : String(kg),
    rir: null,
  });
  it("says its sets the shortest way (VIS-111)", () => {
    expect(setsWords([set(10, 40), set(10, 40), set(10, 40)])).toBe(
      "3 × 10 · 40\u00a0kg",
    );
    expect(setsWords([set(10, 40), set(10, 40), set(8, 40)])).toBe(
      "10 · 10 · 8 · 40\u00a0kg",
    );
    expect(setsWords([set(10, 40), set(8, 42.5)])).toBe("10 × 40 · 8 × 42,5");
    expect(setsWords([set(12, null), set(12, null)])).toBe("2 × 12");
    expect(setsWords([])).toBe("—");
  });

  it("«Di solito» is the median of its last sessions; a scheda's load only where it differs (PAT-107, MOD-51)", () => {
    const s = (day: string, routineId: string, kg: number) => ({
      day,
      sets: [set(10, kg), set(10, kg), set(8, kg)],
      best: null,
      routineId,
    });
    const u = exerciseUsual(
      [
        s("2026-11-20", "push", 45),
        s("2026-11-18", "push", 45),
        s("2026-11-15", "push", 45),
        s("2026-11-12", "full", 40),
        s("2026-11-10", "full", 40),
        s("2026-11-08", "full", 40),
        s("2026-11-05", "full", 40),
      ],
      new Map([
        ["push", "Push"],
        ["full", "Full body"],
      ]),
    );
    expect(u).toEqual({
      sets: 3,
      reps: 10,
      load: 40,
      byRoutine: [{ key: "push", name: "Push", load: 45 }],
    });
    expect(exerciseUsual([], new Map())).toBeUndefined();
  });

  it("carries its last time, its schede and its sessions with their scheda and page", () => {
    const [row] = exerciseRows(
      [{ id: "p", name: "Panca" }],
      new Map([
        [
          "p",
          [
            {
              day: "2026-11-20",
              sets: [set(8, 60)],
              best: 76,
              sessionId: "s1",
              routineId: "push",
            },
          ],
        ],
      ]) as never,
      (d) => d,
      () => [],
      [
        { id: "push", name: "Push", uses: 9, exercises: [{ exerciseId: "p" }] },
        { id: "legs", name: "Legs", uses: 7, exercises: [{ exerciseId: "q" }] },
      ],
    );
    const x = row!.exercise!;
    expect(x.routines).toEqual([{ key: "push", name: "Push", uses: 9 }]);
    expect(x.sessions).toEqual([
      {
        key: "s1:0",
        day: "2026-11-20",
        routine: "Push",
        sets: "1 × 8 · 60\u00a0kg",
        best: 76,
        href: "/corpo/sessione/s1",
        id: "s1",
      },
    ]);
    expect(x.records).toBeNull();
    expect(x.progress).toEqual({ state: "few", n: 1 });
  });
});

describe("foodTwins («Unisci»)", () => {
  const f = (foodId: string, name: string, productId: string | null = null) =>
    ({
      key: foodId,
      foodId,
      productId,
      name,
      brand: null,
      unit: "g",
      per100: {},
    }) as FoodChoice;
  it("foods sharing a meaningful word, most alike first; never products or itself", () => {
    const foods = [
      f("a", "Latte scremato proteico senza lattosio"),
      f("b", "Latte scremato"),
      f("c", "Latte fresco intero"),
      f("d", "Riso basmati"),
      f("e", "Pepe nero macinato"),
      f("a", "Lidl", "p1"),
    ];
    expect(foodTwins(foods, "a").map((x) => x.name)).toEqual([
      "Latte scremato",
      "Latte fresco intero",
    ]);
    expect(foodTwins(foods, "d")).toEqual([]);
    const coffee = [
      f("k", "Caffè macinato"),
      f("e", "Pepe nero macinato"),
      f("q", "Capsula Caffè Lavazza"),
    ];
    expect(foodTwins(coffee, "k").map((x) => x.name)).toEqual(["Capsula Caffè Lavazza"]);
    // The same head word first: «Latte fresco» before «Fiocchi di latte».
    const milk = [
      f("m", "Latte scremato proteico"),
      f("x", "Fiocchi di latte proteici"),
      f("y", "Latte fresco intero"),
    ];
    expect(foodTwins(milk, "m").map((x) => x.name)).toEqual([
      "Latte fresco intero",
      "Fiocchi di latte proteici",
    ]);
  });
});

describe("«È una marca di un tuo cibo?» (ADR-0060, objects.md §8 test 6)", () => {
  const f = (foodId: string, name: string) => ({
    key: foodId,
    foodId,
    productId: null,
    name,
    brand: null,
    unit: "g",
    per100: {},
    uses: 0,
    lastQty: null,
  });
  it("a new Mutti passata proposes his «Passata di pomodoro», not unrelated foods", () => {
    const foods = [
      f("a", "Passata di pomodoro"),
      f("b", "Pomodori secchi"),
      f("c", "Ceci lessati"),
    ];
    expect(likelyFoods("Passata di Pomodoro Mutti", foods).map((x) => x.foodId)).toEqual([
      "a",
    ]);
    expect(
      likelyFoods("Gnocchi di patate freschi", [f("g", "Gnocchi di patate")]),
    ).toHaveLength(1);
    expect(likelyFoods("Coca-Cola", foods)).toEqual([]);
  });
});

describe("a row's tile number for the sort (PAT-42, his §241 (c) (k))", () => {
  const r = {
    key: "pane",
    name: "Pane",
    sub: "",
    uses: 12,
    values: { kcal: 265, protein: 9 },
    score: { value: 61 },
  } as unknown as Parameters<typeof headValue>[0];
  it("by voto shows the kcal, never the voto the chip already has", () => {
    expect(headValue(r, "score", "foods")).toBe("265\u00a0kcal/100");
  });
  it("«Più usati» shows the count, on cibi and pasti", () => {
    expect(headValue(r, "use", "foods")).toBe("12 volte");
    expect(headValue({ ...r, uses: 1 }, "use", "meals")).toBe("1 volta");
  });
  it("a pasto's kcal is not per 100", () => {
    expect(headValue(r, "kcal", "meals")).toBe("265\u00a0kcal");
  });
});
