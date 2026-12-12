import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Collection,
  pickChip,
  pickSort,
  type CollectionChip,
  type CollectionItem,
  type CollectionPick,
} from "./Collection";

const words = {
  search: "Cerca tra 12 cose",
  add: "Nuovo",
  name: "Nome",
  rows: "Cibi",
  none: "Niente con queste parole.",
};
const chips: CollectionChip[] = [
  { key: "food", label: "Cibi", group: "type" },
  { key: "recipe", label: "Pasti salvati", group: "type" },
  { key: "home", label: "In casa" },
];
const sorts = [
  { key: "use", label: "Uso" },
  { key: "name", label: "Nome" },
  { key: "kcal", label: "Kcal" },
];
const row = (i: number, type: string, uses: number): CollectionItem => ({
  id: String(i),
  name: "Cosa " + String(i).padStart(2, "0"),
  type,
  uses,
  node: <b>{"Cosa " + String(i).padStart(2, "0")}</b>,
});
// 12 rows: «Uso» puts 12 first, «+2» at the end
const rows = Array.from({ length: 12 }, (_, i) =>
  row(i + 1, i % 3 ? "food" : "recipe", i + 1),
);
const html = (extra: Partial<Parameters<typeof Collection>[0]> = {}) =>
  renderToStaticMarkup(
    <Collection
      rows={rows}
      chips={chips}
      sorts={sorts}
      preset={{ sort: "use" }}
      words={words}
      {...extra}
    />,
  );

describe("Collection (PAT-110: one piece for every list of his things)", () => {
  it("head, one band (the sort keys, a thin line, the filters — Q-290 (a)), the rows", () => {
    const h = html();
    expect(h.indexOf("k-listhead")).toBeLessThan(h.indexOf("k-sortband"));
    expect(h.match(/k-sortband/g)).toHaveLength(1);
    const band = h.slice(h.indexOf("k-sortband"), h.indexOf('role="list"'));
    expect(band.indexOf("Uso")).toBeLessThan(band.indexOf("k-doorsep"));
    expect(band.indexOf("k-doorsep")).toBeLessThan(band.indexOf("Pasti salvati"));
  });

  it("the key on says its way, the preset's first (PAT-42)", () => {
    expect(html()).toContain("Uso ↓");
    expect(html({ preset: { sort: "name" } })).toContain("Nome ↑");
  });

  it("10 rows then «+2», in the preset's order (PAT-40)", () => {
    const h = html();
    expect(h.match(/<b>/g)).toHaveLength(10);
    expect(h).toContain("+2");
    expect(h.indexOf("Cosa 12")).toBeLessThan(h.indexOf("Cosa 11"));
  });

  it("what he picked before wins over the preset (Q-288 (a))", () => {
    const h = html({ picked: { sort: "name", way: "up", chips: ["recipe"] } });
    expect(h).toContain("Nome ↑");
    expect(h.match(/<b>/g)).toHaveLength(4);
    expect(h).toContain('aria-pressed="true">Pasti salvati');
  });

  it("nothing found is a tile, not a bare line (rule 04)", () => {
    expect(html({ picked: { sort: "use", way: "down", chips: ["home"] } })).toContain(
      "Niente con queste parole.",
    );
  });

  it("a chip set apart: its rows out until it is on, then only they (PAT-110, MOD-20)", () => {
    const old = { ...row(13, "food", 0), chips: ["old"] };
    const withOld = {
      rows: [...rows, old],
      chips: [...chips, { key: "old", label: "Disusati", apart: true as const }],
      preset: { sort: "name" },
    };
    const off = html(withOld);
    expect(off).toContain("Disusati");
    expect(off).not.toContain("Cosa 13");
    const on = html({ ...withOld, picked: { sort: "name", way: "up", chips: ["old"] } });
    expect(on).toContain("Cosa 13");
    expect(on).not.toContain("Cosa 01");
  });

  it("one key or none: no sort chips; no chips and no keys: no band", () => {
    expect(html({ sorts: [sorts[0]!] })).not.toContain("Uso ↓");
    expect(html({ sorts: [], chips: [] })).not.toContain("k-sortband");
  });

  it("a tap target per row only when the place picks (the add)", () => {
    expect(html()).not.toContain("k-pick");
    expect(html({ onPick: () => {} })).toContain("k-pick");
  });
});

describe("Collection picks (PAT-110, PAT-42, PAT-95)", () => {
  const p: CollectionPick = { sort: "use", way: "down", chips: [] };
  it("another key goes its first way; the key on turns round (W-21)", () => {
    expect(pickSort(p, "name")).toEqual({ ...p, sort: "name", way: "up" });
    expect(pickSort(p, "use")).toEqual({ ...p, way: "up" });
  });
  it("a chip of a group is one choice; the others add up; on again is off", () => {
    const a = pickChip(p, chips[0]!, chips);
    expect(a.chips).toEqual(["food"]);
    const b = pickChip(pickChip(a, chips[2]!, chips), chips[1]!, chips);
    expect(b.chips).toEqual(["home", "recipe"]);
    expect(pickChip(b, chips[2]!, chips).chips).toEqual(["recipe"]);
  });
});
