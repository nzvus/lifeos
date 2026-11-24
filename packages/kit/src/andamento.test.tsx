import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Andamento } from "./Andamento";

describe("Andamento: the tile is the instrument (VIS-102, VIS-111; proposals §258)", () => {
  it("says its number and its notable line in the tile, for a screen reader too", () => {
    const h = renderToStaticMarkup(
      <Andamento
        d={{
          kind: "tank",
          fam: "fam-habit",
          name: "Creatina",
          value: "61",
          unit: "%",
          say: "piene tra 6 giorni",
          level: 0.61,
          history: [0.3, 0.5, 0.61],
          fullLabel: "piene",
        }}
      />,
    );
    expect(h).toContain('aria-label="Creatina: 61 %, piene tra 6 giorni"');
    expect(h).toContain("height:61%");
  });
  it("a trend's goal is a band with its label, the future a fan", () => {
    const h = renderToStaticMarkup(
      <Andamento
        d={{
          kind: "trend",
          fam: "fam-body",
          name: "Peso",
          value: "76,3",
          say: "fermo",
          smooth: [76, 76.2, 76.3],
          lo: 72,
          hi: 77,
          goal: 72.3,
          goalLabel: "obiettivo 72,3",
          fan: { steps: 3, to: 76.4, spread: 0.5 },
        }}
      />,
    );
    expect(h).toContain('class="goal"');
    expect(h).toContain("obiettivo 72,3");
    expect(h).toContain('class="fan"');
  });
});
