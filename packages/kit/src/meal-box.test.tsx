import { describe, expect, it } from "vitest";
import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { MicroSky } from "./MicroSky";
import { MealBox } from "./MealBox";
import { energyL1 } from "./energy-rows";
import { Nutrients } from "./Nutrients";

const part = (key: string, name: string, p: number, c: number) => ({
  key,
  name,
  amount: "",
  kcal: (p + c) * 4,
  macros: { protein: { all: p }, carbs: { all: c } },
});
const data = {
  foods: [part("a", "Fiocchi d'avena", 8, 35), part("b", "Latte", 9, 12)],
  kcal: { v: 310, t: 2000 },
  macros: [
    // 17 g against zones starting at 10 (fair) and 15 (good): «ottimo».
    {
      key: "protein" as const,
      v: 17,
      t: 40,
      zones: [
        { from: 0, level: "bad" as const },
        { from: 10, level: "fair" as const },
        { from: 15, level: "good" as const },
      ],
    },
    { key: "carbs" as const, v: 47, t: 60 },
  ],
};
const entry = { fam: "food", title: "Porridge", value: "310 kcal" };
const open = () =>
  renderToStaticMarkup(<MealBox entry={entry} data={data} slots={[]} startOpen />);

describe("MealBox (PAT-102; his §146: the meal's level only; W-46 the rings)", () => {
  it("shut it is a row with its strip: no bars", () => {
    const shut = renderToStaticMarkup(<MealBox entry={entry} data={data} slots={[]} />);
    expect(shut).toContain("Porridge");
    expect(shut).not.toContain("k-mcell");
  });

  it("open: the macros as rings on one row, once, no energy line (the head says it; W-46)", () => {
    const html = open();
    expect(html.match(/class="k-ring"/g)).toHaveLength(2);
    expect(html).not.toContain('class="k-mrow"');
    expect(html).not.toContain("2.000");
  });

  it("each ring: its parts fill the eaten in order; the range arc only where a zone judges it", () => {
    const html = open();
    // protein 17 g: Flakes 8 + Milk 9, two parts; carbs two parts; one range (protein ≥ 15)
    expect(html.match(/class="k-ring-part"/g)).toHaveLength(4);
    expect(html.match(/class="k-ring-range"/g)).toHaveLength(1);
    expect(html).toContain("≥ 15");
  });

  it("each number in its zone's colour (VIS-52): «ottimo» lit; – where nothing judges the kcal", () => {
    const html = open();
    // each square's own tag, whatever the attributes' order
    const sq = html.match(/<button[^>]*class="k-ring-sq[^>]*>/g) ?? [];
    expect(sq).toHaveLength(2);
    expect(sq[0]).toMatch(
      /class="k-ring-sq ok"[^>]*--band:var\(--heat-good\)|--band:var\(--heat-good\)[^>]*class="k-ring-sq ok"/,
    );
    expect(sq[1]).toMatch(/class="k-ring-sq"/);
    expect(sq[1]).toContain("--band:var(--ink)");
    expect(html).toContain('class="k-verdict none"');
  });

  it("no way to its page from the box: no arrow, everything is in it (his §130, §178)", () => {
    const html = renderToStaticMarkup(
      <MealBox entry={{ ...entry, href: "/voce/1" }} data={data} slots={[]} startOpen />,
    );
    expect(html).not.toContain('href="/voce/1"');
    expect(html).not.toContain('class="k-go"');
  });

  it("with its two halves, the kcal is a cell first, then the rings; no grid of tiles under them (his 2 Dec)", () => {
    const html = renderToStaticMarkup(
      <MealBox entry={entry} data={data} slots={[]} startOpen ingredients={<i />} />,
    );
    expect(html).not.toContain("k-ninline");
    const cells = html.match(/class="k-mcell[^"]*"/g) ?? [];
    // the kcal a thin whole row first, as the score's total (W-40 zone 4)
    expect(cells[0]).toBe('class="k-mcell kcal wide"');
  });

  it("no icon in the head of a list of one type (his §178, VIS-30)", () => {
    const html = renderToStaticMarkup(
      <MealBox entry={entry} data={data} slots={[]} lead={false} />,
    );
    expect(html).not.toContain('class="k-lead"');
    expect(
      renderToStaticMarkup(<MealBox entry={entry} data={data} slots={[]} />),
    ).toContain('class="k-lead"');
  });
});

describe("MealBox shut (VIS-43): the voto's number alone, its criteria at the tap", () => {
  it("the number stands before the kcal, no columns shut; opened, every criterion is there", () => {
    const score = {
      value: 71,
      parts: [{ name: "x", weight: 1, score: 0.7 }],
    } as unknown as NonNullable<Parameters<typeof MealBox>[0]["entry"]["score"]>;
    const html = renderToStaticMarkup(
      <MealBox entry={{ ...entry, score }} data={data} slots={[]} density="row" />,
    );
    expect(html).toMatch(/k-rvoto"[^>]*>71<[^]*k-num/);
    expect(html).not.toContain("k-sky");
    expect(html).not.toContain("k-onstrip");
    const open = renderToStaticMarkup(
      <MealBox
        entry={{ ...entry, score }}
        data={data}
        slots={[]}
        density="row"
        startOpen
      />,
    );
    expect(open).not.toContain("k-rvoto");
    expect(open).toContain("k-voto shut");
  });
});

describe("A box's misure (W-46 round 7b, Q-211, Q-213 (a); VIS-50, PAT-13)", () => {
  const head = (props: { picked?: string | null; edit?: boolean }) =>
    renderToStaticMarkup(
      <Nutrients
        data={{
          ...data,
          limits: [
            { key: "sugars", v: 6.7, t: 50 },
            { key: "sat", v: 3.9, t: 20 },
            { key: "salt", v: 0.3, t: 5 },
          ],
        }}
        part="main"
        chips={false}
        inline
        picked={props.picked ?? null}
        onPick={() => {}}
        {...(props.edit ? { edit: { save: async () => null } } : {})}
      />,
    );
  it("the kcal first, one line; then the macros as rings, never as cells; no name (the icon says it)", () => {
    const html = head({});
    expect(html.indexOf("k-nkcal")).toBeLessThan(html.indexOf("k-rings"));
    expect(html.match(/class="k-ring"/g)).toHaveLength(2);
    expect(html).not.toMatch(/class="k-mcell[^"]*"[^>]*aria-label="Proteine/);
    expect(html).not.toContain(">Proteine<");
  });
  it("a ring tapped picks its macro (pressed), the others not", () => {
    const html = head({ picked: "protein" });
    expect(html).toMatch(/<button[^>]*class="k-ring-sq[^"]*"[^>]*aria-pressed="true"/);
    expect(html.match(/aria-pressed="false"/g)?.length).toBeGreaterThan(0);
  });
  it("as the day's card (his 2 Dec «uniformare… micro e limiti»): zuccheri and saturi only the rings' arcs, sale in the micros' skyline — no limit tile, nothing twice (rule 03)", () => {
    const html = head({});
    expect(html).not.toContain("k-mcell salt");
    expect(html).not.toContain("k-mcell micro");
    expect(html).toContain('class="k-msky"');
    expect(html).toContain(">Sale<");
    expect(html).not.toContain('k-meta k-nowrap">/');
  });
  it("held from the red arc, a ring edits its limit (W-52 (1)): zuccheri on carbs, only when the box lets him", () => {
    // the fixture draws protein and carbs: saturi (on fat) has no ring here
    expect(head({ edit: true })).toContain('data-limit="sugars"');
    expect(head({})).not.toContain("data-limit");
  });
  it("held, a ring edits its number where it is (only when the box lets him)", () => {
    expect(head({ edit: true })).toMatch(/<button[^>]*class="k-ring-sq[^"]*k-hold/);
    expect(head({})).not.toMatch(/class="k-ring-sq[^"]*k-hold/);
  });
});

describe("A touched ingredient lights its pieces (VIS-104 highlight, A4)", () => {
  it("energyL1 dims the other foods' pieces when one is lit", () => {
    const d = {
      kcal: { v: 300 },
      macros: [{ key: "protein" as const, v: 10 }],
      foods: [
        { key: "a", name: "A", amount: "1", kcal: 200, macros: {} },
        { key: "b", name: "B", amount: "1", kcal: 100, macros: {} },
      ],
    };
    const segs = energyL1(d, "foods", "a")!.segs;
    expect(segs[0]!.bg).not.toContain("12%");
    expect(segs[1]!.bg).toContain("12%");
  });
});

describe("A cibo's micros and kinds in depth (PAT-13, his §224): each origin, each number in place", () => {
  const food = {
    ...data,
    micros: {
      summary: "1 su 1 coperti",
      groups: [
        {
          name: "Vitamine",
          items: [
            {
              key: "vitD",
              name: "Vitamina D",
              v: 1.5,
              t: 15,
              unit: "µg",
              origin: "CREA",
            },
          ],
        },
      ],
    },
  };
  it("a micro's label says its origin; with a save, its number is changed where it is (Q-239 (a))", () => {
    // the micro cell picked: the skyline, its label behind a tap (Q-236 (a))
    expect(
      renderToStaticMarkup(<Nutrients data={food} chips={false} focus="micro" />),
    ).toContain("k-msky");
    const shown = renderToStaticMarkup(
      <MicroSky micros={food.micros} reading="food" open />,
    );
    expect(shown).toContain('<span class="k-korigin"> · CREA</span>');
    expect(shown).not.toContain("k-misnum");
    const editable = renderToStaticMarkup(
      <MicroSky micros={food.micros} reading="food" open save={async () => null} />,
    );
    expect(editable).toContain('aria-label="Vitamina D: Modifica"');
    // a tap types it (Q-490 (A); a long press before, his §241 (e)): a button, no field until then
    expect(editable).toMatch(/class="k-misnum k-tap"/); // a tap types it (Q-490 (A))
    expect(editable).not.toContain("k-misin");
  });

  it("every misura cell of a cibo holds to edit, picked or not; a tap still picks (his §241 (e))", () => {
    const head = (edit: boolean) =>
      renderToStaticMarkup(
        <Nutrients
          data={food}
          part="main"
          chips={false}
          inline
          picked={null}
          onPick={() => {}}
          {...(edit ? { edit: { save: async () => null } } : {})}
        />,
      );
    expect(head(true)).toMatch(/<button[^>]*class="[^"]*k-hold/);
    expect(head(true)).not.toContain("k-misin");
    expect(head(false)).not.toContain("k-hold");
  });
});

describe("a macro's kinds grid (W-53)", () => {
  it("each kind has its icon; «tipo non noto» none", () => {
    const data = {
      kcal: { v: 400 },
      macros: [{ key: "fat" as const, v: 10, parts: { n3: 1.5, sfa: 3, none: 0.5 } }],
    };
    const html = renderToStaticMarkup(
      <Nutrients data={data} part="main" chips={false} focus="fat" />,
    );
    // omega-3 and saturi each with a glyph before the name; the kind without an estimate bare
    expect(html.match(/k-kname[^>]*><span class="k-glyph/g)?.length).toBe(2);
    expect(html).toContain("omega-3");
    expect(html).toMatch(/k-kname[^>]*>tipo non noto/);
  });
});

describe("a meal read only whose numbers are not known (PAT-103)", () => {
  const read = (data: Parameters<typeof MealBox>[0]["data"], asks = false) =>
    renderToStaticMarkup(
      <MealBox
        entry={entry}
        data={data}
        slots={[]}
        startOpen
        {...(asks ? { asks } : {})}
      />,
    );
  const macros = (["protein", "carbs"] as const).map((key) => ({
    key,
    v: 0,
    unknown: true,
  }));
  it("keeps its kcal's cell, «—» and an empty bar, and nothing to type", () => {
    const html = read({ macros });
    expect(html).toMatch(
      /class="k-mcell kcal wide k-missing"[^>]*aria-label="[^"]*non noto"[\s\S]*?—[\s\S]*?<span class="k-track" aria-hidden="true"><\/span>/,
    );
    expect(html).not.toContain("+ kcal");
    const known = read({ macros, kcal: { v: 320 } });
    expect(known).not.toContain("kcal wide k-missing");
    // its rings, still not known, are empty: read only too
    expect(known.match(/k-ring-sq k-missing/g)).toHaveLength(2);
  });
  it("keeps its micros' chart whole, asked for or not; with none given there is none", () => {
    const items = ["A", "C"].map((name) => ({
      name,
      v: 0,
      t: 1,
      unit: "mg",
      unknown: true,
    }));
    const micros = { summary: "", groups: [{ name: "Vitamine", items }] };
    for (const asks of [true, false]) {
      expect(read({ macros, micros }, asks).match(/k-msky-col k-missing/g)).toHaveLength(
        2,
      );
      expect(read({ macros }, asks)).not.toContain("k-msky");
    }
  });
});

describe("a meal whose numbers are asked for (W-56)", () => {
  const asked = (kcal: number | undefined, protein?: number) =>
    renderToStaticMarkup(
      <MealBox
        entry={entry}
        asks
        save={async () => null}
        data={{
          ...(kcal === undefined ? {} : { kcal: { v: kcal } }),
          macros: (["protein", "carbs"] as const).map((key) => ({
            key,
            v: key === "protein" ? (protein ?? 0) : 0,
            ...(key === "protein" && protein !== undefined ? {} : { unknown: true }),
          })),
        }}
        slots={[]}
        startOpen
      />,
    );
  it("none of its micros known, they are one line; one known, the chart (PAT-103)", () => {
    const sky = (v?: number) =>
      renderToStaticMarkup(
        <MealBox
          entry={entry}
          asks
          save={async () => null}
          data={{
            macros: [],
            micros: {
              summary: "",
              groups: [
                {
                  name: "Vitamine",
                  items: [
                    {
                      ...{ key: "vitC", name: "C", v: v ?? 0, t: 80, unit: "mg" },
                      ...(v === undefined ? { unknown: true } : {}),
                    },
                  ],
                },
              ],
            },
          }}
          slots={[]}
          startOpen
        />,
      );
    expect(sky()).toContain("+ micro");
    expect(sky()).not.toContain("k-msky");
    expect(sky(0)).toContain("k-msky");
    expect(sky(0)).not.toContain("+ micro");
  });
  it("0 kcal is a number like any other: its cell stays, to be typed again", () => {
    expect(asked(0)).toContain("k-mcell kcal");
    expect(asked(0)).not.toContain("+ kcal");
    expect(asked(undefined)).toContain("+ kcal");
  });
  it("the bar holds only what is known: 31 g of protein of 620 kcal are a fifth", () => {
    expect(asked(620, 31)).toContain("width:20.00%");
  });
});
