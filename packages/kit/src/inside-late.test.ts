// What a tap draws comes late (W-237): asked for with no network, it is asked again at the tap. No
// DOM in node: the pieces run on a small React (`test-react.ts`), the late file fails once.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NutrientsData } from "./nutrient-rows";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
// the small React the pieces read, whichever module of it they were given
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));
const draw = <T>(piece: () => T): T => small.it!.draw(piece);

const asked = vi.hoisted(() => ({ n: 0 }));
const settle = () => new Promise((r) => setTimeout(r, 20));

const data: NutrientsData = {
  kcal: { v: 100 },
  macros: [{ key: "protein", v: 10 }],
  micros: {
    summary: "",
    groups: [
      {
        name: "Minerali",
        items: [{ key: "zn", name: "Zinco", v: 1, t: 10, unit: "mg" }],
      },
    ],
  },
} as unknown as NutrientsData;

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  asked.n = 0;
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal("document", small.it!.page);
  vi.doMock("./inside", () => {
    asked.n += 1;
    throw new Error("no network");
  });
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

describe("the late file, not there at the first ask", () => {
  it("a measure picked asks again", async () => {
    const { Nutrients } = await import("./Nutrients");
    draw(() => Nutrients({ data, focus: null }));
    await settle();
    expect(asked.n).toBe(1);
    draw(() => Nutrients({ data, focus: "protein" }));
    await settle();
    expect(asked.n).toBe(2);
  });

  it("the micros' label opened asks again", async () => {
    const { MicroSky } = await import("./MicroSky");
    const sky = () => draw(() => MicroSky({ micros: data.micros, reading: "food" }));
    const tree = sky();
    await settle();
    expect(asked.n).toBe(1);
    const bars = small.it!.find(tree, (p) => p["className"] === "k-msky-bars");
    (bars["onClick"] as () => void)();
    sky();
    await settle();
    expect(asked.n).toBe(2);
  });

  it("here at last, the piece is drawn", async () => {
    const { useInside } = await import("./inside-late");
    draw(() => useInside(null));
    await settle();
    vi.doMock("./inside", () => ({ ChoiceList: "here" }));
    draw(() => useInside("a tap"));
    await settle();
    expect(draw(() => useInside("a tap"))).toMatchObject({ ChoiceList: "here" });
  });
});

describe("a number not the thing's own (MOD-12)", () => {
  it("its source at rest stays in the head of its grown line", async () => {
    vi.doMock("./inside", () => ({}));
    const { MicroLabel } = await import("./MicroLabel");
    const raw = { unit: "mg", v: 1, planned: 0, t: 10, atLeast: false, zone: null };
    const bar = {
      key: "zn",
      sym: "Zn",
      name: "Zinco",
      amount: "1 mg",
      origin: "CIQUAL",
      raw,
    };
    const label = () =>
      draw(() =>
        MicroLabel({
          bars: [bar as never],
          day: false,
          whole: false,
          factorOf: () => null,
          held: null,
          onNo: () => {},
        }),
      );
    const line = (tree: unknown) => small.it!.find(tree, (p) => "onAbout" in p);
    expect(line(label())["origin"]).toBe("CIQUAL");
    (line(label())["onAbout"] as () => void)();
    await settle();
    expect(line(label())).toMatchObject({ about: true, origin: "CIQUAL" });
  });
});

describe("a pick taken back (W-251)", () => {
  it("«Annulla» shows the old value at once, not the pick again", async () => {
    const { useChosen } = await import("./chosen");
    const zn = (value: string) => draw(() => useChosen()).now("zn", value);
    draw(() => useChosen()).pick("zn", "table", "label", async () => null);
    expect(zn("table")).toBe("label");
    await settle();
    expect(zn("label")).toBe("label");
    expect(zn("table")).toBe("table");
  });
});
