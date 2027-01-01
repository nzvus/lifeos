// A small fact tapped (PAT-13, W-273 (4)): it grows where it stands, one at a time, and the same
// tap shuts it. No DOM in node: the small React.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Grown } from "./grown";
import type { SmallFactData } from "./SmallFact";
import type { El } from "./test-react";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

const trend = {
  days: ["2026-11-29", "2026-11-30"],
  lines: [{ key: "l", name: "l", values: [4, 5] }],
  windows: [7],
  words: { window: "", chart: "" },
  glyph: { fam: "money" },
  head: { value: "5", unit: "€" },
};
const day: SmallFactData[] = [
  { key: "goal", name: "Peso", draw: { kind: "none" }, v: "66 kg", w: "", trend },
  { key: "cost", name: "Costo", draw: { kind: "none" }, v: "5 €", w: "", trend },
];

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal("document", small.it!.page);
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

/** The facts on a page: its tiles as they stand, its part. */
async function onPage(facts: () => SmallFactData[]) {
  const { createElement } = await import("react");
  const { SmallFacts } = await import("./SmallFact");
  const page = small.it!.onPage(() => createElement(SmallFacts, { facts: facts() }));
  const tiles = (all: El[]) =>
    all.filter((e) => e.type === "button" && "data-grow" in e.props);
  const part = () =>
    page.draw().find((e) => "grown" in e.props && "label" in e.props)?.props;
  return {
    page,
    part,
    tiles: () => tiles(page.draw()),
    /** A tile's tap, as it stands now. */
    tapOf: (k: string) => {
      const all = tiles(page.draw());
      const i = all.findIndex((e) => e.props["data-grow"] === k);
      const row = all.map(() => ({ offsetTop: 0 }));
      const currentTarget = {
        ...row[i],
        parentElement: { querySelectorAll: () => row },
      };
      return () => (all[i]!.props["onClick"] as (e: unknown) => void)({ currentTarget });
    },
  };
}

it("its tile stays in its place and says its name alone; another's takes over, the same tap shuts", async () => {
  const { page, part, tiles, tapOf } = await onPage(() => day);
  const keys = () => tiles().map((e) => [e.props["data-grow"], e.props["aria-expanded"]]);
  expect(part()).toBeUndefined();
  tapOf("cost")();
  // the order is the same: the tile grown is not moved first
  expect(keys()).toEqual([
    ["goal", false],
    ["cost", true],
  ]);
  const name = page.draw().filter((e) => e.props["className"] === "k-kinname");
  expect(name.map((e) => e.props["children"])).toEqual(["Costo"]);
  tapOf("goal")();
  expect(part()!["label"]).toBe("Peso");
  const again = tapOf("goal");
  const grown = part()!["grown"] as Grown;
  // its part goes back up into it (no page in node to move it)
  grown.leave.current = () => grown.set(null);
  again();
  expect(part()).toBeUndefined();
  page.leave();
});

it("in a row of two lines its part stands after the last tile of its own line (W-273 (9))", async () => {
  const { lineEnd } = await import("./SmallFact");
  const at = (offsetTop: number) => ({ offsetTop, parentElement: {} });
  const row = [at(0), at(0), at(32)];
  for (const e of row) e.parentElement = { querySelectorAll: () => row };
  const ends = row.map((e) => lineEnd(e as unknown as HTMLElement));
  expect(ends).toEqual([1, 1, 2]);
});

it("a pasto's price grows into what each food costs, as long as its box lights it", async () => {
  let on = false;
  const set = vi.fn((to: boolean) => void (on = to));
  const { page, part, tiles, tapOf } = await onPage(() => [
    {
      key: "price",
      draw: { kind: "none" },
      v: "≈ 1,42 €",
      w: "",
      parts: [15, 127],
      own: [
        { label: "Carote", shown: "0,15 €" },
        { label: "Macinato", shown: "1,27 €" },
      ],
      press: { on, set },
    },
  ]);
  expect(part()).toBeUndefined();
  tapOf("price")();
  expect(set).toHaveBeenLastCalledWith(true);
  expect(tiles()[0]!.props["className"]).toBe("k-sfact on k-grown");
  const names = () =>
    page
      .draw()
      .filter((e) => e.props["className"] === "k-factlabel")
      .map((e) => e.props["children"]);
  expect(names()).toEqual(["Macinato", "Carote"]);
  // a tap outside, or the same one: its light goes with its part
  const grown = part()!["grown"] as Grown;
  grown.set((now) => (now === "price" ? null : now));
  expect(set).toHaveBeenLastCalledWith(false);
  expect(part()).toBeUndefined();
  page.leave();
});
