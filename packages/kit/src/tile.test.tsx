import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Tile, type TileData } from "./Tile";

const save = async () => null;
const ALL: TileData[] = [
  { kind: "bar", v: 500, max: 2900, target: 2900 },
  { kind: "fan", done: 1070, plan: 1290, spread: 120, max: 2600 },
  { kind: "line", ys: [75.6, 77, 76.6], goal: 72.3 },
  {
    kind: "cells",
    cells: [
      { d: "S", share: 0.17 },
      { d: "D", share: 1 },
    ],
  },
  { kind: "rail", spans: [{ from: 240, to: 625 }], axis: 960 },
  { kind: "tank", level: 0.61, history: [0.3, 0.61] },
  { kind: "ghost", v: 3121, ghost: 2540, max: 3300 },
  { kind: "parts", parts: [{ key: "a", label: "patate", v: 228 }] },
  { kind: "rows", rows: [{ key: "a", label: "latte", v: 57.2 }] },
  { kind: "band", points: [48, 0], mean: 30, sd: 21, axis: [-60, 120] },
  { kind: "skyline", score: 71, parts: [{ w: 0.39, s: 0.26 }] },
  {
    kind: "choice",
    choose: { value: "lunch", options: [{ value: "lunch", label: "pranzo" }], save },
  },
  { kind: "scale", at: 4, of: 5, save },
  { kind: "number", v: 2, prefix: "×", save },
  { kind: "flag", on: true, save },
  { kind: "note", text: "abbasso il peso", save },
];

describe("Tile (VIS-102 one instrument per question, VIS-111 every fact in a tile; proposal §360)", () => {
  it("draws each of the 16 kinds at levels 0, 1 and 2, named for a screen reader", () => {
    expect(new Set(ALL.map((d) => d.kind)).size).toBe(16);
    for (const d of ALL)
      for (const level of [0, 1, 2] as const) {
        const html = renderToStaticMarkup(
          <Tile data={d} label="nome" shown="valore" level={level} />,
        );
        expect(html, d.kind + level).toContain(`k-tile l${level} ${d.kind}`);
        expect(html, d.kind + level).toContain('aria-label="nome: valore"');
      }
  });

  it("level 1 names it small; level 2 writes its scale (the caller's ticks)", () => {
    const bar = ALL[0]!;
    const l1 = renderToStaticMarkup(<Tile data={bar} label="acqua" shown="500 ml" />);
    expect(l1).toContain('class="k-tname">acqua<');
    expect(l1).not.toContain("k-tticks");
    const l2 = renderToStaticMarkup(
      <Tile
        data={bar}
        label="acqua"
        shown="500 ml"
        level={2}
        ticks={[{ v: 2900, label: "2,9 l" }]}
      />,
    );
    expect(l2).toContain("k-tticks");
    expect(l2).toContain("2,9 l");
  });

  it("a stored value is a hold to edit (R-311); a computed one is not a door", () => {
    for (const d of ALL.filter((x) => ["scale", "flag", "note"].includes(x.kind)))
      expect(
        renderToStaticMarkup(<Tile data={d} label="n" shown="v" />),
        d.kind,
      ).toContain("k-hold");
    for (const d of ALL.filter((x) =>
      ["fan", "ghost", "skyline", "band", "rows"].includes(x.kind),
    ))
      expect(
        renderToStaticMarkup(<Tile data={d} label="n" shown="v" />),
        d.kind,
      ).not.toContain("k-hold");
  });

  it("the head (level 0) is never a door to edit", () => {
    for (const d of ALL)
      expect(
        renderToStaticMarkup(<Tile data={d} label="n" shown="v" level={0} />),
        d.kind,
      ).not.toMatch(/k-hold|<select|<textarea/);
  });
});
