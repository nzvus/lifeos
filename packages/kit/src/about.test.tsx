import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutTile, AboutWords } from "./About";
import { FactRow } from "./FactRow";

const words = {
  "group:legumes": {
    what: "Semi secchi di leguminose.",
    touches: "Il disegno del cibo.",
    source: "EFSA FoodEx2",
  },
};

describe("About — a thing's «cos'è» in place, from the app's words (PAT-51, VIS-111; Q-304 (a))", () => {
  it("draws the explained fact's tile with what it is and what it changes, shut", () => {
    const html = renderToStaticMarkup(
      <AboutWords words={words}>
        <AboutTile of="group:legumes" title="Legumi" />
      </AboutWords>,
    );
    expect(html).toContain("k-infotile explain");
    expect(html).toContain("Semi secchi di leguminose. Conta in: Il disegno del cibo.");
    expect(html).not.toContain("EFSA FoodEx2");
  });

  it("draws nothing for a key with no text", () => {
    const html = renderToStaticMarkup(
      <AboutWords words={words}>
        <AboutTile of="group:meat" title="Carne" />
      </AboutWords>,
    );
    expect(html).toBe("");
  });

  it("a fact row stays one row until a tile with a «cos'è» is tapped", () => {
    const html = renderToStaticMarkup(
      <AboutWords words={words}>
        <FactRow
          label="Altri valori"
          facts={[
            {
              key: "group",
              label: "Gruppo",
              shown: "Legumi",
              about: { of: "group:legumes", title: "Legumi" },
            },
          ]}
        />
      </AboutWords>,
    );
    expect(html).toContain("k-facts");
    expect(html).not.toContain("k-infotile");
  });
});
