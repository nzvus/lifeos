import "./testing/inside";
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
    expect(html).toContain(
      '<b class="nm">Legumi</b>: Semi secchi di leguminose. Conta in: Il disegno del cibo.',
    );
    expect(html).not.toContain("EFSA FoodEx2");
  });

  it("with no title, the name its words carry (a nutrient's)", () => {
    const vitE = { name: "Vitamina E", what: "Protegge i grassi.", touches: "Il cielo." };
    const html = renderToStaticMarkup(
      <AboutWords words={{ "nutrient:vitE": vitE }}>
        <AboutTile of="nutrient:vitE" />
      </AboutWords>,
    );
    expect(html).toContain('<b class="nm">Vitamina E</b>: Protegge i grassi.');
  });

  it("draws nothing for a key with no text", () => {
    const html = renderToStaticMarkup(
      <AboutWords words={words}>
        <AboutTile of="group:meat" title="Carne" />
      </AboutWords>,
    );
    expect(html).toBe("");
  });

  const legumes = (open: boolean) =>
    renderToStaticMarkup(
      <AboutWords words={words}>
        <FactRow
          label="Altri valori"
          facts={[
            {
              key: "group",
              label: "Gruppo",
              shown: "Legumi",
              about: { of: "group:legumes", title: "Legumi", open },
            },
          ]}
        />
      </AboutWords>,
    );
  it("a fact's «cos'è» is the same tile grown, its text whole under it, each piece a tile (PAT-13; the user's 26 Dec)", () => {
    expect(legumes(false)).toMatch(/class="k-facthead"[^>]*aria-expanded="false"/);
    expect(legumes(false)).not.toContain("k-infotile");
    const html = legumes(true);
    expect(html).toMatch(/class="k-facthead"[^>]*aria-expanded="true"/);
    // with no second tap: its source is there, and no loose words
    expect(html).toMatch(/k-grownpart.*<b>Legumi<\/b>.*<b>fonte<\/b> EFSA FoodEx2/);
    expect(html).not.toContain("k-infotile");
  });
});
