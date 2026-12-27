import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { chipLeft } from "./row-slide";
import { loadInside } from "./inside-late";
import { VariantRow, type VariantTile } from "./VariantRow";

const none = async () => null;
/** Drawn with its part here: the pieces come late on a page (`inside-late.ts`). */
const drawn = async (items: VariantTile[], on: string, all?: string) => {
  await loadInside();
  return renderToStaticMarkup(
    <VariantRow
      items={items}
      on={on}
      onPick={() => {}}
      onAdd={none}
      words={{ row: "Marche", add: "+", name: "Nome", ...(all ? { all } : {}) }}
      kind={items[0]!.size ? "packs" : "brands"}
    />,
  );
};
const pack = (key: string, open = false): VariantTile => ({
  key,
  label: key + " g",
  meta: "1,19 €",
  tint: "red",
  edit: { value: 1.19, label: "Prezzo", save: none, none: "— €" },
  size: { value: Number(key), label: "Grammi", save: none },
  onRemove: () => {},
  ...(open ? { open: true } : {}),
});

describe("VariantRow, a tile grown where it stands (PAT-13, PAT-103; W-273 (3))", () => {
  it("a confezione shut: its icon, its weight and its price in one tile, that grows", async () => {
    const html = await drawn([pack("800")], "800");
    expect(html.match(/k-variant /g)).toHaveLength(1);
    expect(html).toMatch(/aria-expanded="false"[^>]*data-grow="800"/);
    expect(html).toContain(
      '<span class="k-kinname">800 g</span><span class="k-kinmeta">1,19 €</span>',
    );
    expect(html).not.toContain("k-grownpart");
  });
  it("grown: its colour, its weight and its price typed, its bin; the «+» stays", async () => {
    const html = await drawn([pack("800", true), pack("1250")], "800");
    expect(html).toContain('class="k-grownpart tinted" style="--kin:red"');
    expect(html).toMatch(/aria-label="Grammi: Modifica"><span class="k-growntext">800 g/);
    expect(html).toMatch(
      /aria-label="Prezzo: Modifica"><span class="k-growntext">1,19 €/,
    );
    expect(html).toContain('k-binkey" aria-label="Elimina 800 g"');
    expect(html).toContain('k-kinadd" aria-label="+"');
    // the tile says its icon alone: its numbers are inside
    expect(html).toMatch(
      /k-grownname" aria-hidden="true"><span class="k-glyph(?:(?!k-kinname).)*?<\/button>/,
    );
  });
  it("a brand grown: its name typed, its price read, the key that takes its pick off", async () => {
    const brand = (key: string, open = false): VariantTile => ({
      key,
      label: key,
      values: ["372 kcal"],
      more: ["5,90 €/kg"],
      onRename: none,
      ...(open ? { open: true } : {}),
    });
    const two = await drawn([brand("Quaker", true), brand("Coop")], "Quaker", "La media");
    expect(two).toMatch(
      /k-growntype name"><button[^>]*><span class="k-growntext">Quaker/,
    );
    expect(two).toContain('<span class="k-readtile">5,90 €/kg</span>');
    expect(two).toContain('aria-label="La media"');
    // one alone too: the food's own values are behind it
    const one = await drawn([brand("Quaker", true)], "Quaker", "I valori del cibo");
    expect(one).toContain('aria-label="I valori del cibo"');
  });
});

describe("a chip small, opened by the tap that picks it (W-214, Q-646 (a), PAT-103)", () => {
  const draw = (on: string | undefined) =>
    renderToStaticMarkup(
      <VariantRow
        items={[
          {
            key: "q",
            label: "Quaker",
            values: ["372 kcal"],
            more: ["5,90 €/kg"],
            voto: 72,
            strip: [
              { w: 40, c: "red" },
              { w: 60, c: "blue" },
            ],
          },
          { key: "e", label: "Esselunga", values: ["370 kcal"], more: ["2,10 €/kg"] },
        ]}
        on={on}
        onPick={() => {}}
        words={{ row: "Marche", add: "+", name: "Nome" }}
      />,
    );
  it("small: its name, its kcal, its voto in its band's colour, its strip; no price", () => {
    const html = draw(undefined);
    expect(html).toMatch(
      /<span class="k-kinname">Quaker<\/span><span class="k-kinmeta">372 kcal<\/span><b class="k-vn" style="color:var\(--herb\)">72<\/b><span class="k-ribbon" aria-hidden="true"><span style="width:40%;background:red">/,
    );
    expect(html).not.toContain("€/kg");
  });
  it("on: its price too, and only its own", () => {
    const html = draw("q");
    expect(html).toContain("5,90 €/kg");
    expect(html).not.toContain("2,10 €/kg");
    expect(html).toMatch(/k-variant opens on" aria-pressed="true"/);
  });
  it("a tile with nothing to open is as it was", () => {
    const html = renderToStaticMarkup(
      <VariantRow
        items={[{ key: "a", label: "Sab 19", meta: "72" }]}
        on="a"
        onPick={() => {}}
        words={{ row: "Sessioni", add: "", name: "" }}
      />,
    );
    expect(html).toContain(
      '<button type="button" class="k-chip k-hchip k-kin k-variant on" aria-pressed="true"><span class="k-kinname">Sab 19</span><span class="k-kinmeta">72</span></button>',
    );
  });
});

describe("chipLeft: where the tapped chip goes (row-slide, W-214)", () => {
  // a fixed walk of numbers: the same cases on every run
  let seed = 7;
  const next = (a: number, b: number) => {
    seed = (seed * 48271) % 2147483647;
    return a + (seed / 2147483647) * (b - a);
  };
  it("always under the finger; whole where the row has the room; clear of the fades where it can", () => {
    for (let i = 0; i < 5000; i++) {
      const row = next(200, 360);
      const width = next(28, 420);
      const x = next(10, row - 10);
      const small = next(28, 200);
      const was = x - next(0, small);
      const first = next(0, 1) < 0.2;
      const last = next(0, 1) < 0.2;
      const l = chipLeft({ row, width, was, x, first, last });
      expect(l).toBeLessThanOrEqual(x - 8 + 1e-6);
      expect(l + width).toBeGreaterThanOrEqual(x + 8 - 1e-6 - Math.max(0, 16 - width));
      if (width <= row - 64 && x > 40 && x < row - 40) {
        expect(l).toBeGreaterThanOrEqual((first ? 2 : 32) - 1e-6);
        expect(l + width).toBeLessThanOrEqual(row - (last ? 2 : 32) + 1e-6);
      }
    }
  });
  it("a chip with room to open where it is does not move", () => {
    expect(
      chipLeft({ row: 340, width: 120, was: 60, x: 80, first: false, last: false }),
    ).toBe(60);
  });
});
