import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Box } from "./Box";
import { Criteria, CriteriaTiles } from "./Criteria";
import { Forms } from "./Forms";
import { List } from "./List";
import { MeasureTree } from "./MeasureTree";

// His pick of 19 Nov: C «punti», with the macros' grammar (VIS-43, VIS-50, VIS-52, VIS-22).
describe("the opened voto: one bar of 100 points, the macros' grammar (VIS-43)", () => {
  const data = {
    value: 71,
    parts: [
      { name: "densità di nutrienti", score: 0.26, weight: 0.39 },
      { name: "limiti", score: 1, weight: 0.26 },
      { name: "sazietà", score: 0.99, weight: 0.35 },
    ],
    missing: ["valore (manca il prezzo)"],
    how: "/oggi/andamento/come-valutiamo?modello=food",
  };
  const h = renderToStaticMarkup(<Criteria data={data} />);
  it("a stretch per criterion, as wide as its weight, in its own colour, filled to its score", () => {
    expect(h.match(/class="seg"/g)).toHaveLength(3);
    expect(h).toContain("flex-grow:0.39");
    expect(h).toContain("--id:var(--crit-1)");
    expect(h).toContain("--v:26%");
  });
  it("its zones under it and the tip in its zone's colour (VIS-52)", () => {
    expect(h.match(/class="zones"/g)).toHaveLength(3);
    expect(h).toContain("--band:var(--heat-bad)");
  });
  it("a row only for what lost points, the costliest first; the full ones on one line", () => {
    expect(h).toContain("10 su 39");
    expect(h).toContain("−29");
    expect(h.indexOf("densità di nutrienti")).toBeLessThan(h.indexOf("Pieni"));
    expect(h).toContain("Pieni:");
    // condensed: every name in view on one line that opens in place (PAT-40)
    expect(h).toMatch(/k-cline" aria-expanded="false"><span class="k-help">Pieni:/);
    expect(h).toContain("limiti ·");
  });
  it("what does not count and why, and its page", () => {
    // condensed too (his 19 Nov): the names closed, the reasons on open
    expect(h).toMatch(
      /Non contano:<\/span><span class="k-cnames"><span class="k-nowrap">valore<\/span>/,
    );
    expect(h).not.toContain("manca il prezzo");
    expect(h).toContain('href="/oggi/andamento/come-valutiamo?modello=food"');
  });
  it("a planned voto is hatched (VIS-22)", () => {
    const p = renderToStaticMarkup(<Criteria data={data} planned />);
    expect(p).toContain("k-critview planned");
    expect(p).toContain("previsto");
  });
  it("is the panel behind a Box's «Voto» door", () => {
    const b = renderToStaticMarkup(
      <Box
        entry={{ fam: "food", title: "Cena", value: "380", score: data }}
        expanded
        doors={[]}
        door="voto"
      />,
    );
    expect(b).toContain("k-cpts");
    expect(b).not.toContain("senza:");
  });
});

describe("a long list: «+10» at its end, ten more each tap (PAT-40, his §239)", () => {
  const names = Array.from({ length: 24 }, (_, i) => "cibo " + (i + 1));
  const rows = names.map((n) => <span key={n}>{n}</span>);
  it("shows the first ten, then a «+10» tile naming what is left", () => {
    const h = renderToStaticMarkup(<List label="Cibi">{rows}</List>);
    expect(h).toContain("cibo 10<");
    expect(h).not.toContain("cibo 11<");
    expect(h).toContain(">+10</button>");
    expect(h).toContain('aria-label="Mostra altri 10 (ne restano 14)"');
    expect(h).not.toContain("e altri");
    expect(h).not.toContain("Mostra meno");
  });
  it("a short list has no tile", () => {
    const h = renderToStaticMarkup(<List label="Cibi">{rows.slice(0, 11)}</List>);
    expect(h).toContain("cibo 11<");
    expect(h).not.toContain("k-listnext");
  });
});

describe("forms without words on the bar: proposals (bars study §6; VIS-50, VIS-52)", () => {
  const items = [
    {
      name: "C",
      v: 80,
      t: 110,
      unit: "mg",
      color: "var(--crit-1)",
      zones: [
        { from: 0, level: "bad" as const },
        { from: 77, level: "fair" as const },
        { from: 110, level: "good" as const },
      ],
    },
  ];
  for (const look of ["thin", "tiles", "rings"] as const)
    it(look + ": the share, a mark, the zones behind, the amount in its label", () => {
      const h = renderToStaticMarkup(<Forms items={items} look={look} />);
      expect(h).toMatch(/73/);
      expect(h).toContain("k-st part");
      expect(h).toContain("var(--heat-good)");
      expect(h).toContain("C: 80");
    });
});

describe("the measure tree: a bullet and its children under it (bars study §7; VIS-50, VIS-52, VIS-22)", () => {
  const zones = [
    { from: 0, level: "bad" as const },
    { from: 40, level: "fair" as const },
    { from: 70, level: "good" as const },
  ];
  it("children that add up sit on the parent's scale, each filled to what it got", () => {
    const h = renderToStaticMarkup(
      <MeasureTree
        node={{
          name: "Voto",
          v: 71,
          max: 100,
          color: "x",
          zones,
          children: {
            adds: true,
            nodes: [
              { name: "densità", v: 10, max: 39, color: "a" },
              { name: "limiti", v: 26, max: 26, color: "b" },
            ],
          },
        }}
      />,
    );
    expect(h).toContain("k-tt");
    expect(h).toContain("width:39%");
    expect(h).toContain("--got:25.6");
    // no judgement dot on a part: where it fills is the judgement (bars-study §19.4, his «yc»)
    expect(h).not.toContain("k-st");
  });
  it("children judged alone are equal cells; a plan is outlined after the actual", () => {
    const h = renderToStaticMarkup(
      <MeasureTree
        node={{
          name: "Vitamine",
          v: 50,
          max: 100,
          plan: 10,
          color: "x",
          zones,
          children: {
            adds: false,
            nodes: [{ name: "D", v: 1, t: 15, color: "a", zones }],
          },
        }}
      />,
    );
    expect(h).toContain("k-tc");
    expect(h).toContain('class="cell no"');
    expect(h).toContain('class="plan"');
  });
});

describe("CriteriaTiles — the voto as tiles, the misure's grammar (VIS-43, his V-A §189)", () => {
  const data = {
    value: 54,
    parts: [
      {
        name: "densità di nutrienti",
        key: "density",
        short: "densità",
        score: 0.26,
        weight: 0.3,
        split: { a: 2, b: 1 },
      },
      { name: "sazietà", key: "satiety", short: "sazietà", score: 1, weight: 0.07 },
    ],
    missing: ["valore (manca il prezzo)"],
  };
  it("a tile per criterion with its lost points, a dim tile for what does not count", () => {
    const html = renderToStaticMarkup(<CriteriaTiles data={data} />);
    expect(html).toContain(">densità<");
    expect(html).toContain(">−22<");
    expect(html).toContain(">✓<");
    expect(html).toContain('class="k-ctile none"');
    // its points split by ingredient: two pieces
    const density = html.slice(html.indexOf(">densità<"), html.indexOf(">sazietà<"));
    expect(density.match(/class="k-seg"/g)).toHaveLength(2);
  });
  it("the filter: lit criteria stay, the others dim; the picked one is pressed (his §181, F1 + F3)", () => {
    const html = renderToStaticMarkup(
      <CriteriaTiles
        data={data}
        filter={{ lit: ["satiety"], wide: [], picked: null, onPick: () => {} }}
      />,
    );
    expect(html).toContain("k-ctile dim");
    const picked = renderToStaticMarkup(
      <CriteriaTiles
        data={data}
        filter={{ lit: null, wide: ["density"], picked: "density", onPick: () => {} }}
      />,
    );
    expect(picked).toContain('aria-pressed="true"');
  });
});

describe("CriteriaTiles wide and scrolling (VIS-43, his §191)", () => {
  const parts = Array.from({ length: 8 }, (_, i) => ({
    name: "criterio " + i,
    key: "c" + i,
    score: 0.5,
    weight: 0.1,
  }));
  it("a wide criterion leaves the strip and comes first, under the total, with its full name", () => {
    const html = renderToStaticMarkup(
      <CriteriaTiles
        data={{ value: 50, parts, missing: [] }}
        filter={{ lit: null, wide: ["c3"], picked: "c3", onPick: () => {} }}
      />,
    );
    expect(
      html.indexOf("k-ctile wide picked") >= 0 ||
        html.indexOf("k-ctile picked wide") >= 0,
    ).toBe(true);
    expect(html.indexOf(">criterio 3<")).toBeLessThan(html.indexOf('class="k-ctiles'));
  });
  it("from six tiles two rows, under six one row; both scroll sideways (his §281); what does not count comes last", () => {
    const html = renderToStaticMarkup(
      <CriteriaTiles
        data={{ value: 50, parts, missing: ["valore (manca il prezzo)"] }}
      />,
    );
    expect(html).toContain('class="k-ctiles two"');
    const four = renderToStaticMarkup(
      <CriteriaTiles
        data={{ value: 50, parts: parts.slice(0, 3), missing: ["notte"] }}
      />,
    );
    expect(four).toContain('class="k-ctiles"');
    const six = renderToStaticMarkup(
      <CriteriaTiles
        data={{ value: 50, parts: parts.slice(0, 5), missing: ["notte"] }}
      />,
    );
    expect(six).toContain('class="k-ctiles two"');
    expect(html.indexOf("k-ctile none")).toBeGreaterThan(html.indexOf(">criterio 7<"));
    expect(html).not.toContain("k-cid");
  });
});

describe("CriteriaTiles with a part lit (A4)", () => {
  it("the lit ingredient's piece stays, the others dim", () => {
    const html = renderToStaticMarkup(
      <CriteriaTiles
        data={{
          value: 50,
          parts: [
            {
              name: "densità",
              key: "density",
              score: 0.5,
              weight: 0.3,
              split: { a: 2, b: 1 },
            },
          ],
          missing: [],
        }}
        filter={{ lit: null, wide: [], picked: null, part: "b", onPick: () => {} }}
      />,
    );
    expect(html).toContain("opacity:0.18");
  });
});

describe("CriteriaTiles' «Come valutiamo» row (VIS-43, PAT-51, his §195)", () => {
  it("the picked criterion's why comes under it, only when picked", () => {
    const data = {
      value: 50,
      parts: [
        {
          name: "sazietà",
          key: "satiety",
          score: 0.5,
          weight: 0.1,
          why: "Proteine e fibra.",
        },
      ],
      missing: [],
    };
    const on = renderToStaticMarkup(
      <CriteriaTiles
        data={data}
        filter={{ lit: null, wide: ["satiety"], picked: "satiety", onPick: () => {} }}
      />,
    );
    expect(on).toContain('class="k-cwhy"');
    expect(on).toContain("Proteine e fibra.");
    expect(renderToStaticMarkup(<CriteriaTiles data={data} />)).not.toContain("k-cwhy");
  });
});

// His §298: «per i voti, di ogni tipo, deve sempre essere possibile avere feature di selezione con
// annessa descrizione del criterio, come per i pasti» (PAT-51, VIS-43, MOD-43).
describe("every voto: a criterion picked says what it measures and against what (PAT-51)", () => {
  const data = {
    value: 64,
    parts: [
      {
        name: "Regolarità",
        key: "regularity",
        score: 0.5,
        weight: 0.35,
        why: "Orari di sonno e sveglia rispetto alla media di 7 giorni.",
        against: "rispetto alla tua media e alle ultime volte",
      },
      { name: "Durata", key: "duration", score: 0.8, weight: 0.65 },
    ],
    missing: [],
  };
  it("picked: widened, its description and its reference under it", () => {
    const h = renderToStaticMarkup(
      <CriteriaTiles
        data={data}
        filter={{
          lit: null,
          wide: ["regularity"],
          picked: "regularity",
          onPick: () => {},
        }}
      />,
    );
    expect(h).toContain("media di 7 giorni.");
    expect(h).toContain(
      '<span class="k-cref">rispetto alla tua media e alle ultime volte</span>',
    );
    expect(h).toContain('aria-pressed="true"');
  });
  it("a Box's voto starts with nothing picked, its tiles ready to be picked", () => {
    const h = renderToStaticMarkup(
      <Box
        entry={{ fam: "sleep", title: "Sonno", score: data }}
        expanded
        onToggle={() => {}}
      />,
    );
    expect(h).toContain("k-ctile");
    expect(h).not.toContain("k-cwhy");
  });
});

// §299 (d), his «yc»: what a criterion is judged against, as a small mark on its tile (MOD-43).
describe("a tile's reference mark (MOD-43, PAT-51)", () => {
  it("a mark per reference before the name, its words in the tile's label", () => {
    const h = renderToStaticMarkup(
      <CriteriaTiles
        data={{
          value: 60,
          parts: [
            {
              name: "Ritmo",
              key: "pace",
              score: 0.6,
              weight: 1,
              refs: ["personal", "history"],
              against: "rispetto a un tuo dato · rispetto alla tua media",
            },
          ],
          missing: [],
        }}
      />,
    );
    expect(h.match(/class="k-crefs"/g)).toHaveLength(1);
    expect(
      h.split('class="k-crefs"')[1]!.split('class="nm"')[0]!.match(/<svg/g),
    ).toHaveLength(2);
    expect(h).toContain("rispetto alla tua media");
  });
  it("his §304: the points over the bar at its left, the arrows at its right", () => {
    const h = renderToStaticMarkup(
      <CriteriaTiles
        data={{
          value: 60,
          parts: [
            { name: "Ritmo", key: "pace", score: 0.6, weight: 1, refs: ["history"] },
          ],
          missing: [],
        }}
      />,
    );
    const track = h.split('class="k-track"')[1]!;
    expect(track).toMatch(/^[^]*k-num[^]*k-verdict/);
    expect(h).toContain("look-mix ref-history");
  });
});
