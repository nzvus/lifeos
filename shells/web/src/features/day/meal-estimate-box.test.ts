import { describe, expect, it } from "vitest";
import type { Details } from "./details";
import { mealEstimateBox } from "./meal-estimate-box";

// W-56: «vorrei renderle più precise con la possibilità di poter modificare più cose»

const entry = (servings = 1, cents?: number, lines = 1) => ({
  details: {
    lines: Array.from({ length: lines }, () => ({
      label: "Panino",
      value: "—",
      ...(cents === undefined ? {} : { cents }),
      edit: { id: "l", servings, mealEstimate: true },
    })),
  } as unknown as Details,
  l0: {
    macros: [],
    micros: {
      summary: "",
      groups: [
        {
          name: "Vitamine",
          items: [{ key: "vitC", name: "C", v: 0, t: 80, unit: "mg" }],
        },
      ],
    },
  },
});
const box = (e: ReturnType<typeof entry>) => {
  const said: unknown[][] = [];
  const save = (...a: unknown[]) => (said.push(a), Promise.resolve(null));
  return { said, b: mealEstimateBox(e, save, save)! };
};

describe("a stima typed in its box on the day (W-56)", () => {
  it("its name, a measure, a limit, a micro, a kind: each its line's own field", async () => {
    const { said, b } = box(entry());
    await b.onRename!("Panino al bar");
    for (const k of ["fiber", "saturatedFat", "micro:vitC", "kind:carbs:free"])
      await b.save!(k, 3);
    expect(said).toEqual([
      ["stima:name", "Nome del pasto", "Panino al bar"],
      ["stima:fibre", "Fibre", 3],
      ["stima:saturatedFat", "Saturi", 3],
      ["stima:vitC", "C", 3],
      ["stima:carbs_free", "Zuccheri liberi", 3],
    ]);
  });
  it("a kind is named as its row, never by its field", async () => {
    const { said, b } = box(entry());
    await b.save!("kind:fiber:pectin", 2);
    expect(said).toEqual([["stima:fibre_pectin", "Pectine", 2]]);
  });
  it("where a number comes from: its line's own field, only of a number it has (MOD-12)", async () => {
    const e = entry();
    const { said, b } = box({
      ...e,
      l0: { ...e.l0!, sources: { kcal: null, fe: "label" } },
    } as never);
    expect(b.source!("micro:fe")!.word).toBe("etichetta");
    expect(b.source!("protein")).toBeUndefined();
    await b.source!("kcal")!.choose!.save("table");
    expect(said).toEqual([["stima:source:kcal", "Da dove viene", "table"]]);
  });
  it("sodium is the salt's: refused, nothing saved (Q-550 (a))", async () => {
    const { said, b } = box(entry());
    expect(await b.save!("micro:na", 3)).toMatch(/sale/);
    expect(said).toEqual([]);
  });
  it("its weight: «—» until typed, then its own field, never its quantity (W-56)", async () => {
    const { said, b } = box(entry());
    expect(b).toMatchObject({ weight: { label: "Peso", shown: "—" } });
    if ("weight" in b) await b.weight!.edit!.save(220);
    expect(said).toEqual([["stima:grams", "Peso", 220]]);
  });
  it("its price in euro, asked for with none (FD-06)", async () => {
    expect(box(entry()).b.price!.v).toBe("+ €");
    const { said, b } = box(entry(1, 850));
    expect(b.price!.v.replace("\u00a0", " ")).toBe("8,50 €");
    await b.price!.edit.save(9);
    expect(said).toEqual([["stima:cents", "Costo", 900]]);
  });
  it("with 2 porzioni, what is typed is the two's total: core divides it (estimates-3)", async () => {
    const { said, b } = box(entry(2, 1700));
    await b.save!("kcal", 1000);
    await b.price!.edit.save(10);
    expect(said.map((x) => x[2])).toEqual([1000, 1000]);
  });
  it("over its bound: refused with it, every field, the price too, nothing saved", async () => {
    const plain = (s: string | null) => s?.replaceAll("\u00a0", " ");
    const { said, b } = box(entry());
    for (const [k, most] of [
      ["kcal", "10.000 kcal"],
      ["protein", "1.000 g"],
      ["fiber", "500 g"],
      ["salt", "100 g"],
      ["micro:vitC", "100.000 mg"],
      ["kind:carbs:free", "1.000 g"],
    ] as const)
      expect(plain(await b.save!(k, 999_999)), k).toBe(
        "Scrivi un valore tra 0 e " + most,
      );
    expect(plain(await b.price!.edit.save(99_999))).toBe(
      "Scrivi un valore tra 0 e 1.000,00 €",
    );
    // two porzioni hold twice as much
    const two = box(entry(2));
    expect(await two.b.save!("kcal", 20_000)).toBeNull();
    expect(plain(await two.b.save!("kcal", 20_001))).toMatch(/20\.000 kcal$/);
    expect(said).toEqual([]);
  });
  it("a pasto of cibi and a stima is not one", () => {
    expect(mealEstimateBox(entry(1, 0, 2))).toBeUndefined();
  });
});
