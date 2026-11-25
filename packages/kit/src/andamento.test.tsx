import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Andamento } from "./Andamento";

describe("Andamento: the tile is the instrument, with levels (VIS-70, VIS-102, VIS-111; §259)", () => {
  const d = {
    fam: "fam-habit",
    name: "Creatina",
    value: "61",
    unit: "%",
    say: "piene tra 6 giorni",
    levels: [
      {
        name: "scorte",
        panels: [
          { p: "tank" as const, level: 0.61, history: [0.3, 0.61], fullLabel: "piene" },
        ],
      },
      {
        name: "prese",
        panels: [{ p: "facts" as const, facts: [{ v: "7 su 14", w: "prese" }] }],
      },
    ],
  };
  it("level 0: its ground, its words said once for a screen reader with the next level", () => {
    const h = renderToStaticMarkup(<Andamento d={d} />);
    expect(h).toContain("Creatina: 61 %, piene tra 6 giorni. scorte: tocca per prese");
    expect(h).toContain("height:61%");
    expect(h).not.toContain("k-at-facts");
  });
});
