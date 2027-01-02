// A small fact tapped (PAT-13, W-273 (4)): it grows where it stands, one at a time, and the same
// tap shuts it. No DOM in node: the small React.
import { describe, expect, it, vi } from "vitest";
import type { Grown } from "./grown";
import { ACTS_IN, type SmallFactData } from "./SmallFact";
import type { El } from "./test-react";
import { onSmallPage } from "./testing/small-page";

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

onSmallPage(small);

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

it("grown, a tap on what acts inside only acts; elsewhere it shuts (W-273 (8), PAT-115)", async () => {
  const { page, part, tapOf } = await onPage(() => day);
  tapOf("cost")();
  const shut = vi.fn();
  const tap = (acts: boolean) => {
    const drawn = page.draw().find((e) => e.props["className"] === "k-sfact-grown")!;
    (part()!["grown"] as Grown).leave.current = shut;
    const target = { closest: (s: string) => (acts && s === ACTS_IN ? {} : null) };
    (drawn.props["onClick"] as (e: unknown) => void)({ target });
  };
  tap(true);
  expect(shut).not.toHaveBeenCalled();
  tap(false);
  expect(shut).toHaveBeenCalledOnce();
  page.leave();
});

describe("the tap that grows it says its sign too (PAT-115)", () => {
  const days = trend.days;
  const at = {
    ...{ fam: "fam-sleep", name: "Sonno", value: "7 h 35", say: "" },
    levels: [
      {
        name: "notti",
        panels: [
          {
            ...{ p: "threads" as const, nights: [{ bed: 3, wake: 10 }], axis: ["21"] },
            usual: { bed: 3, wake: 10, spread: 0.5 },
            says: { name: "Notte", usual: "la media delle 5 notti prima" },
          },
        ],
      },
    ],
  };
  const night: SmallFactData = {
    ...{ key: "sonno", name: "Sonno", v: "7 h 35", w: "", at },
    draw: {
      ...{ kind: "dial", bed: 1395, wake: 410, ok: true },
      ...{ usualBed: [1350, 1380], usualWake: [390, 430] },
    },
  };
  const said = (all: El[]) =>
    all
      .filter((e) => (e.type as { name?: string }).name === "InfoTile")
      .map((e) =>
        (e.props["title"] + ": " + e.props["text"])
          .replace(/\u00a0/g, " ")
          .replace(/\u2060/g, ""),
      );
  const hours = (v: number): SmallFactData => ({
    ...night,
    spark: {
      ...trend,
      lines: [
        {
          ...{ key: "ore", name: "ore", values: [6, v], band: [7, 9] },
          sign: { unit: "h", name: "Sonno", band: { by: "norm" } },
        },
      ],
    },
  });
  it.each([
    [7.58, "Sonno 7 h 35: dentro la fascia consigliata, 7–9 h."],
    [6.25, "Sonno 6 h 15: 45 min sotto la fascia consigliata, 7–9 h."],
    [10.5, "Sonno 10 h 30: 1 h 30 sopra la fascia consigliata, 7–9 h."],
  ])("a night of %s hours against its band", async (v, text) => {
    const { page, tapOf } = await onPage(() => [hours(v)]);
    expect(said(page.draw())).toEqual([]);
    tapOf("sonno")();
    expect(said(page.draw())).toEqual([text]);
    page.leave();
  });
  it("with no chart its dial's bands; a tap on what opened says that in its place", async () => {
    const { page, tapOf } = await onPage(() => [night]);
    tapOf("sonno")();
    expect(said(page.draw())).toEqual([
      "Notte 23:15–06:50: a letto 15 min più tardi del solito (22:30–23:00), " +
        "sveglia come al solito (06:30–07:10).",
    ]);
    const all = page.draw();
    const hit = {
      closest: (s: string) => (s === ".k-at-hit" || s.startsWith("button") ? {} : null),
    };
    const key = all.find((e) => e.props["className"] === "k-at-hit")!;
    (key.props["onClick"] as () => void)();
    const box = all.find((e) => e.props["className"] === "k-sfact-grown")!;
    (box.props["onClick"] as (e: unknown) => void)({ target: hit });
    expect(said(page.draw())).toEqual([
      "Notte 00:00–07:00: di solito 00:00–07:00, la media delle 5 notti prima.",
    ]);
    page.leave();
  });
  it("a chart over time says its own, and with no band none", async () => {
    const cost = (band?: [number, number]): SmallFactData => ({
      ...day[1]!,
      trend: {
        ...{ ...trend, days },
        lines: [
          {
            ...{ key: "€", name: "€", values: [4, 5], ...(band ? { band } : {}) },
            sign: { unit: "€", name: "spesa", band: { by: "mean" } },
          },
        ],
      },
    });
    for (const [band, text] of [
      // euros keep their cents, as every price of the app
      [
        [4.5, 4.5],
        ["Spesa 5,00 €: ultimo punto il 30 nov. La media della settimana 4,50."],
      ],
      [undefined, []],
    ] as [[number, number] | undefined, string[]][]) {
      const { page, tapOf } = await onPage(() => [cost(band)]);
      tapOf("cost")();
      expect(said(page.draw())).toEqual(text);
      page.leave();
    }
  });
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
