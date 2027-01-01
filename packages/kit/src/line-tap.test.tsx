// The tap on a sign of a voto, of its large drawing, of a macro's kind (PAT-115, W-154): what it did
// it still does, and its sentence stands once in what it opens. No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CriteriaData } from "./Score";
import type { El } from "./test-react";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
  useId: () => "id",
}));
// with no page to move, a part goes back up at once
vi.mock("./growing", () => ({
  useGrowing: (g?: { set: (k: null) => void; leave: { current: unknown } }) => {
    if (g) g.leave.current = () => g.set(null);
    return { current: null };
  },
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));
beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal(
    "document",
    Object.assign(small.it!.page, { documentElement: { style: {} } }),
  );
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

type Props = Record<string, unknown>;
const words = (n: unknown): string =>
  Array.isArray(n)
    ? n.map(words).join("")
    : n && typeof n === "object" && "props" in n
      ? // a row's name is a piece of its own
        ((n as El).props["r"] as { name?: string } | undefined)?.name +
        words((n as El).props["children"])
      : typeof n === "string" || typeof n === "number"
        ? String(n)
        : "";
/** The page's elements, and on them: the parts grown, their sentence tiles, a key by its words. */
const on = (all: El[]) => {
  const named = (c: string) =>
    all.filter((e) => String(e.props["className"]).startsWith(c));
  return {
    all,
    parts: named("k-grownpart").length,
    // an explained tile whole from the start: the sentence
    says: all
      .filter((e) => (e.type as { name?: string }).name === "InfoTile")
      .filter((e) => (e.props["explain"] as Props | undefined)?.["open"])
      .map((e) => `${String(e.props["title"])}: ${String(e.props["text"])}`),
    key: (w: string) =>
      all.find(
        (e) => e.type === "button" && (words(e) + e.props["aria-label"]).includes(w),
      )!.props,
  };
};
const tap = (p: Props) => (p["onClick"] as () => void)();
const data: CriteriaData = {
  value: 60,
  parts: [
    { name: "densità", key: "density", score: 0.26, weight: 0.6, why: "Quanto porta." },
    { name: "limiti", key: "limits", score: 0.8, weight: 0.4 },
  ],
  missing: [],
  compare: { label: "Lidl", value: 71, scores: { density: 0.5, limits: 0.8 } },
};

describe("a criterion tapped", () => {
  const page = async (more: Props = {}) => {
    const { Score } = await import("./Score");
    const { createElement } = await import("react");
    return small.it!.onPage(() =>
      createElement(Score, { data, initialOpen: true, ...more }),
    );
  };
  const MINE =
    "Voto 26: 14 sotto «in parte», 40. 44 sotto «raggiunto», 70. 24 sotto «Lidl» (71 in tutto), qui 50.";
  it("its row grows as before, its signs said once; a second tap shuts it", async () => {
    const p = await page();
    expect(on(p.draw()).says).toEqual([]);
    tap(on(p.draw()).key("densità"));
    const open = on(p.draw());
    expect(open.key("densità")["aria-expanded"]).toBe(true);
    expect(open.parts).toBe(1);
    expect(open.says).toEqual([MINE]);
    // what it said before is still there
    expect(open.all.some((e) => e.props["text"] === "Quanto porta.")).toBe(true);
    tap(open.key("densità"));
    const shut = on(p.draw());
    expect([shut.parts, shut.says, shut.key("densità")["aria-expanded"]]).toEqual([
      0,
      [],
      false,
    ]);
    p.leave();
  });
  it("its column in the chart is the same tap", async () => {
    const p = await page();
    const wedge = on(p.draw()).all.find((e) => e.props["className"] === "k-voto-wedge")!;
    (wedge.props["onClickCapture"] as () => void)();
    expect(on(p.draw()).says).toEqual([MINE]);
    p.leave();
  });
  it("no words stand there: no legend, the other voto named only by the tap (PAT-115)", async () => {
    const p = await page();
    const { all } = on(p.draw());
    expect(all.some((e) => String(e.props["className"]).includes("k-voto-cmp"))).toBe(
      false,
    );
    expect(all.map((e) => words(e)).join(" ")).not.toMatch(/Lidl|meglio|peggio/);
    p.leave();
  });
  it("a list alone draws no line, so none is said (VIS-115)", async () => {
    const p = await page({ list: true });
    tap(on(p.draw()).key("densità"));
    const open = on(p.draw());
    expect([open.parts, open.says]).toEqual([1, []]);
    p.leave();
  });
});

describe("a column of the large drawing tapped (VIS-43)", () => {
  it("grows, says its voto against the 70, and shuts; another takes its place", async () => {
    const { Skyline } = await import("./Skyline");
    const { createElement } = await import("react");
    const parts = [
      { name: "Durata", score: 0.8, weight: 0.65 },
      { name: "Regolarità", score: 0.5, weight: 0.35 },
    ];
    const p = small.it!.onPage(() => createElement(Skyline, { fam: "sleep", parts }));
    expect(on(p.draw()).parts).toBe(0);
    tap(on(p.draw()).key("Durata"));
    let now = on(p.draw());
    expect([now.parts, now.says]).toEqual([1, ["Durata 80: 10 sopra «raggiunto», 70."]]);
    expect(now.key("Durata")["aria-expanded"]).toBe(true);
    tap(now.key("Regolarità"));
    now = on(p.draw());
    expect([now.parts, now.says]).toEqual([
      1,
      ["Regolarità 50: 20 sotto «raggiunto», 70."],
    ]);
    expect(now.key("Durata")["aria-expanded"]).toBe(false);
    tap(now.key("Regolarità"));
    expect(on(p.draw()).parts).toBe(0);
    p.leave();
  });
});

describe("a macro's kind tapped (PAT-13)", () => {
  it("its marks said in the part that says what it is; no mark, no sentence", async () => {
    const { MacroColumns } = await import("./NutrientColumns");
    const { nutrientsL1 } = await import("./nutrient-rows");
    const { createElement } = await import("react");
    const m = nutrientsL1({
      macros: [
        {
          key: "fat",
          v: 60,
          parts: { n3: 0.8, mufa: 20 },
          partZones: {
            n3: [
              { from: 0, level: "bad" },
              { from: 1.5, level: "good" },
            ],
          },
        },
      ],
    }).macros[0]!;
    const p = small.it!.onPage(() => createElement(MacroColumns, { m }));
    tap(on(p.draw()).key("omega-3"));
    let now = on(p.draw());
    expect(now.key("omega-3")["aria-expanded"]).toBe(true);
    expect([now.parts, now.says.map((s) => s.replace(/\u00a0/g, " "))]).toEqual([
      1,
      ["Omega-3 0,8 g: 0,7 sotto il fabbisogno del giorno, consigliato 1,5."],
    ]);
    tap(now.key("omega-3"));
    expect(on(p.draw()).parts).toBe(0);
    tap(on(p.draw()).key("monoinsaturi"));
    now = on(p.draw());
    expect([now.parts, now.says]).toEqual([1, []]);
    p.leave();
  });
});
