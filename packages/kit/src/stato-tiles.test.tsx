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
