// The day's card says its signs where they are touched (PAT-115). No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DayCardData } from "./DayCard";
import type { El } from "./test-react";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

const pts: [number, number][] = [
  [0, 0],
  [1440, 1920],
];
const DAY: DayCardData = {
  title: "Oggi",
  now: 720,
  score: null,
  energy: {
    pasti: [
      { key: "a", name: "Pranzo", kcal: 900, m: 480 },
      { key: "b", name: "Cena", kcal: 600, m: 1200, planned: true },
    ],
    target: 2100,
    tone: "",
    spend: { end: 1920, sd: 150, sofar: 960 },
    parts: [
      { key: "base", title: "Base", kcal: 1920, fam: "body", glyph: { fam: "body" } },
    ],
    range: null,
  },
  hours: {
    from: 0,
    to: 1440,
    now: 720,
    meals: [{ m: 480, kcal: 900, c: "" }],
    pieces: [{ key: "base", fam: "body", glyph: { fam: "body" }, pts }],
    lanes: [],
  },
  nutrients: { macros: [] },
  facts: [],
};

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal(
    "document",
    Object.assign(small.it!.page, { documentElement: { style: {} } }),
  );
  // the hours' two readings turn at the browser's pace: nothing turns here
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

async function onPage() {
  const { createElement } = await import("react");
  const { DayCard } = await import("./DayCard");
  const page = small.it!.onPage(() => createElement(DayCard, { d: DAY }));
  const button = (has: string) =>
    page
      .draw()
      .find(
        (e: El) => e.type === "button" && String(e.props["className"]).includes(has),
      )!;
  return {
    button,
    /** The sentences that stand on the page. */
    said: () =>
      page
        .draw()
        .filter((e) => "said" in e.props)
        .map((e) => e.props["said"] as { title: string; text: string })
        .map((x) => (x.title + ": " + x.text).replace(/\u00a0/g, " ")),
    /** A tap on a key, on the bar named. */
    tap: (has: string, bar?: string) =>
      (button(has).props["onClick"] as (e: unknown) => void)({
        target: { closest: () => (bar ? { dataset: { bar } } : null) },
        currentTarget: { getBoundingClientRect: () => ({ top: 0 }) },
        detail: 0,
      }),
  };
}

describe("the day's card says its signs where they are touched (PAT-115)", () => {
  it("at rest no sentence; the balance touched says it", async () => {
    const { said, tap, button } = await onPage();
    expect(said()).toEqual([]);
    tap("k-bal");
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain("In tutto 1.500 kcal: mangiato 900 e previsto 600");
    expect(button("k-bal").props["aria-expanded"]).toBe(true);
  });
  it("a bar touched still swaps pasti and macro, and says itself in the same touch", async () => {
    const { said, tap, button } = await onPage();
    tap("k-dc-hit", "spent");
    expect(button("k-dc-hit").props["aria-pressed"]).toBe(true);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain("consumato 960 e atteso 960");
    tap("k-dc-hit", "eaten");
    expect(button("k-dc-hit").props["aria-pressed"]).toBe(false);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain("mangiato 900 e previsto 600");
  });
  it("the hours, once open, say the balance by now", async () => {
    const { said, tap } = await onPage();
    tap("k-hours-key");
    expect(said()).toEqual([]);
    tap("k-hours-say");
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain("60 sotto il consumo fin qui, stimato 960.");
  });
});
