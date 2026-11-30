// A marca's confezioni: one tile per pack, size · price · €/kg · barcode (FD-01, OBJ-24).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PackRow, type PackWords } from "./PackRow";

const words: PackWords = {
  row: "Confezioni",
  pack: "Confezione",
  add: "Nuova confezione",
  size: "Peso",
  price: "Prezzo",
  held: "tieni premuto per archiviare o eliminare",
};
const save = () => Promise.resolve(null);

describe("PackRow (FD-01, OBJ-24)", () => {
  it("draws one tile per pack holding its size, price, €/kg and barcode", () => {
    const html = renderToStaticMarkup(
      <PackRow
        unit="g"
        words={words}
        items={[
          {
            key: "a",
            code: "20849054",
            size: 750,
            unit: "g",
            sizeShown: "750 g",
            price: { value: 5, shown: "5,00 €" },
            perKg: "6,67 €/kg",
            saveSize: save,
            savePrice: save,
          },
        ]}
      />,
    );
    expect(html.match(/class="k-pack"/g)).toHaveLength(1);
    for (const s of ["20849054", "750 g", "5,00 €", "6,67 €/kg"])
      expect(html).toContain(s);
  });

  it("asks «? g» for a pack with no size, never a word in its place, and no price field", () => {
    const html = renderToStaticMarkup(
      <PackRow
        unit="g"
        words={words}
        items={[
          { key: "b", size: null, unit: "g", sizeShown: "Confezione", savePrice: save },
        ]}
      />,
    );
    expect(html).toContain("? g");
    expect(html).not.toContain(">Confezione</span>");
    // a pack needs its size before its price is typed
    expect(html).not.toContain("Prezzo: ");
  });

  it("puts the «+» at the head, before the packs (VIS-110)", () => {
    const html = renderToStaticMarkup(
      <PackRow
        unit="g"
        words={words}
        onAdd={save}
        items={[{ key: "c", size: 500, unit: "g", sizeShown: "500 g" }]}
      />,
    );
    expect(html.indexOf("Nuova confezione")).toBeLessThan(html.indexOf("500 g"));
  });
});
