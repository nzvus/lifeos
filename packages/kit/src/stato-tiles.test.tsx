import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatoTiles } from "./StatoTiles";

describe("StatoTiles — one look for every stato (PAT-113)", () => {
  it("a stato not takeable yet wears the kit's disabled look, never pressed (Q-343 (a))", () => {
    const html = renderToStaticMarkup(
      <StatoTiles
        label="Stato di Pranzo"
        options={[
          {
            key: "inFrigo",
            label: "In frigo",
            group: "conservazione",
            drawing: "inFrigo",
            touches: [],
          },
          {
            key: "scaldato",
            label: "Scaldato",
            group: "riscaldamento",
            drawing: "scaldato",
            touches: [],
            off: true,
          },
        ]}
        value={[]}
        onToggle={() => {}}
      />,
    );
    const tiles = html.split("<button").slice(1);
    expect(tiles[0]).not.toContain("aria-disabled");
    expect(tiles[1]).toContain('aria-disabled="true"');
    expect(tiles[1]).toContain('aria-pressed="false"');
  });

  const opt = (key: string) => ({
    key,
    label: key,
    group: "cottura",
    drawing: key,
    touches: [],
  });
  it("more than three are squares, each named for a screen reader; three keep their names (W-147, Q-413 (A))", () => {
    const row = (keys: string[], lens = false) =>
      renderToStaticMarkup(
        <StatoTiles
          label="Stato di Patate"
          options={keys.map(opt)}
          value={["lessato"]}
          onToggle={() => {}}
          lens={lens}
        />,
      );
    const four = row(["lessato", "alVapore", "alForno", "fritto"]);
    expect(four).toContain('class="k-hrow k-statorow sq"');
    expect(four.split('aria-label="').length - 1).toBe(5);
    // at rest no tile is open: the row always fits
    expect(four).not.toContain(" open");
    expect(row(["lessato", "alVapore", "alForno"])).toContain(
      'class="k-hrow k-statorow"',
    );
    // a lens picks nothing: none faint (Q-415 N1)
    expect(row(["lessato", "alVapore", "alForno", "fritto"], true)).toContain("sq lens");
  });
});

describe("StatoTiles — a tile held (PAT-113; his W-165, W-166, W-141 M3)", () => {
  it("a tile with a hold is the kit's held tile; a start bought raw is only its lock", () => {
    const html = renderToStaticMarkup(
      <StatoTiles
        label="Stato di Carote"
        lens
        options={[
          {
            key: "start",
            label: "Crudo",
            group: "start",
            drawing: "",
            touches: [],
            locked: true,
            nodata: true,
            bare: true,
            chips: {
              title: "Come lo compri",
              what: "Tocca quello che è già quando lo compri.",
              options: [
                { key: "surgelato", label: "Surgelato", drawing: "surgelato", on: false },
              ],
              toggle: () => {},
            },
          },
          {
            key: "fritto",
            label: "Fritto",
            group: "cottura",
            drawing: "fritto",
            touches: [],
            off: true,
            onHold: () => {},
          },
        ]}
        value={[]}
        onToggle={() => {}}
      />,
    );
    // both held; the raw start has its lock and no word, the stato off is dimmed and named
    expect(html.match(/k-hold/g)?.length).toBe(2);
    expect(html).toContain("bare");
    expect(html).toContain("k-statolock");
    expect(html).toMatch(/aria-disabled="true"[^>]*>.*Fritto/s);
    expect(html).not.toMatch(/k-statoname">Crudo/);
  });
});
