// «Da dove» shows its first five foods, the rest on the «+N» at its end, where it stands (W-207
// (2), PAT-40): in every place that draws a macro's. The kcal's was never cut: all its foods.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import "./testing/inside";
import { EnergyColumns, MacroColumns } from "./NutrientColumns";
import { Nutrients } from "./Nutrients";
import { energyL1 } from "./energy-rows";
import { nutrientsL1, type NutrientsData } from "./nutrient-rows";
import { draw, leave } from "./test-react";

type Props = Record<string, unknown>;
type El = { type: unknown; key: string | null; props: Props };
/** Every element drawn, the pieces in it drawn too. */
function all(tree: unknown): El[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  const e = tree as El | null;
  if (!e?.props) return [];
  return typeof e.type === "function"
    ? [e, ...all((e.type as (p: Props) => unknown)(e.props))]
    : [e, ...all(e.props["children"])];
}
function words(n: unknown): string {
  if (Array.isArray(n)) return n.map(words).join("");
  if (typeof n === "string" || typeof n === "number") return String(n);
  const e = n as El | null;
  if (!e?.props) return "";
  return words(
    typeof e.type === "function"
      ? (e.type as (p: Props) => unknown)(e.props)
      : e.props["children"],
  );
}

// no food's grams are round: what is drawn is rounded, what is summed is not
const GRAMS = [1.234, 9.876, 3.333, 7.077, 2.518, 5.151, 4.449, 0.666];
const foods = (n: number) =>
  GRAMS.slice(0, n).map((v, i) => ({
    key: "f" + i,
    name: "cibo " + i,
    amount: "50 g",
    kcal: v * 8,
    macros: { protein: { all: v }, carbs: { all: v } },
  }));
const sum = (xs: number[]) => xs.reduce((a, v) => a + v, 0);
const whole = (n: number) => sum(GRAMS.slice(0, n));
const meal = (n: number): NutrientsData => ({
  kcal: { v: whole(n) * 8 },
  macros: (["protein", "carbs"] as const).map((key) => ({ key, v: whole(n), t: 60 })),
  foods: foods(n),
});
/** The day's: each macro with its foods' names and grams. */
const day = (n: number): NutrientsData => ({
  macros: meal(n).macros.map((m) => ({
    ...m,
    sources: foods(n)
      .map((f): [string, number] => [f.name, f.macros.protein.all])
      .sort((a, b) => b[1] - a[1]),
  })),
});

const PLACES: Record<string, (n: number) => unknown> = {
  "the day card, a macro picked": (n) => (
    <MacroColumns m={nutrientsL1(day(n)).macros[0]!} />
  ),
  "a pasto's box, a macro picked": (n) => <Nutrients data={meal(n)} focus="protein" />,
  "a macro's row open": (n) => (
    <Nutrients
      data={{ ...meal(n), macros: meal(n).macros.slice(0, 1) }}
      part="main"
      chips={false}
      openFirst="protein"
    />
  ),
};

describe.each(Object.entries(PLACES))("«da dove»: %s", (_, place) => {
  beforeEach(leave);
  const see = (n: number) => {
    const drawn = all(draw(() => place(n)));
    const is = (e: El, c: RegExp) => c.test(String(e.props["className"]));
    return {
      rows: drawn
        .filter((e) => is(e, /^k-(kname|body) k-clip$/))
        .map(words)
        .filter((w) => /^(cibo|e altri)/.test(w)),
      keys: drawn.filter((e) => is(e, /k-listnext/)),
      title: drawn.some((e) => e.type === "span" && words(e) === "da dove"),
    };
  };
  const largest = (n: number) =>
    foods(n)
      .sort((a, b) => b.kcal - a.kcal)
      .map((f) => f.name);

  // one row behind the key is no saving (`listWindow`)
  it("six foods or fewer: all of them, no key", () => {
    for (const n of [2, 5, 6]) {
      leave();
      expect(see(n)).toEqual({ rows: largest(n), keys: [], title: true });
    }
  });
  it.each([7, 8])("%i foods: the five largest, then «+N»; a tap shows all", (n) => {
    const shut = see(n);
    expect(shut.rows).toEqual(largest(n).slice(0, 5));
    expect(shut.keys.map(words)).toEqual(["+" + (n - 5)]);
    const key = shut.keys[0]!.props;
    expect(key["aria-label"]).toBe(`Mostra altri ${n - 5} (ne restano ${n - 5})`);
    (key["onClick"] as () => void)();
    const open = see(n);
    expect(open.rows).toEqual(largest(n));
    expect(open.keys).toEqual([]);
    // totals = parts: the foods drawn sum to the macro, none lost to the cut
    const grams = open.rows.map((w) => GRAMS[Number(w.slice(5))]!);
    expect(sum(grams)).toBeCloseTo(meal(n).macros[0]!.v, 9);
  });
  it("one food alone: still no «da dove»", () => {
    expect(see(1)).toEqual({ rows: [], keys: [], title: false });
  });
});

it("the kcal's foods are all there, as they were", () => {
  leave();
  const drawn = all(draw(() => <EnergyColumns e={energyL1(meal(8))!} />));
  expect(drawn.some((e) => /k-listnext/.test(String(e.props["className"])))).toBe(false);
  expect(words(drawn[0])).toContain("cibo 7");
});

it("another macro's «da dove» starts shut: a key of its own", () => {
  const key = (m: number) => {
    leave();
    return all(draw(() => <MacroColumns m={nutrientsL1(meal(8)).macros[m]!} />)).find(
      (e) => (e.type as { name?: string }).name === "FromWhere",
    )!.key;
  };
  expect(key(0)).not.toBe(key(1));
});
