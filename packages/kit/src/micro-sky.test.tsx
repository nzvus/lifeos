import { describe, expect, it } from "vitest";
import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { MicroSky } from "./MicroSky";
import { measureEditor } from "./MeasureNumber";
import { PartLightContext } from "./part-light";
import { MacroRings } from "./MacroRings";
import { microSky, DAY_SCALE } from "./micro-sky";
import { withMoves } from "./nutrient-rows";
import type { NutrientsData } from "./nutrient-rows";

const micros: NonNullable<NutrientsData["micros"]> = {
  summary: "1 su 2 coperti · stime",
  groups: [
    {
      name: "Vitamine",
      items: [{ key: "folate", name: "Folati", v: 150, t: 300, unit: "µg" }],
    },
    {
      name: "Minerali",
      items: [
        {
          key: "fe",
          name: "Ferro",
          v: 22,
          t: 11,
          unit: "mg",
          zones: [
            { from: 0, level: "bad" },
            { from: 11, level: "good" },
            { from: 40, level: "bad" },
          ],
        },
        { name: "Iodio", v: 50, t: null, unit: "µg" },
      ],
    },
  ],
};
const limits: NonNullable<NutrientsData["limits"]> = [
  { key: "sugars", v: 40, t: 50 },
  {
    key: "salt",
    v: 3,
    planned: 1,
    t: 5,
    zones: [
      { from: 0, level: "good" },
      { from: 5, level: "bad" },
    ],
  },
];

describe("MicroSky: the micros' skyline in every card (VIS-50; Q-236 (a), Q-249 (a))", () => {
  it("sale in sodium's place, never both (rule 03)", () => {
    const withNa = {
      summary: "",
      groups: [
        {
          name: "Minerali",
          items: [
            { name: "Sodio", v: 1000, t: 2000, unit: "mg" },
            { name: "Ferro", v: 5, t: 11, unit: "mg" },
          ],
        },
      ],
    };
    expect(microSky(withNa, limits, "day").bars.map((b) => b.sym)).toEqual([
      "Sale",
      "Fe",
    ]);
    // the week's mean of a limit, a tick in the day (FD-36)
    const meanL = [{ key: "salt" as const, v: 3, t: 5, mean: 6 }];
    expect(microSky(withNa, meanL, "day").bars[0]!.mean).toBeCloseTo(6 / 5 / DAY_SCALE);
    expect(microSky(withNa, meanL, "food").bars[0]!.mean).toBeNull();
  });
  it("sale first as the one limit when no sodium is known; zuccheri left to the rings' arcs (rule 03)", () => {
    const { bars } = microSky(micros, limits, "day");
    expect(bars.map((b) => b.sym)).toEqual(["Sale", "B9", "Fe", "I"]);
    expect(bars[0]!.limit).toBe(true);
    // eaten + planned against the ceiling
    expect(bars[0]!.share).toBe("80%");
  });
  it("a cibo's sale edited on its bar, as the micros (W-52 (1), Q-239 (a)): each bar names its field", () => {
    const { bars } = microSky(micros, [{ key: "salt" as const, v: 1.2, t: 5 }], "food");
    expect(bars[0]!.edit).toEqual({ field: "salt", raw: 1.2 });
    expect(bars.find((b) => b.sym === "Fe")!.edit).toEqual({
      field: "micro:fe",
      raw: 22,
    });
  });
  it("a food: each bar its share of the need, capped at the top, no verdict", () => {
    const { bars, summary } = microSky(micros, undefined, "food");
    const fe = bars.find((b) => b.sym === "Fe")!;
    expect(fe.h).toBe(1);
    expect(fe.share).toBe("200%");
    expect(fe.level).toBeNull();
    expect(fe.band).toBeNull();
    expect(bars.find((b) => b.sym === "B9")!.h).toBe(0.5);
    expect(summary).toBeNull();
  });
  it("the day: the scale to 150 %, the zone's colour, the good zone as a band", () => {
    const { bars, summary } = microSky(micros, undefined, "day");
    const fe = bars.find((b) => b.sym === "Fe")!;
    expect(fe.h).toBeCloseTo(1); // 200 % capped at the scale's 150 %
    expect(fe.level).toBe("good");
    expect(fe.color).toBe("var(--heat-good)");
    expect(fe.band!.lo).toBeCloseTo(1 / DAY_SCALE);
    expect(fe.band!.hi).toBe(1);
    expect(bars.find((b) => b.sym === "B9")!.h).toBeCloseTo(0.5 / DAY_SCALE);
    expect(summary).toBe("1 su 2 coperti · stime");
  });
  it("the previsto: the fill is the fatto, the hatch where the day will end, judged there (FD-34, W-142)", () => {
    const zones = [
      { from: 0, level: "bad" as const },
      { from: 11, level: "good" as const },
    ];
    const planned: NonNullable<NutrientsData["micros"]> = {
      summary: "",
      groups: [
        {
          name: "Minerali",
          items: [
            { key: "fe", name: "Ferro", v: 5.5, planned: 5.5, t: 11, unit: "mg", zones },
            { name: "Caffeina", v: 100, t: 400, unit: "mg", limit: true },
          ],
        },
      ],
    };
    // the limits first, a gap after the last of them (Q-480 (a))
    const [caf, fe] = microSky(planned, undefined, "day").bars;
    expect([caf!.gap, fe!.gap]).toEqual([true, undefined]);
    expect([fe!.h, fe!.plan]).toEqual([0.5 / DAY_SCALE, 1 / DAY_SCALE]);
    expect([fe!.level, fe!.amount, fe!.share]).toEqual([
      "good",
      "→\u00a011\u00a0mg",
      "100%",
    ]);
    // nothing planned: no hatch; a limit says so (W-143)
    expect([caf!.plan, caf!.limit, fe!.limit]).toEqual([null, true, false]);
    const html = renderToStaticMarkup(<MicroSky micros={planned} reading="day" />);
    expect(html.match(/class="pl"/g)).toHaveLength(1);
    expect(html).toContain('class="k-msky-col limit gap"');
  });

  it("without a target: an empty bar, its amount, no share", () => {
    const i = microSky(micros, undefined, "food").bars.find((b) => b.sym === "I")!;
    expect(i.h).toBe(0);
    expect(i.share).toBeNull();
    expect(i.amount).toContain("µg");
  });
  it("at rest the bars only; the label (Etichetta) open shows name, amount and share", () => {
    const shut = renderToStaticMarkup(
      <MicroSky micros={micros} limits={limits} reading="day" />,
    );
    expect(shut).toContain("k-msky-bars");
    expect(shut).toContain('aria-expanded="false"');
    expect(shut).not.toContain("k-msky-label");
    expect(shut).toContain("1 su 2 coperti");
    const open = renderToStaticMarkup(
      <MicroSky micros={micros} limits={limits} reading="food" open />,
    );
    expect(open).toContain("k-msky-label");
    expect(open).toContain("Ferro");
    expect(open).toContain("200%");
    expect(open).toContain("% del fabbisogno");
  });
  it("nothing to draw: nothing", () => {
    expect(renderToStaticMarkup(<MicroSky micros={undefined} reading="day" />)).toBe("");
  });
  it("a lit ingredient with its stati (Q-334 A): its own amounts, its factor beside them, the height as bought", () => {
    const foods = [
      {
        key: "l1",
        name: "Patate",
        amount: "271 g",
        kcal: 200,
        macros: {},
        micros: { folate: 44, fe: 0 },
      },
    ];
    const html = renderToStaticMarkup(
      <PartLightContext.Provider
        value={{
          lit: "l1",
          set: () => {},
          factors: { of: "l1", by: { folate: { kept: 75, band: "0,65–0,90" } } },
          setFactors: () => {},
        }}
      >
        <MicroSky micros={micros} reading="food" open foods={foods} />
      </PartLightContext.Provider>,
    );
    expect(html).toContain("44");
    expect(html).not.toContain("Ferro"); // none of it in this food: no cell
    expect(html).toContain("×0,75");
    // in a meal only shown: no field, no dotted line (W-93)
    expect(html).not.toContain("k-misnum");
    expect(html).toContain('class="was"');
    expect(html).toContain("Patate · come mangiato");
  });
  it("a cibo's own box lit by one stato (Q-336 (a)): every micro scaled, its factor held to type", () => {
    const html = renderToStaticMarkup(
      <PartLightContext.Provider
        value={{
          lit: null,
          set: () => {},
          factors: {
            of: "self",
            self: "Patate · Lessato",
            by: { folate: { kept: 50, own: true } },
            save: () => Promise.resolve(null),
          },
          setFactors: () => {},
        }}
      >
        <MicroSky micros={micros} reading="food" open />
      </PartLightContext.Provider>,
    );
    expect(html).toContain("Patate · Lessato");
    expect(html).toContain("75"); // folate 150 × 0,50
    expect(html).toContain("Ferro"); // the whole is the part: every cell stays
    expect(html).toContain("×0,50");
    expect(html).toContain("k-misnum"); // on the food, a hold types it (W-93)
    expect(html).toContain("factor own");
  });
});

describe("MicroSky: a micro he can change (Q-490 (A), PAT-13 R4, R6)", () => {
  it("on a cibo each row whose amount he can change is a .k-editable tile, a tap types it", () => {
    const html = renderToStaticMarkup(
      <MicroSky micros={micros} reading="food" open save={() => Promise.resolve(null)} />,
    );
    const rows = html.split('<span class="k-msky-row').slice(1);
    // Folate and Iron are typed; Iodio has no key (nothing to save): no corner
    expect(rows.filter((r) => r.startsWith(" k-editable")).length).toBe(2);
    expect(rows.filter((r) => r.includes("k-misnum")).length).toBe(2);
    expect(html).toContain('class="k-misnum k-tap"');
    expect(html).not.toContain("k-misnum k-hold");
  });
  it("only shown (no save): no corner, no field", () => {
    const html = renderToStaticMarkup(<MicroSky micros={micros} reading="food" open />);
    expect(html).not.toContain("k-editable");
    expect(html).not.toContain("k-misnum");
  });
});

describe("MacroRings: a limit's week mean on its arc (FD-36, Q-254 (a))", () => {
  it("a tick across the red arc, said in the ring's label", () => {
    const h = renderToStaticMarkup(
      <MacroRings
        data={{
          macros: [{ key: "carbs", v: 200, t: 300 }],
          limits: [{ key: "sugars", v: 40, t: 50, mean: 62 }],
        }}
      />,
    );
    expect(h).toContain("k-ring-mean");
    expect(h).toContain("media della settimana 62");
  });
});

describe("microSky: a floor, some righe lack it (Q-283 (a))", () => {
  const one = (v: number, atLeast: boolean) =>
    microSky(
      {
        summary: "",
        groups: [
          {
            name: "Minerali",
            items: [
              {
                name: "Magnesio",
                v,
                t: 100,
                unit: "mg",
                zones: [
                  { from: 0, level: "fair" as const },
                  { from: 100, level: "good" as const },
                ],
                atLeast,
              },
            ],
          },
        ],
      },
      undefined,
      "day",
    ).bars[0]!;
  it("says «≥» once, on its amount, and is judged only once met", () => {
    expect(one(40, true)).toMatchObject({
      amount: "≥\u00a040\u00a0mg",
      share: "40%",
      level: null,
    });
    expect(one(120, true).level).toBe("good");
    expect(one(40, false).amount.startsWith("≥")).toBe(false);
  });
});

describe("withMoves: a cibo's macros after a stato that moves starch (Q-337 (a), stato §16)", () => {
  it("carbs lose the grams from their starch, fibre gains them as resistant starch, kcal 2 a gram", () => {
    const d = withMoves(
      {
        kcal: { v: 88 },
        macros: [
          { key: "carbs", v: 18, parts: { refined: 17.1, intrinsic: 0.9 } },
          { key: "fiber", v: 1.6, parts: { none: 1.6 } },
        ],
      },
      [
        { field: "carbs", by: -0.8 },
        { field: "fibre", by: 0.8 },
        { field: "kcal", by: -1.6 },
      ],
      "4,3 % dell'amido",
    );
    expect(d.kcal?.v).toBeCloseTo(86.4);
    const [carbs, fibre] = d.macros;
    expect(carbs?.v).toBeCloseTo(17.2);
    expect(carbs?.parts?.["refined"]).toBeCloseTo(16.3);
    expect(carbs?.parts?.["intrinsic"]).toBe(0.9);
    expect(fibre?.v).toBeCloseTo(2.4);
    expect(fibre?.parts).toEqual({ none: 1.6, resistant: 0.8 });
    expect(fibre?.origins?.["resistant"]).toBe("4,3 % dell'amido");
  });
});

describe("a micro not stored (W-171)", () => {
  it("is «—», no fill, its field opening empty — unlike a stored 0 (FOOD-41, PAT-13)", () => {
    const m: NonNullable<NutrientsData["micros"]> = {
      summary: "",
      groups: [
        {
          name: "Vitamine",
          items: [
            { key: "vitA", name: "Vitamina A", v: 0, t: 750, unit: "µg", unknown: true },
            { key: "vitC", name: "Vitamina C", v: 0, t: 110, unit: "mg" },
          ],
        },
      ],
    };
    const [a, c] = microSky(m, undefined, "food").bars;
    expect(a).toMatchObject({ amount: "—", share: null, unknown: true });
    expect(Number.isNaN(a!.edit!.raw)).toBe(true);
    expect(c).toMatchObject({ share: "0%" });
    expect(c!.unknown).toBeUndefined();
    const html = renderToStaticMarkup(<MicroSky micros={m} reading="food" />);
    expect(html.match(/class="fill/g)).toHaveLength(1);
    expect(html.match(/k-msky-col k-missing"/g)).toHaveLength(1);
  });
  it("sale not stored is the same: no fill, no verdict, its field opening empty (PAT-103)", () => {
    const l = [{ ...limits[1]!, v: 0, planned: 0, unknown: true }];
    const [salt] = microSky(undefined, l, "day").bars;
    expect(salt).toMatchObject({ amount: "—", unknown: true, level: null, h: 0 });
    expect(Number.isNaN(salt!.edit!.raw)).toBe(true);
    const html = renderToStaticMarkup(
      <MicroSky micros={undefined} limits={l} reading="day" />,
    );
    expect(html).toContain('class="k-msky-col limit k-missing"');
    expect(html).not.toContain('class="fill');
    // a sale of 0 is a number: its bar is there
    expect(
      microSky(undefined, [{ key: "salt", v: 0, t: 5 }], "food").bars[0],
    ).toMatchObject({
      share: "0%",
      edit: { raw: 0 },
    });
  });
  it("waiting, every column of a food stands at rest, in the order they land in (PAT-103)", () => {
    const syms = (html: string) =>
      [...html.matchAll(/k-msky-sym">([^<]*)</g)].map((x) => x[1]);
    const rest = renderToStaticMarkup(
      <MicroSky micros={undefined} reading="food" waiting />,
    );
    expect(syms(rest).join(" ")).toBe("Sale A C D E K1 B12 B9 Col Ca Fe Zn Mg K I Se");
    expect(rest).not.toContain("k-missing");
    // the caller's own columns, if it has them already
    const own = { micros, limits, reading: "food" as const };
    expect(syms(renderToStaticMarkup(<MicroSky {...own} waiting />))).toEqual(
      syms(renderToStaticMarkup(<MicroSky {...own} />)),
    );
  });
});

describe("a micro typed with the dot of its thousands (door-7)", () => {
  const typed = (name: string, unit: string, t: number | null, raw: string) => {
    const { bars } = microSky(
      {
        summary: "",
        groups: [{ name: "g", items: [{ key: "x", name, v: 5, t, unit }] }],
      },
      undefined,
      "food",
    );
    const { raw: value, grouped } = bars[0]!.edit!;
    const r = measureEditor({
      value,
      grouped,
      label: name,
      save: async () => null,
    })!.parse(raw);
    return "ok" in r ? r.ok : null;
  };
  it("«1.491» of potassium is 1491 mg; of a micro needed by the few it is a decimal", () => {
    expect(typed("Potassio", "mg", 3500, "1.491")).toBe(1491);
    expect(typed("Vitamina A", "µg", 750, "4.968")).toBe(4968);
    expect(typed("Potassio", "mg", 3500, "0.125")).toBe(0.125);
    expect(typed("Zinco", "mg", 14, "1.250")).toBe(1.25);
    expect(typed("B12", "µg", 4, "2.500")).toBe(2.5);
    expect(typed("Altro", "mg", null, "1.250")).toBe(1.25);
  });
});
