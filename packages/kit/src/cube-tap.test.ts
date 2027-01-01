// A sign touched on the cube does what it did and says itself in one tile (PAT-115, W-211).
// No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CubeData, CubeHands, CubePart, CubeSet } from "./Cube";
import type { El } from "./test-react";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

const ws = (kg: number, reps: number, pct: number, more: Partial<CubeSet> = {}) => ({
  work: kg * reps,
  label: reps + " × " + kg + " kg",
  load: String(kg),
  pct,
  reps,
  ...more,
});
const part = (key: string, group: string): CubePart => ({
  key,
  name: key,
  groups: [group],
  sets: [ws(60, 8, 0.9), ws(70, 6, 1.02, { record: true })],
  plan: [ws(60, 8, 0.9), ws(60, 8, 0.9), ws(50, 8, 0.8)],
  last: [ws(50, 8, 0.8)],
  before: "80 kg",
  over: [70, 75, 82],
  best: { value: "82 kg", record: true, delta: 2 },
});
const D: CubeData = {
  parts: [part("panca", "petto"), part("rematore", "schiena")],
  groups: [
    { name: "petto", sets: 8, band: [10, 20] },
    { name: "schiena", sets: 14, band: [10, 20] },
  ],
  sessions: [900, 1000, 1800].map((work, i) => ({
    work,
    parts: { panca: work / 2, rematore: work / 2 },
    ...(i === 2 ? { today: true } : {}),
  })),
  words: {
    sets: "Le serie",
    parts: "Per esercizio",
    time: "Nel tempo",
    done: "fatto",
    plan: "previsto",
    last: "l'ultima volta",
    record: "record",
    ton: "t",
    e1rm: "e1RM",
    count: "serie",
    weekCap: "",
    timeCap: "volume",
  },
};

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  // no sheet: nothing takes time to leave
  // what follows a tile as it shuts turns at the browser’s pace: nothing turns here
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  vi.stubGlobal(
    "document",
    Object.assign(small.it!.page, {
      querySelector: () => null,
      documentElement: { style: {} },
    }),
  );
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

async function onPage(hands: CubeHands = {}) {
  const { createElement } = await import("react");
  const { Cube } = await import("./Cube");
  const page = small.it!.onPage(() => createElement(Cube, { d: D, ...hands }));
  const all = (is: (e: El) => boolean) => page.draw().filter(is);
  const cls = (e: El) => String(e.props["className"] ?? "");
  /** The keys that grow, by what they grow. */
  const key = (of: string) =>
    all((e) => e.type === "button" && e.props["data-grow"] === of)[0];
  const click = (e: El | undefined, event: object = {}) =>
    (e!.props["onClick"] as (x: unknown) => void)({
      detail: 0,
      target: { closest: () => null },
      currentTarget: { querySelector: () => null },
      ...event,
    });
  return {
    key,
    click,
    /** The part has its element, as in a browser: its own way out can run. */
    drawn: () => {
      const el = all((e) => cls(e).startsWith("k-grownpart"))[0]!;
      (el.props["ref"] as { current: unknown }).current = { contains: () => false };
    },
    chip: (word: string) =>
      click(all((e) => cls(e).includes("k-chip") && e.props["children"] === word)[0]),
    parts: () => all((e) => cls(e).startsWith("k-cubepart")),
    legend: (k: string) => all((e) => cls(e).startsWith("k-cubekey") && e.key === k)[0]!,
    root: () => cls(all((e) => cls(e).startsWith("k-cube"))[0]!),
    /** Every word that stands on the cube. */
    written: () => all(() => true).flatMap((e) => e.props["children"]),
    said: () =>
      all((e) => "said" in e.props)
        .map((e) => e.props["said"] as { title: string; text: string })
        .map((x) => (x.title + ": " + x.text).replace(/\u00a0/g, " ")),
  };
}
const open = (e: El | undefined) => e?.props["aria-expanded"];

describe("the cube says its signs where they are touched (PAT-115)", () => {
  it("at rest no sentence, no legend, no word on the record's line", async () => {
    const c = await onPage();
    c.chip("Le serie");
    expect(c.said()).toEqual([]);
    expect(open(c.key("run"))).toBe(false);
    expect(c.written()).not.toContain("record");
    expect(c.written()).not.toContain("previsto");
    expect(c.written()).not.toContain("l'ultima volta");
  });

  it("a column of the overview opens its exercise, which says that column", async () => {
    const onPick = vi.fn();
    const c = await onPage({ onPick });
    c.chip("Le serie");
    c.click(c.parts()[0], { target: { closest: () => ({ dataset: { set: "0" } }) } });
    expect(onPick).toHaveBeenCalledWith("panca");
    expect(c.root()).toContain("zoom");
    expect(open(c.key("set:0"))).toBe(true);
    expect(open(c.key("set:1"))).toBe(false);
    expect(c.said()).toHaveLength(1);
    expect(c.said()[0]).toMatch(
      /^Fatto 8 × 60 kg: Come previsto\. L’ultima volta 8 × 50 kg/,
    );
  });

  it("touched between two columns it says its highest set", async () => {
    const c = await onPage();
    c.chip("Le serie");
    c.click(c.parts()[1]);
    expect(open(c.key("set:1"))).toBe(true);
    expect(c.said()[0]).toContain("È un record, prima era 80 kg");
  });

  it("an exercise picked by its name has no sign under the finger: nothing is said", async () => {
    const c = await onPage();
    c.chip("Le serie");
    c.click(c.parts()[0]);
    expect(c.said()).toHaveLength(1);
    c.click(c.legend("rematore"));
    expect(c.root()).toContain("zoom");
    expect(c.said()).toEqual([]);
  });

  it("zoomed, a set touched is still handed to the keys, and says itself; again, it shuts", async () => {
    const onSet = vi.fn();
    const c = await onPage({ start: "panca", onSet });
    expect(c.said()).toEqual([]);
    c.click(c.key("set:2"));
    expect(onSet).toHaveBeenCalledWith("panca", 2);
    expect(c.said()).toEqual(["Da fare 8 × 50 kg: 80 % del record di prima, 80 kg."]);
    c.drawn();
    c.click(c.key("set:2"));
    expect(c.said()).toEqual([]);
    expect(open(c.key("set:2"))).toBe(false);
  });

  it("with no keys to act on it (read only) a set says itself all the same", async () => {
    const c = await onPage({ start: "panca" });
    c.click(c.key("set:1"));
    expect(c.said()).toHaveLength(1);
    c.click(c.key("over"));
    expect(c.said()).toHaveLength(1);
    expect(c.said()[0]).toMatch(/^Tendenza in 3 sessioni: /);
  });

  it("the run nearest the finger is lit in every chart and says itself", async () => {
    const c = await onPage({ start: "panca" });
    const svg = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 32 }),
    };
    const at = (x: number, y: number) => ({
      detail: 1,
      clientX: x,
      clientY: y,
      currentTarget: { querySelector: () => svg },
    });
    c.click(c.key("run"), at(200, 2));
    expect(c.root()).toContain("run-plan");
    expect(c.said()[0]).toMatch(/^Previsto 1\.360 kg: /);
    // another line of the same tile takes its place
    c.click(c.key("run:plan"), at(200, 25));
    expect(c.root()).toContain("run-last");
    expect(c.said()).toHaveLength(1);
    c.drawn();
    c.click(c.key("run:last"), at(200, 25));
    expect(c.root()).not.toContain("run-");
    expect(c.said()).toEqual([]);
  });

  it("by the keyboard the runs come one after the other, then it shuts", async () => {
    const c = await onPage({ start: "panca" });
    const seen: string[] = [];
    for (const k of ["run", "run:done", "run:plan"]) {
      c.click(c.key(k));
      seen.push(c.said()[0]!.split(" ")[0]!);
    }
    expect(seen).toEqual(["Fatto", "Previsto", "L’ultima"]);
    c.drawn();
    c.click(c.key("run:last"));
    expect(c.said()).toEqual([]);
  });

  it("an exercise's tile is still picked, and its sentence goes with the pick", async () => {
    const onPick = vi.fn();
    const c = await onPage({ onPick });
    c.chip("Per esercizio");
    c.click(c.key("part:panca"));
    expect(onPick).toHaveBeenLastCalledWith("panca");
    expect(open(c.key("part:panca"))).toBe(true);
    expect(c.said()).toHaveLength(1);
    c.drawn();
    c.click(c.key("part:panca"));
    expect(onPick).toHaveBeenLastCalledWith(null);
    expect(c.said()).toEqual([]);
  });

  it("put back after its sentence was shut, a pick does not say itself again", async () => {
    const c = await onPage();
    c.chip("Nel tempo");
    c.click(c.key("group:petto"));
    expect(c.key("group:petto")!.props["aria-pressed"]).toBe(true);
    expect(c.said()[0]).toContain("Petto in 7 giorni 8 serie: 2 sotto");
    c.chip("Nel tempo");
    expect(c.said()).toEqual([]);
    c.click(c.key("group:petto"));
    expect(c.key("group:petto")!.props["aria-pressed"]).toBe(false);
    expect(c.said()).toEqual([]);
  });

  it("the sessions' columns say their trend; another cut takes the sentence away", async () => {
    const c = await onPage();
    c.chip("Nel tempo");
    c.click(c.key("time"));
    expect(c.said()[0]).toMatch(/^Tendenza in 3 sessioni: Da 0,8 t a 1,7 t\./);
    c.chip("Per esercizio");
    expect(c.said()).toEqual([]);
  });
});
