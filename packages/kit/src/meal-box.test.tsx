import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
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

describe("MealBox (PAT-102; his §146: the meal's level only, full bars, arrows)", () => {
  it("shut it is a row with its strip: no bars", () => {
    const shut = renderToStaticMarkup(<MealBox entry={entry} data={data} slots={[]} />);
    expect(shut).toContain("Porridge");
    expect(shut).not.toContain("k-mcell");
  });

  it("open: the macros on one row, once, no energy line (the head says it)", () => {
    const html = open();
    expect(html.match(/class="k-mcell"/g)).toHaveLength(2);
    expect(html).not.toContain('class="k-mrow"');
    expect(html).not.toContain("2.000");
  });

  it("each bar is full: its parts' proportions only, no target mark, no ruler", () => {
    const html = open();
    const a = html.indexOf('class="k-mcell"');
    const cell = html.slice(a, html.indexOf('class="k-mcell"', a + 1));
    const widths = [...cell.matchAll(/width:([\d.]+)%/g)].map((m) => Number(m[1]));
    expect(widths.reduce((x, y) => x + y, 0)).toBeCloseTo(100, 0);
    expect(cell).not.toContain("k-mark");
    expect(cell).not.toContain("k-zrule");
  });

  it("each number has its verdict's arrow: ⇈ «ottimo»; – where nothing judges it", () => {
    const html = open();
    expect(html).toContain('class="k-verdict good" role="img" aria-label="ottimo"');
    expect(html).toContain('class="k-verdict none"');
  });

  it("no way to its page from the box: no arrow, everything is in it (his §130, §178)", () => {
    const html = renderToStaticMarkup(
      <MealBox entry={{ ...entry, href: "/voce/1" }} data={data} slots={[]} startOpen />,
    );
    expect(html).not.toContain('href="/voce/1"');
    expect(html).not.toContain('class="k-go"');
  });

  it("with its two halves, the kcal is a cell first, then the macros, in rows of three (§178)", () => {
    const html = renderToStaticMarkup(
      <MealBox entry={entry} data={data} slots={[]} startOpen ingredients={<i />} />,
    );
    expect(html).toContain('class="k-ninline rows"');
    const cells = html.match(/class="k-mcell[^"]*"/g) ?? [];
    // the kcal a thin whole row first, as the voto's total (W-40 zone 4)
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

describe("MealBox shut (VIS-43, his §185): the voto's number over its own mini skyline", () => {
  it("the number follows the skyline in the head's voto tile, the strip carries no voto", () => {
    const score = {
      value: 71,
      parts: [{ name: "x", weight: 1, score: 0.7 }],
    } as unknown as NonNullable<Parameters<typeof MealBox>[0]["entry"]["score"]>;
    const html = renderToStaticMarkup(
      <MealBox entry={{ ...entry, score }} data={data} slots={[]} density="row" />,
    );
    const trail = html.slice(html.indexOf('class="k-trail"'));
    expect(trail.indexOf("k-sky mini")).toBeLessThan(trail.indexOf('class="k-vn"'));
    expect(html).not.toContain("k-onstrip");
  });
});

describe("Nutrients' misure (PAT-105, his §184, §219): a picked one says its share, no name", () => {
  it("each misura carries its word and share of the kcal, never its name (the icon says it)", () => {
    const html = renderToStaticMarkup(
      <Nutrients
        data={data}
        part="main"
        chips={false}
        inline
        picked="protein"
        onPick={() => {}}
      />,
    );
    expect(html).toContain('class="k-mcell picked wide"');
    expect(html).not.toContain("k-mname");
    expect(html).not.toContain(">Proteine<");
    expect(html).toMatch(/\d+ % kcal/);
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
  const cibo = {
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
  it("a micro row says its origin; with a save, its number is changed where it is", () => {
    const shown = renderToStaticMarkup(
      <Nutrients data={cibo} chips={false} focus="micro" />,
    );
    expect(shown).toContain('<span class="k-korigin"> · CREA</span>');
    expect(shown).not.toContain("k-misnum");
    const editable = renderToStaticMarkup(
      <Nutrients
        data={cibo}
        chips={false}
        focus="micro"
        edit={{ save: async () => null }}
      />,
    );
    expect(editable).toContain('aria-label="Vitamina D: Modifica"');
    // a long press edits it (his §241 (e)): a button that holds, no field until then
    expect(editable).toMatch(/class="k-misnum k-hold"/);
    expect(editable).not.toContain("k-misin");
  });

  it("every misura cell of a cibo holds to edit, picked or not; a tap still picks (his §241 (e))", () => {
    const head = (edit: boolean) =>
      renderToStaticMarkup(
        <Nutrients
          data={cibo}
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
