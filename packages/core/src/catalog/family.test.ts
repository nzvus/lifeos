import { describe, expect, it } from "vitest";
import {
  basesOf,
  expandParts,
  resolveParts,
  variantAsKin,
  variantParts,
  variantsToKin,
  type FamilyItem,
  type Part,
} from "./family";

const p = (food: string, q: string, d: Record<string, unknown> = {}): Part => ({
  partItemId: food,
  quantity: q,
  unit: "g",
  defaults: d,
});
const map = (xs: FamilyItem[]) => new Map(xs.map((x) => [x.id, x]));

// His protein ice creams (objects.md §8 test 1): a base and a flavour.
const base = [p("milk", "400"), p("whey", "15")];

describe("variants (ADR-0060)", () => {
  it("a flavour adds to the base; a change replaces; a removed food goes", () => {
    expect(variantParts(base, [p("pistachio", "40")])).toEqual([
      p("milk", "400"),
      p("whey", "15"),
      p("pistachio", "40"),
    ]);
    expect(
      variantParts(base, [p("whey", "31"), p("milk", "0", { removed: true })]),
    ).toEqual([p("whey", "31")]);
  });

  it("a change to the base reaches the variant that does not override it", () => {
    const items = map([
      { id: "base", catalog: "recipe", parentId: null },
      { id: "pist", catalog: "recipe", parentId: "base" },
    ]);
    const own: Record<string, Part[]> = {
      base: [p("milk", "400"), p("whey", "20")],
      pist: [p("pistachio", "40")],
    };
    expect(resolveParts("pist", items, (id) => own[id] ?? [])).toEqual([
      p("milk", "400"),
      p("whey", "20"),
      p("pistachio", "40"),
    ]);
  });

  it("a level is not a variant; a loop stops the bases", () => {
    const items = map([
      { id: "food", catalog: "food", parentId: null },
      { id: "brand", catalog: "product", parentId: "food" },
      { id: "a", catalog: "recipe", parentId: "c" },
      { id: "b", catalog: "recipe", parentId: "a" },
      { id: "c", catalog: "recipe", parentId: "b" },
      { id: "x", catalog: "recipe", parentId: null },
    ]);
    expect(basesOf("brand", items)).toEqual([]);
    expect(basesOf("b", items)).toEqual(["a", "c"]);
  });
});

// R-333, Q-60 (a): his old variant meals become ones holding their base, the foods they count unchanged.
describe("variantAsKin (R-333; MOD-23, ADR-0065)", () => {
  const sum = (ps: readonly Part[]) =>
    Object.fromEntries(ps.map((x) => [x.partItemId, Number(x.quantity)]));
  const same = (baseId: string, baseParts: Part[], own: Part[]) => {
    const resolved = variantParts(baseParts, own);
    const { lines, child: child } = variantAsKin(baseId, baseParts, resolved);
    const meals = new Map<string, readonly Part[]>([
      [baseId, baseParts],
      ["kid", lines],
    ]);
    const expanded = expandParts("kid", (id) => meals.get(id) ?? null);
    expect(sum(expanded)).toEqual(sum(resolved));
    return { lines, child: child };
  };
  it("a flavour that adds is a figlio: the base × 1 and what it adds (gelato al pistacchio)", () => {
    const { lines, child: child } = same("gelato", base, [p("pistachio", "40")]);
    expect(child).toBe(true);
    expect(lines.map((l) => [l.partItemId, l.quantity])).toEqual([
      ["gelato", "1"],
      ["pistachio", "40"],
    ]);
  });
  it("a food it raises is added by the difference (gelato al melone: whey 15 → 31)", () => {
    const { lines } = same("gelato", base, [p("melon", "400"), p("whey", "31")]);
    expect(lines.map((l) => [l.partItemId, l.quantity])).toEqual([
      ["gelato", "1"],
      ["whey", "16"],
      ["melon", "400"],
    ]);
  });
  it("a food removed or lowered: its own lines, the foods unchanged (purè e ragù)", () => {
    const { child: child } = same(
      "pure",
      [p("potato", "300"), p("milk", "100")],
      [p("ragu", "1"), p("potato", "", { removed: true }), p("milk", "50")],
    );
    expect(child).toBe(false);
  });
  it("another marca for a base food: its own lines", () => {
    expect(
      variantAsKin(
        "gelato",
        base,
        variantParts(base, [p("whey", "15", { preferredProduct: "x" })]),
      ).child,
    ).toBe(false);
  });
});

describe("variantsToKin (R-333): a chain reads its old bases", () => {
  it("a variant of a variant: each a figlio of its own base, the foods unchanged", () => {
    const items = map([
      { id: "gelato", catalog: "recipe", parentId: null },
      { id: "pist", catalog: "recipe", parentId: "gelato" },
      { id: "pistCocoa", catalog: "recipe", parentId: "pist" },
    ]);
    const own: Record<string, Part[]> = {
      gelato: base,
      pist: [p("pistachio", "40")],
      pistCocoa: [p("cocoa", "6")],
    };
    const plans = variantsToKin(items, (id) => own[id] ?? []);
    expect(plans.map((x) => [x.id, x.baseId, x.child])).toEqual([
      ["pist", "gelato", true],
      ["pistCocoa", "pist", true],
    ]);
    const after = new Map<string, readonly Part[]>([
      ["gelato", base],
      ...plans.map((x) => [x.id, x.lines] as const),
    ]);
    const foods = (id: string) =>
      Object.fromEntries(
        expandParts(id, (x) => after.get(x) ?? null).map((x) => [
          x.partItemId,
          Number(x.quantity),
        ]),
      );
    expect(foods("pistCocoa")).toEqual({ milk: 400, whey: 15, pistachio: 40, cocoa: 6 });
  });
});
