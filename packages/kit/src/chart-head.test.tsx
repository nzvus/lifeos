import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Andamento } from "./Andamento";
import { ChartHead } from "./ChartHead";

// Q-250 (a) and his 2 Dec: every time chart's top one row of tiles, the icon first
describe("ChartHead — the time charts' one head (VIS-115, Q-250 (a))", () => {
  it("the icon in a small tile first, then the value · unit · arrow in its tone, then the chart's own", () => {
    const h = renderToStaticMarkup(
      <ChartHead
        glyph={{ fam: "money" }}
        head={{ value: "4,60", unit: "€", arrow: "down", tone: "good" }}
      >
        <span className="mine">x</span>
      </ChartHead>,
    );
    expect(h).toMatch(/^<div class="k-chead" role="group"><span class="k-chead-icon">/);
    expect(h).toContain(
      '<span class="k-chead-val good"><b>4,60</b><span>€</span><i aria-label="in discesa">↘</i></span>',
    );
    expect(h.indexOf("k-chead-val")).toBeLessThan(h.indexOf("mine"));
  });
  it("no value given (another head says it): the icon and the chart's own only", () => {
    const h = renderToStaticMarkup(<ChartHead glyph={{ fam: "money" }} />);
    expect(h).not.toContain("k-chead-val");
  });
});

describe("Andamento under the one head (Q-250 (a))", () => {
  const d = {
    fam: "fam-drink",
    name: "Acqua",
    value: "1,4",
    unit: "l",
    say: "1 giorno su 7 al bisogno",
    tone: "warn" as const,
    levels: [
      { name: "settimana", panels: [] },
      { name: "mesi", panels: [] },
    ],
  };
  it("its words in the row over its tile, its family's icon, the line a tile, the level's dots", () => {
    const h = renderToStaticMarkup(<Andamento d={d} />);
    expect(h).toMatch(
      /^<div class="k-atw fam-drink"><div class="k-chead" aria-hidden="true">/,
    );
    expect(h).toContain('<span class="k-chead-val warn"><b>1,4</b><span>L</span></span>');
    expect(h).toContain(
      '<span class="k-chead-say warn"><span>1 giorno su 7 al bisogno</span></span>',
    );
    expect(h).toContain("k-chead-lv");
    expect(h).not.toContain("k-at-words");
    // the tile's own tap still says it all, the head is not read twice
    expect(h).toMatch(/aria-label="Acqua: 1,4 L, 1 giorno su 7 al bisogno\./);
  });
});
