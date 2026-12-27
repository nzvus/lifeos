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
  it("the picture's tiles first, in its order; then what the app said already", () => {
    expect(tiles(draw("fat"))).toEqual([
      "saturi 13 g su 22",
      "insaturi 37 g",
      "contano nel voto",
      "etichetta",
      "tabella",
      "stima",
      "Grassi il totale, per 100 g",
      "conta in «Qualità dei grassi»",
      "fonte Reg. UE 1169/2011",
    ]);
    expect(draw("fat")).toContain("width:59.1%");
    expect(draw("fat").match(/aria-pressed="true"/g)).toHaveLength(1);
  });
  it("a macro with no limit, one no score reads: neither is said", () => {
    expect(tiles(draw("protein"))).toEqual([
      "etichetta",
      "tabella",
      "stima",
      "Proteine il totale",
    ]);
  });
  it("the kcal's bar: the same piece, no part of its own", () => {
    expect(tiles(draw("kcal", { from: undefined }))).toEqual([
      "contano nel voto",
      "Kcal le calorie",
      "conta in il bersaglio",
    ]);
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
    expect(html).toContain("monoinsaturi");
    expect(draw("fat", { data: kinds })).not.toContain("monoinsaturi");
  });
});
