import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Tile, TileGrid, type TileData } from "./Tile";
import { PartLightContext } from "./part-light";

const save = async () => null;
const member = (key: string, v: number) => ({ key, label: key, v, shown: v + " g" });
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
  {
    kind: "rail",
    spans: [{ from: 240, to: 625 }],
    axis: 960,
    usual: { from: 270, sd: 21 },
  },
  { kind: "tank", level: 0.61, history: [0.3, 0.61] },
  { kind: "parts", members: [member("patate", 228), member("macinato", 163)] },
  { kind: "rows", members: [member("latte", 57.2), member("tonno", 18.8)] },
  { kind: "band", points: [48, 0], mean: 30, sd: 21, axis: [-60, 120] },
  { kind: "skyline", parts: [{ w: 0.39, s: 0.26, label: "densità", lost: "−29" }] },
  {
    kind: "sets",
    axis: 2826,
    groups: [{ key: "lat", label: "Lat pulldown", color: "var(--muscle-back)" }],
    sets: [
      { at: 61, dur: 35, reps: 8, load: 25, warm: true, group: "lat" },
      { at: 514, dur: 34, reps: 8, load: 55, rir: 0, group: "lat" },
      { at: 900, dur: 30, reps: 12, group: "lat" },
    ],
  },
  {
    kind: "bars",
    members: [member("patate", 271), member("macinato", 70)],
    bars: [
      {
        key: "kcal",
        label: "kcal",
        shown: "391 kcal",
        color: "var(--kcal)",
        max: 391,
        split: [228, 163],
      },
      {
        key: "p",
        label: "proteine",
        shown: "19 g",
        color: "var(--macro-protein)",
        max: 19,
        split: [5.7, 13.3],
      },
    ],
  },
];
const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("Tile (VIS-101…103 instruments and channels, VIS-111 every fact in a tile; proposal §364)", () => {
  it("draws each of the 12 instruments at levels 0, 1 and 2, named for a screen reader", () => {
    expect(new Set(ALL.map((d) => d.kind)).size).toBe(12);
    for (const d of ALL)
      for (const level of [0, 1, 2] as const) {
        const out = html(<Tile data={d} label="nome" shown="1 g" level={level} />);
        expect(out, d.kind + level).toContain('aria-label="nome: 1 g"');
        expect(out, d.kind + level).toContain(`k-tile l${level}`);
      }
  });

  it("the instrument is the ground, the words over it (his §367): at every level", () => {
    for (const d of ALL)
      for (const level of [0, 1, 2] as const) {
        const out = html(<Tile data={d} label="n" shown="1 g" level={level} />);
        expect(out, d.kind + level).toMatch(/class="k-tg fill/);
        expect(out.indexOf("k-tg fill"), d.kind + level).toBeLessThan(
          out.indexOf("k-thd"),
        );
      }
  });

  it("one row, several patterns (his §367): mangiato solid and hatched, consumo outlined", () => {
    const out = html(
      <Tile
        data={{
          kind: "fan",
          done: 308,
          plan: 1051,
          spread: 0,
          max: 2600,
          vs: { sofar: 1070, end: 2360, spread: 120 },
        }}
        label="bilancio"
        shown="−1.001 kcal"
      />,
    );
    for (const c of ["fill", "plan", "vs", "vs ahead"])
      expect(out, c).toContain(`class="${c}"`);
    expect(out).not.toContain("duo");
  });

  it("a session's serie: warm-up hatched, to failure capped, no load outlined (§367)", () => {
    const sets = ALL.find((d) => d.kind === "sets")!;
    const out = html(<Tile data={sets} label="sessione" shown="47 min" />);
    for (const c of ["set warm", "set fail", "set body"])
      expect(out, c).toContain(`class="${c}"`);
  });

  it("parts on many bars: every bar cut by the same members, named at level 2 (§367)", () => {
    const bars = ALL.find((d) => d.kind === "bars")!;
    const out = html(<Tile data={bars} label="pranzo" shown="391 kcal" level={2} />);
    expect(out.match(/class="bar1"/g)).toHaveLength(2);
    expect(out.match(/class="seg"/g)).toHaveLength(4);
    expect(out).toContain(">macinato<");
  });

  it("the name is drawn as an icon, never written (his §361 R2)", () => {
    const out = html(
      <Tile data={ALL[0]!} icon={{ icon: "droplet" }} label="acqua" shown="500 ml" />,
    );
    expect(out).toContain("k-glyph");
    expect(out).not.toContain(">acqua<");
  });

  it("two instruments share one head (his «condenserei», §365); the tile is three rows", () => {
    const out = html(
      <Tile
        data={[ALL[0]!, ALL[3]!]}
        label="acqua"
        shown="500 ml"
        marks={{ ghost: 250 }}
      />,
    );
    expect(out).toContain("k-tile l1 bar cells duo");
    expect(out).toContain("k-tg foot cells");
    expect(out).toContain('class="ghost"');
  });

  it("marks ride on the head, never a tile of their own (VIS-101)", () => {
    const out = html(
      <Tile
        data={ALL[4]!}
        label="sonno"
        shown="6 h 25"
        marks={{
          times: "×2",
          estimate: true,
          scale: { at: 4, of: 5 },
          flags: [{ key: "f", icon: { icon: "sunrise" }, label: "a digiuno" }],
          note: "abbasso il peso",
        }}
      />,
    );
    expect(out).toContain("×2");
    expect(out).toContain("≈");
    expect(out.match(/class="dot on"/g)).toHaveLength(4);
    expect(out).toContain('aria-label="a digiuno"');
    expect(out).not.toContain(">abbasso il peso<");
    const l2 = html(
      <Tile
        data={ALL[4]!}
        label="s"
        shown="1"
        level={2}
        marks={{ note: "abbasso il peso" }}
      />,
    );
    expect(l2).toContain(">abbasso il peso<");
  });

  it("level 2 writes its scale; a band without a time axis spans two cells, one with it the row", () => {
    const bar = html(
      <Tile
        data={ALL[0]!}
        label="a"
        shown="1"
        level={2}
        ticks={[{ v: 2900, label: "2,9 l" }]}
      />,
    );
    expect(bar).toContain("k-taxis");
    expect(bar).toContain("2,9 l");
    expect(bar).not.toContain(" wide");
    expect(html(<Tile data={ALL[2]!} label="p" shown="1" level={2} />)).toContain(
      " wide",
    );
  });

  it("a composite's members are named things he taps, lit everywhere (R5, PartLight)", () => {
    const out = html(
      <PartLightContext.Provider value={{ lit: "patate", set: () => {} }}>
        <Tile data={ALL[6]!} label="pranzo" shown="391 kcal" level={2} />
      </PartLightContext.Provider>,
    );
    expect(out.match(/role="listitem"/g)).toHaveLength(2);
    expect(out).toContain(">patate<");
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain("k-tmember dim");
  });

  it("a number he typed is a hold to edit (R-311), never in a head", () => {
    const edit = { value: 2, save };
    expect(html(<Tile data={ALL[0]!} label="n" shown="2" edit={edit} />)).toContain(
      "k-hold",
    );
    expect(
      html(<Tile data={ALL[0]!} label="n" shown="2" edit={edit} level={0} />),
    ).not.toContain("k-hold");
  });

  it("the grid is the box's (PAT-105)", () => {
    expect(html(<TileGrid label="g">x</TileGrid>)).toContain('class="k-tgrid"');
  });
});
