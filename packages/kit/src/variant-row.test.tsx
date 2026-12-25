import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { chipLeft } from "./row-slide";
import { VariantRow } from "./VariantRow";

describe("VariantRow, its «+» (PAT-103)", () => {
  it("is one tile, with none, one or many: its icons, no words", () => {
    const plus = (n: number, kind: "brands" | "packs" | "meals") =>
      /<button type="button" class="k-chip k-hchip k-kinadd".*?<\/button>/.exec(
        renderToStaticMarkup(
          <VariantRow
            items={["a", "b", "c"].slice(0, n).map((key) => ({ key, label: key }))}
            on="a"
            onPick={() => {}}
            onAdd={async () => null}
            words={{ row: "Marche", add: "Nuova marca", name: "Nome" }}
            kind={kind}
          />,
        ),
      )?.[0];
    for (const kind of ["brands", "packs", "meals"] as const) {
      const many = plus(3, kind);
      expect(many).toBeTruthy();
      expect(many).not.toContain(">Nuova marca<");
      expect([plus(0, kind), plus(1, kind)]).toEqual([many, many]);
    }
  });
});

describe("VariantRow, a tile held (PAT-13, PAT-103; W-251)", () => {
  it("held, its name is typed over itself and the row's «+» is its bin (PAT-13, W-251)", () => {
    const html = renderToStaticMarkup(
      <VariantRow
        items={[
          { key: "q", label: "Quaker", onRename: async () => null },
          {
            key: "e",
            label: "Esselunga",
            tint: "red",
            onRename: async () => null,
            onRemove: () => {},
            held: true,
          },
        ]}
        on="q"
        onPick={() => {}}
        onAdd={async () => null}
        words={{ row: "Marche", add: "+", name: "Nome", rename: "Nuovo nome" }}
      />,
    );
    // the tile stays as at rest, in the brand's colour, its field beside it out of the flow
    expect(html).toMatch(
      /<button type="button" class="k-chip k-hchip k-kin k-variant k-hold" aria-pressed="false" style="--kin:red"><span class="k-kinname">Esselunga<\/span><\/button><input class="k-misin"[^>]*aria-label="Nuovo nome"[^>]*value="Esselunga"\/>/,
    );
    // the bin in the «+»'s own place, the row's first tile
    expect(html).toMatch(
      /aria-label="Marche"><button type="button" class="k-chip k-hchip k-kinadd k-binkey" aria-label="Elimina Esselunga"/,
    );
    expect(html).not.toContain('aria-label="+"');
    expect(html.match(/k-binkey/g)).toHaveLength(1);
    expect(html).toMatch(/k-variant on k-hold"[^>]*><span class="k-kinname">Quaker/);
  });

  it("a confezione held: its grams typed over themselves, its price its own tile (W-251)", () => {
    const pack = (key: string, held: boolean) => ({
      key,
      label: key + " g",
      meta: "1,19 €",
      edit: {
        value: 1.19,
        label: "Prezzo",
        save: async () => null,
        own: { none: "— €" },
      },
      size: { value: Number(key), label: "Grammi", save: async () => null },
      onRemove: () => {},
      ...(held ? { held: true } : {}),
    });
    const html = renderToStaticMarkup(
      <VariantRow
        items={[pack("800", false), pack("1250", true)]}
        on="800"
        onPick={() => {}}
        onAdd={async () => null}
        words={{ row: "Confezioni", add: "+", name: "Grammi" }}
        kind="packs"
      />,
    );
    expect(html).toMatch(
      /<span class="k-kinname">1250 g<\/span><\/button><span class="k-chip k-hchip k-kin k-variantprice k-editable"><button type="button" class="k-misnum k-tap" aria-label="Prezzo: Modifica">1,19 €<\/button><\/span><input class="k-misin"[^>]*aria-label="Grammi"[^>]*value="1250"\/>/,
    );
    expect(html).toContain('k-binkey" aria-label="Elimina 1250 g"');
    // at rest its size's tile holds, and still picks
    expect(html).toMatch(/k-variant paired on k-hold" aria-pressed="true"/);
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
