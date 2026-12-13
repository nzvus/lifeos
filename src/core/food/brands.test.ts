import { describe, expect, it } from "vitest";
import { brandMean, overBrands, pastTolerance } from "./brands";

describe("a food's brands, averaged by his use (objects.md §8 test 3)", () => {
  it("100 kcal eaten 30 times and 120 eaten 10 → 105, spread 100–120", () => {
    const m = brandMean([
      { per100: { kcal: "100", protein: "5" }, uses: 30 },
      { per100: { kcal: "120", protein: "5" }, uses: 10 },
    ]);
    expect(m?.per100).toEqual({ kcal: "105", protein: "5" });
    expect(m?.spread).toEqual({ kcal: [100, 120] });
    expect(m?.uncertain).toEqual([]);
  });

  it("a never-eaten brand counts once; a field only some brands give is their mean", () => {
    const m = brandMean([
      { per100: { kcal: "100", salt: "1" }, uses: 0 },
      { per100: { kcal: "200" }, uses: 0 },
    ]);
    expect(m?.per100).toEqual({ kcal: "150", salt: "1" });
  });

  it("past the EU label tolerance the field is uncertain", () => {
    expect(pastTolerance("protein", 5, 8)).toBe(false); // ±2 g each side under 10 g
    expect(pastTolerance("protein", 5, 10)).toBe(true);
    expect(pastTolerance("fat", 20, 28)).toBe(false); // ±20 % of 24
    expect(pastTolerance("kcal", 100, 160)).toBe(true);
    expect(brandMean([])).toBeNull();
  });
});

describe("a cibo with marche reads their values (ADR-0068, W-188)", () => {
  const F = new Set(["calcium", "iron", "vitc"]);
  const row = (
    itemId: string,
    field: string,
    value: string,
    parentId: string | null = null,
    source = "typed",
  ) => ({ itemId, field, value, source, parentId });

  it("the milk: cibo 2000, one marca 120 → the cibo reads 120, with the marca's source", () => {
    const out = overBrands(
      [row("milk", "calcium", "2000"), row("lidl", "calcium", "120", "milk", "label")],
      ["milk"],
      F,
    );
    expect(out.values.get("milk")).toEqual({ calcium: "120" });
    expect(out.sources.get("milk")).toEqual({ calcium: "label" });
    // a marca not asked is not sent
    expect(out.values.has("lidl")).toBe(false);
  });

  it("two marche: weighted by use; a field no marca holds stays the cibo's own", () => {
    const out = overBrands(
      [
        row("c", "calcium", "999"),
        row("c", "vitc", "7"),
        row("a", "calcium", "100", "c"),
        row("b", "calcium", "200", "c"),
      ],
      ["c", "a"],
      F,
      new Map([["a", 3]]),
    );
    expect(out.values.get("c")).toEqual({ calcium: "125", vitc: "7" });
    expect(out.sources.get("c")).toEqual({ calcium: "brands:2", vitc: "typed" });
    expect(out.values.get("a")).toEqual({ calcium: "100" });
  });

  it("a field outside the mean's fields keeps the cibo's own; a cibo with no marca is unchanged", () => {
    const out = overBrands(
      [row("c", "group", "dairy"), row("m", "group", "x", "c"), row("z", "calcium", "5")],
      ["c", "z"],
      F,
    );
    expect(out.values.get("c")).toEqual({ group: "dairy" });
    expect(out.values.get("z")).toEqual({ calcium: "5" });
  });

  it("random cibi: a field is the cibo's own where no marca holds it, else inside the marche's range", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 300; t++) {
      const rows = [];
      const own: Record<string, string> = {};
      for (const f of F)
        if (rnd() < 0.7)
          rows.push(row("c", f, (own[f] = String(Math.round(rnd() * 500)))));
      const held: Record<string, number[]> = {};
      const n = Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++)
        for (const f of F)
          if (rnd() < 0.5) {
            const v = Math.round(rnd() * 500);
            (held[f] ??= []).push(v);
            rows.push(row("m" + i, f, String(v), "c"));
          }
      const uses = new Map([["m0", Math.floor(rnd() * 9)]]);
      const got = overBrands(rows, ["c"], F, uses).values.get("c") ?? {};
      for (const f of F) {
        const h = held[f];
        if (!h) expect(got[f]).toBe(own[f]);
        else {
          expect(Number(got[f])).toBeGreaterThanOrEqual(Math.min(...h));
          expect(Number(got[f])).toBeLessThanOrEqual(Math.max(...h));
        }
      }
    }
  });
});
