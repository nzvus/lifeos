import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Forms } from "./Forms";
import { List } from "./List";
import { MeasureTree } from "./MeasureTree";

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
