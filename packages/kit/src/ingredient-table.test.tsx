import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShutBox } from "./ThingBox";
import { rowLit, IngredientTable, priceBackground } from "./IngredientTable";
import { PartLightContext, PRICE_LIT } from "./part-light";

const words = { add: "Aggiungi", edit: (n: string) => "Quanto " + n, remove: "Togli" };
const noop = () => {};

describe("IngredientTable (PAT-13, PAT-103: names, amounts typed in place)", () => {
  it("a pasto held is the Library's own shut row, a tap goes to it, then its «× k» typed (Q-630 (a))", () => {
    const node = <ShutBox entry={{ fam: "food", title: "Ragù", value: "310 kcal" }} />;
    const html = renderToStaticMarkup(
      <IngredientTable
        words={words}
        onSet={noop}
        onRemove={noop}
        rows={[
          {
            key: "r",
            name: "Ragù",
            amount: "× 1,5",
            value: 1.5,
            unit: "",
            editable: true,
            held: { node, onOpen: noop },
          },
        ]}
      />,
    );
    // the very same markup, not a likeness of it
    expect(html).toContain(renderToStaticMarkup(node));
    expect(html).toContain('class="k-irow held"');
    expect(html).toContain('aria-label="Apri Ragù"');
    expect(html).toMatch(/aria-label="Quanto Ragù"[^>]*>× 1,5</);
    expect(html).not.toContain("k-iname");
  });

  it("an editable amount is a button to type in; one not his to change is fixed; the add row first", () => {
    const html = renderToStaticMarkup(
      <IngredientTable
        words={words}
        onSet={noop}
        onRemove={noop}
        onAdd={noop}
        rows={[
          {
            key: "a",
            name: "Latte",
            amount: "400 ml",
            value: 400,
            unit: "ml",
            editable: false,
          },
          {
            key: "b",
            name: "Nocciole",
            amount: "20 g",
            value: 20,
            unit: "g",
            editable: true,
          },
        ]}
      />,
    );
    expect(html.indexOf("Aggiungi")).toBeLessThan(html.indexOf("Latte"));
    expect(html).toContain('aria-label="Quanto Nocciole"');
    expect(html).not.toContain('aria-label="Quanto Latte"');
    expect(html).toContain("k-iamount fixed");
    expect(html).not.toMatch(/>−</);
    // the corner on the one he can change, none on the fixed (PAT-13 R4)
    expect(html.match(/class="k-iqty k-editable"/g)).toHaveLength(1);
    expect(html).toContain(
      '<span class="k-iqty" role="cell"><span class="k-iamount fixed">',
    );
  });
});

describe("IngredientTable's search (PAT-103, his §180): under its add tile", () => {
  it("the add tile says it is open, the search in its window under it, the rows still below", () => {
    const html = renderToStaticMarkup(
      <IngredientTable
        words={words}
        onSet={noop}
        onRemove={noop}
        onAdd={noop}
        finding={<b>cerca</b>}
        rows={[
          {
            key: "a",
            name: "Latte",
            amount: "100 ml",
            value: 100,
            unit: "ml",
            editable: true,
          },
        ]}
      />,
    );
    expect(html).toContain('aria-expanded="true"');
    expect(html.indexOf("k-findwin")).toBeLessThan(html.indexOf("Latte"));
  });
});

describe("IngredientTable's open tiles (PAT-30, his §241 (g)): a column of tiles, each opening its row", () => {
  const row = {
    key: "a",
    name: "Fiocchi d'avena",
    amount: "60 g",
    value: 60,
    unit: "g",
    editable: false,
  };
  it("a row with a page ends in a link to it, labelled; one without has none", () => {
    const html = renderToStaticMarkup(
      <IngredientTable
        words={{ ...words, open: (n) => "Apri " + n }}
        onSet={noop}
        onRemove={noop}
        rows={[
          { ...row, href: "/cibo/cibo/1" },
          { ...row, key: "b", name: "Sale" },
        ]}
      />,
    );
    expect(html).toContain('href="/cibo/cibo/1"');
    expect(html).toContain('aria-label="Apri Fiocchi d&#x27;avena"');
    expect(html.match(/k-igo/g)).toHaveLength(1);
    expect(html.match(/k-irow go/g)).toHaveLength(1);
  });
});

// Q-184 (a), VIS-43: a row's food score, small, on the tile that opens it
describe("IngredientTable's voti (Q-184 (a))", () => {
  const row = {
    key: "a",
    name: "Carote",
    amount: "120 g",
    value: 120,
    unit: "g",
    editable: false,
    href: "/cibo/cibo/1",
  };
  const score = {
    value: 70,
    parts: [{ key: "density", name: "densità", score: 0.7, weight: 1 }],
  };
  it("a row with a voto draws a shut row's tile in place of the Elenco's icon; one column for them", () => {
    const html = renderToStaticMarkup(
      <IngredientTable
        words={words}
        onSet={noop}
        onRemove={noop}
        rows={[{ ...row, score } as never, { ...row, key: "b", name: "Brodo" }]}
      />,
    );
    expect(html).toContain("k-itable voted");
    // the shut row's tile (his 1 Dec): the skyline see-through, its number over it
    expect(html.match(/k-sky mini/g)).toHaveLength(1);
    expect(html).toMatch(/class="k-vn"[^>]*>70</);
    expect(html).toContain("voto 70");
  });
  it("no voto on any row: the table as it was", () => {
    const html = renderToStaticMarkup(
      <IngredientTable words={words} onSet={noop} onRemove={noop} rows={[row]} />,
    );
    expect(html).not.toContain("voted");
    expect(html).not.toContain("k-vn");
  });
});

describe("IngredientTable: a line's marca · confezione, one row under it (PAT-13, PAT-111; Q-409 (c), his W-145)", () => {
  const row = (choose: boolean) => ({
    key: "oats",
    name: "Avena",
    meta: "Quaker",
    amount: "50 g",
    value: 50,
    unit: "g",
    editable: true,
    ...(choose
      ? {
          metaChoose: {
            label: "Marca di Avena",
            value: "q",
            options: [
              { value: "", label: "Nessuna marca" },
              { value: "q", label: "Quaker" },
            ],
            save: async () => null,
          },
        }
      : {}),
  });
  it("with its marche the name's tile has the corner and opens them, no hold; without, plain words", () => {
    const draw = (c: boolean) =>
      renderToStaticMarkup(
        <IngredientTable words={words} onSet={noop} onRemove={noop} rows={[row(c)]} />,
      );
    expect(draw(true)).toMatch(
      /class="k-iname two k-editable" role="cell" aria-pressed="false" aria-expanded="false"/,
    );
    expect(draw(true)).toContain('<span class="k-meta k-clip">Quaker</span>');
    expect(draw(true)).not.toContain("k-hold");
    expect(draw(true)).not.toContain("k-choicelist");
    expect(draw(false)).not.toContain("k-iname two k-editable");
    expect(draw(false)).toContain('<span class="k-meta k-clip">Quaker</span>');
  });
});

describe("ChoiceList as a riga's row (Q-409 (c)): one sideways row, no band, no search", () => {
  it("open: the tiles in one row under the riga, the one on pressed, no sort band", () => {
    const html = renderToStaticMarkup(
      <IngredientTable
        words={words}
        onSet={noop}
        onRemove={noop}
        rows={[
          {
            key: "oats",
            name: "Avena",
            meta: "500 g · Lidl",
            amount: "50 g",
            value: 50,
            unit: "g",
            editable: true,
            metaChoose: {
              label: "Marca di Avena",
              value: "l",
              open: true,
              save: async () => null,
              sorts: [
                { key: "voto", label: "Voto" },
                { key: "perKg", label: "€/kg" },
              ],
              options: [
                {
                  value: "l",
                  label: "500 g · Lidl",
                  tint: "red",
                  face: { values: ["372 kcal"], more: ["0,89 €"], voto: 72 },
                },
                { value: "", label: "Nessuna marca", tint: "grey" },
              ],
            },
          },
        ]}
      />,
    );
    // its own tile grown, one piece with every other (Q-697 (a)): no frame, its marca said once
    expect(html).toContain('class="k-iname two k-editable k-grown"');
    expect(html).toContain('<div class="k-grownpart" role="group"');
    expect(html).not.toContain("choosing");
    expect(html).not.toContain("k-meta ");
    expect(html).toContain('class="k-stack g1 k-choicelist row"');
    expect(html).toContain('class="k-choices k-kinrow variants"');
    expect(html).not.toContain("k-sortband");
    expect(html).not.toContain("k-choicerow");
    expect(html).toMatch(/k-variant opens on" aria-pressed="true"[^>]*>.*?500 g · Lidl/);
    expect(html).toContain("0,89 €");
  });
});

describe("IngredientTable with the box's € tile on (Q-237 (a), W-40, FD-81)", () => {
  const row = (key: string, w?: number) => ({
    key,
    name: key,
    amount: "10 g",
    value: 10,
    unit: "g",
    editable: true,
    ...(w !== undefined ? { cost: { text: "0,10 €", w } } : {}),
  });
  const table = (lit: string | null) =>
    renderToStaticMarkup(
      <PartLightContext.Provider value={{ lit, set: () => {} }}>
        <IngredientTable
          words={words}
          onSet={noop}
          onRemove={noop}
          rows={[row("a", 40), row("b")]}
        />
      </PartLightContext.Provider>,
    );
  it("each line's cell filled by its share of the price, in the price colour", () => {
    expect(priceBackground(40)).toBe(
      "linear-gradient(to right, var(--price-fill) 40.0%, transparent 40.0%)",
    );
    const on = table(PRICE_LIT);
    expect(on).toContain("var(--price-fill) 40.0%");
    // a line with no price: no fill
    expect(on.match(/--price-fill/g)).toHaveLength(1);
  });
  it("off: no fill, no price line at the head, no «%» under the grams (the fill says it)", () => {
    const off = table(null);
    expect(off).not.toContain("--price-fill");
    expect(off).not.toContain("k-icost");
    expect(off).not.toMatch(/\d+ %/);
  });
});

describe("two rows of one part (W-260): one food on two lines of a pasto", () => {
  const rows = [
    { key: "rice", line: "rice#0" },
    { key: "rice", line: "rice#1" },
    { key: "milk", line: "milk#0" },
  ];
  const lit = (part: string | null, at: string | null) =>
    rows.filter((r) => rowLit(r, rows, part, at)).map((r) => r.line);
  it("a tap lights the row touched, never its twin", () => {
    expect(lit("rice", "rice#0")).toEqual(["rice#0"]);
    expect(lit("rice", "rice#1")).toEqual(["rice#1"]);
  });
  it("a part alone on its row is lit whatever was touched before; none lit, none", () => {
    expect(lit("milk", "rice#0")).toEqual(["milk#0"]);
    expect(lit("milk", null)).toEqual(["milk#0"]);
    expect(lit(null, "rice#0")).toEqual([]);
  });
});
