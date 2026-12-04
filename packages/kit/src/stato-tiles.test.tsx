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
});
