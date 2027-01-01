// A macro's ring grows into one area with all it knows, all tiles (W-273, PAT-13, `kinds.md` 9; the
// picture the user picked on 26 Dec).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutWords } from "./About";
import type { Grown } from "./grown";
import { MeasurePart } from "./GrownPart";
import type { NutrientsData } from "./nutrient-rows";
import type { NumberSource } from "./number-source";

const words = {
  "nutrient:fat": {
    what: "Il totale, per 100 g.",
    touches: "«Qualità dei grassi».",
    source: "Reg. UE 1169/2011",
    how: "/come",
  },
  "nutrient:protein": { what: "Il totale.", touches: "" },
  "nutrient:kcal": { what: "Le calorie.", touches: "il bersaglio.", how: "/come" },
};
const data: NutrientsData = {
  kcal: { v: 600 },
  macros: [
    { key: "protein", v: 21 },
    { key: "fat", v: 50 },
  ],
  limits: [{ key: "sat", v: 13, t: 22 }],
};
const from: NumberSource = {
  word: "etichetta",
  choose: {
    label: "Da dove viene",
    value: "label",
    options: [
      { value: "label", label: "etichetta" },
      { value: "table", label: "tabella" },
      { value: "estimate", label: "stima" },
    ],
    save: async () => null,
  },
};
const grown = {
  at: { current: null },
  leave: { current: null },
  byHand: { current: false },
  shut: () => {},
} as unknown as Grown;
/** The small tile, by its label alone. */
const small = (html: string) =>
  /<button[^>]*aria-expanded="(\w+)"[^>]*Cos’è: [^>]*>/.exec(html)?.[1];
/** Each line's tiles. */
const lines = (html: string) =>
  html.split('<div class="k-grownline">').slice(1).map(tiles);
const draw = (k: string, more: Partial<Parameters<typeof MeasurePart>[0]> = {}) =>
  renderToStaticMarkup(
    <AboutWords words={words}>
      <MeasurePart {...{ grown, data, k, from }} {...more} />
    </AboutWords>,
  );
/** Each tile's words, in order. */
const tiles = (html: string) =>
  [...html.matchAll(/<span class="k-readtile">|<button/g)].map((m, i, all) =>
    html
      .slice(m.index, all[i + 1]?.index)
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  );

describe("what a macro's ring grows into (W-273)", () => {
  it("two thin lines: the limit with the rest, the source with the small tile; no rule yet", () => {
    expect(lines(draw("fat"))).toEqual([
      ["saturi 13 g su 22", "insaturi 37 g"],
      ["etichetta", "tabella", "stima", ""],
    ]);
    expect(small(draw("fat"))).toBe("false");
    for (const said of ["il totale", "conta in", "fonte", "contano nel voto"])
      expect(draw("fat")).not.toContain(said);
    expect(draw("fat")).toContain("width:59.1%");
    expect(draw("fat").match(/aria-pressed="true"/g)).toHaveLength(1);
  });
  it("a macro with no limit: one line", () => {
    expect(lines(draw("protein"))).toEqual([["etichetta", "tabella", "stima", ""]]);
  });
  it("no source to choose (a pasto): the small tile ends the limit's line", () => {
    const html = draw("fat", { from: undefined });
    expect(lines(html)).toEqual([["saturi 13 g su 22", "insaturi 37 g", ""]]);
    expect(small(html)).toBe("false");
  });
  it("nothing else to say: the rule stands at once, behind no tile", () => {
    for (const [k, said] of [
      ["kcal", ["Kcal le calorie", "conta in il bersaglio"]],
      ["protein", ["Proteine il totale"]],
    ] as const) {
      const html = draw(k, { from: undefined });
      expect(tiles(html)).toEqual(said);
      expect(small(html)).toBeUndefined();
    }
  });
  it("a number whose word no choice says keeps it, on the source's line", () => {
    expect(lines(draw("protein", { from: { word: "tuo" } }))).toEqual([
      ["numero tuo", ""],
    ]);
  });
  it("a typed number: its word is the choice on, first among them, on the same line", () => {
    const choose = { ...from.choose!, value: "own" };
    const html = draw("protein", { from: { word: "tuo", choose } });
    expect(lines(html)).toEqual([["tuo", "etichetta", "tabella", "stima", ""]]);
    expect(html).toMatch(/aria-pressed="true"[^>]*>tuo</);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
  it("no words of its own: no small tile that opens nothing", () => {
    const html = renderToStaticMarkup(
      <AboutWords words={{}}>
        <MeasurePart {...{ grown, data, k: "fat", from }} />
      </AboutWords>,
    );
    expect(small(html)).toBeUndefined();
  });
  it("the rest of the fats never comes from a number that is not whole", () => {
    const fat = (m: object, l: object = {}) =>
      draw("fat", {
        data: {
          macros: [{ key: "fat", v: 50, ...m }],
          limits: [{ key: "sat", v: 13, t: 22, ...l }],
        },
      });
    expect(fat({ parts: { trans: 2 } })).toContain("<b>insaturi</b> 35");
    for (const html of [fat({ atLeast: true }), fat({}, { atLeast: true })]) {
      expect(html).toContain("<b>saturi</b>");
      expect(html).not.toContain("insaturi");
    }
    expect(fat({}, { unknown: true })).not.toContain("saturi");
  });
  it("a day, which has no halves, has its bar and its kinds in it too", () => {
    const kinds = { macros: [{ key: "fat" as const, v: 9, parts: { mufa: 9 } }] };
    const html = draw("fat", { data: kinds, day: true });
    expect(html).toContain("k-ringbar");
    expect(html.match(/Cos’è: Grassi/g)).toHaveLength(1);
    expect(html).toContain("monoinsaturi");
    expect(draw("fat", { data: kinds })).not.toContain("monoinsaturi");
  });
  it("a ring with signs says them in one info tile, first; one with none does not (PAT-115)", () => {
    const zones = [
      { from: 0, level: "bad" as const },
      { from: 60, level: "good" as const },
      { from: 90, level: "fair" as const },
    ];
    const signed = { macros: [{ key: "fat" as const, v: 50, planned: 4, zones }] };
    const html = draw("fat", { data: signed }).replace(/\u00a0/g, " ");
    expect(html.match(/k-infotile/g)).toHaveLength(1);
    expect(html).toContain("In tutto 54 g");
    expect(html).toContain("6 sotto la fascia consigliata, 60–90 g");
    expect(html.indexOf("k-infotile")).toBeLessThan(html.indexOf("k-grownline"));
    expect(draw("fat")).not.toContain("k-infotile");
  });
});
