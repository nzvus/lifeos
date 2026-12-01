import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IngredientTable, shareBackground } from "./IngredientTable";

const words = { add: "Aggiungi", edit: (n: string) => "Quanto " + n, remove: "Togli" };
const noop = () => {};

describe("IngredientTable (PAT-13, PAT-103: names shared by parents, amounts typed in place)", () => {
  it("shares a name's background among its parents in exact proportion, the rest plain", () => {
    expect(shareBackground([])).toBeUndefined();
    expect(
      shareBackground([
        { tone: 0, w: 50 },
        { tone: 1, w: 25 },
      ]),
    ).toBe(
      "linear-gradient(to right, var(--kin-t0) 0.0% 50.0%, var(--kin-t1) 50.0% 75.0%, transparent 75.0%)",
    );
  });

  it("an editable amount is a button to type in; one all its parents' is fixed; the add row first", () => {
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
            shares: [{ tone: 0, w: 100 }],
            editable: false,
          },
          {
            key: "b",
            name: "Nocciole",
            amount: "20 g",
            value: 20,
            unit: "g",
            shares: [],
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
  });
});

describe("IngredientTable's search (PAT-103, his §180): under its add tile, like «+ genitore»", () => {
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
            shares: [],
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
    shares: [],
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

// Q-184 (a), VIS-43: a row's cibo voto, small, on the tile that opens it
describe("IngredientTable's voti (Q-184 (a))", () => {
  const row = {
    key: "a",
    name: "Carote",
    amount: "120 g",
    value: 120,
    unit: "g",
    shares: [],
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

describe("IngredientTable: a line's marca held is a drop-down (PAT-13, his §311, Q-51 (a))", () => {
  const row = (choose: boolean) => ({
    key: "oats",
    name: "Avena",
    meta: "Quaker",
    amount: "50 g",
    value: 50,
    unit: "g",
    shares: [],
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
  it("with its marche the marca holds; without, plain words", () => {
    const draw = (c: boolean) =>
      renderToStaticMarkup(
        <IngredientTable words={words} onSet={noop} onRemove={noop} rows={[row(c)]} />,
      );
    expect(draw(true)).toMatch(
      /k-misnum k-hold"[^>]*><span class="k-meta k-clip">Quaker/,
    );
    expect(draw(false)).not.toContain("k-hold");
    expect(draw(false)).toContain('<span class="k-meta k-clip">Quaker</span>');
  });
});
