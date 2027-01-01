// A chart touched says its signs, and still does what the touch did (PAT-115). No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "./Progress";
import type { El } from "./test-react";
import type { TrendData } from "./Trend";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal(
    "document",
    Object.assign(small.it!.page, {
      querySelector: () => null,
      documentElement: { style: {} },
    }),
  );
  // no stylesheet, so no move to wait for: a part shut is gone at once
  // what follows a tile as it shuts turns at the browser’s pace: nothing turns here
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

const has = (e: El, cls: string) =>
  String(e.props["className"] ?? "")
    .split(" ")
    .includes(cls);

async function onPage(piece: "Trend" | "Progress", d: unknown) {
  const { createElement } = await import("react");
  const C = (piece === "Trend" ? await import("./Trend") : await import("./Progress"))[
    piece as never
  ] as () => null;
  const page = small.it!.onPage(() => createElement(C, { d } as never));
  const draw = () => {
    const all = page.draw();
    // the part is on the page: its `ref` holds it, as React's does
    for (const e of all)
      if (has(e, "k-grownpart"))
        (e.props["ref"] as { current: unknown }).current ??= { contains: () => false };
    return all;
  };
  const key = () =>
    draw().find((e) => has(e, piece === "Trend" ? "k-trendpick" : "k-at-hit"))!;
  return {
    draw,
    open: () => key().props["aria-expanded"],
    label: () => String(key().props["aria-label"]),
    /** The sentences that stand on the page. */
    said: () =>
      draw()
        .filter((e) => "said" in e.props)
        .map((e) => e.props["said"] as { title: string; text: string })
        .map((x) => (x.title + ": " + x.text).replace(/\u00a0/g, " ")),
    /** A tap at `x`; none: the keyboard's. */
    tap: (x?: number) =>
      (key().props["onClick"] as (e: unknown) => void)({
        detail: x === undefined ? 0 : 1,
        clientX: x ?? 0,
        currentTarget: { getBoundingClientRect: () => ({ left: 0 }) },
      }),
    arrow: (to: string) =>
      (key().props["onKeyDown"] as (e: unknown) => void)({
        key: to,
        preventDefault: () => {},
      }),
  };
}

const LIFT: TrendData = {
  days: ["2026-11-01", "2026-11-15", "2026-11-30"],
  lines: [
    {
      key: "forza",
      name: "Forza",
      values: [60, 64, 68],
      says: [
        { text: "60 kg" },
        { text: "64 kg", was: "60" },
        { text: "68 kg", was: "64" },
      ],
    },
    {
      key: "volume",
      name: "Volume",
      values: [3, 6, 7],
      dashed: true,
      says: [3, 6, 7].map((n) => ({ text: n + " serie" })),
    },
  ],
  windows: [90],
  words: { window: "ultimi {n} giorni", chart: "nel tempo" },
  glyph: { fam: "train" },
};
const STEPS: TrendData = {
  ...LIFT,
  lines: [
    {
      key: "steps",
      name: "Passi",
      values: [5000, 7000, 8412],
      band: [8000, 8000],
      sign: { unit: "", band: { by: "goal" } },
    },
  ],
};

describe("Trend touched (PAT-115, W-154)", () => {
  it("the day is still picked and its tiles still say it; the same touch says the signs", async () => {
    const t = await onPage("Trend", LIFT);
    expect([t.said(), t.open()]).toEqual([[], false]);
    t.tap(1000);
    expect(t.label()).toContain("Forza 68 kg");
    expect(t.open()).toBe(true);
    expect(t.said()).toEqual([
      "Forza 68 kg: la volta prima 64. Volume 7 serie, linea tratteggiata.",
    ]);
  });
  it("another day changes the sentence; the same day again lets both go", async () => {
    const t = await onPage("Trend", LIFT);
    t.tap(1000);
    t.tap(0);
    expect(t.said()).toEqual(["Forza 60 kg: Volume 3 serie, linea tratteggiata."]);
    t.tap(0);
    expect([t.said(), t.open()]).toEqual([[], false]);
    expect(t.label()).not.toContain("Forza 60 kg");
  });
  it("by the keyboard: Enter says the last day, the arrows walk and it follows", async () => {
    const t = await onPage("Trend", LIFT);
    t.arrow("ArrowLeft");
    expect(t.said()).toEqual([]);
    t.tap();
    expect(t.said()[0]).toContain("Forza 68 kg");
    t.arrow("ArrowLeft");
    expect(t.said()).toHaveLength(1);
    expect(t.said()[0]).toContain("Forza 64 kg");
  });
  it("a chart whose lines do not say their days: the last point, no day picked; again, shut", async () => {
    const t = await onPage("Trend", STEPS);
    t.tap(0);
    expect(t.said()).toEqual([
      "Passi 8.412: ultimo punto il 30 nov. Il tuo obiettivo 8.000.",
    ]);
    expect([t.open(), t.label()]).toEqual([true, "nel tempo"]);
    t.tap(0);
    expect([t.said(), t.open()]).toEqual([[], false]);
  });
  it("no word beside a line's sample: the head is its icon", async () => {
    const t = await onPage("Trend", STEPS);
    expect(t.draw().some((e) => has(e, "k-chead-line"))).toBe(false);
  });
});

describe("Progress touched (PAT-115, W-154)", () => {
  const ground = (v: number) => ({
    p: "ground" as const,
    smooth: [70, v],
    lo: 60,
    hi: 80,
    goal: 72,
    says: { unit: "kg", name: "peso", goal: { by: "goal" as const } },
  });
  const one: ProgressData = {
    fam: "fam-body",
    name: "Peso",
    value: "76",
    say: "",
    levels: [{ name: "28 giorni", panels: [ground(76)] }],
  };
  it("one level: said at a tap, shut at the next", async () => {
    const p = await onPage("Progress", one);
    expect([p.said(), p.open()]).toEqual([[], false]);
    p.tap(1);
    expect([p.said(), p.open()]).toEqual([["Peso 76 kg: il tuo obiettivo 72."], true]);
    p.tap(1);
    expect([p.said(), p.open()]).toEqual([[], false]);
  });
  it("more levels: the tap still goes to the next, and says the signs of the one it opens", async () => {
    const p = await onPage("Progress", {
      ...one,
      name: "Livelli",
      levels: [
        { name: "a", panels: [ground(76)] },
        { name: "b", panels: [ground(75)] },
        { name: "c", panels: [{ p: "facts", facts: [{ v: "1", w: "x" }] }] },
      ],
    });
    p.tap(1);
    expect(p.label()).toContain("b: tocca per c");
    expect(p.said()).toEqual(["Peso 75 kg: il tuo obiettivo 72."]);
    // no sign there: nothing to say
    p.tap(1);
    expect(p.label()).toContain("c: tocca per a");
    expect([p.said(), p.open()]).toEqual([[], false]);
    p.tap(1);
    expect(p.said()).toEqual(["Peso 76 kg: il tuo obiettivo 72."]);
  });
});
