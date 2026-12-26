// Q-506 (a), PAT-13 (the user's 26 Dec, way B, in place of Q-507 (C)): grown, the choice that is on says its «cos'è»; no hold explains (R6).
import "./testing/inside";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutWords } from "./About";
import { FactRow } from "./FactRow";

const words = {
  "sides:both": { what: "Le due braccia insieme.", touches: "" },
  "sides:one": { what: "Un lato alla volta.", touches: "" },
};
const sides = (open: boolean, of?: string) => (
  <AboutWords words={words}>
    <FactRow
      label="Esercizio"
      facts={[
        {
          key: "sides",
          label: "Lati",
          shown: "Insieme",
          about: { of: "sides:both", title: "Insieme" },
          choose: {
            value: "both",
            options: [
              { value: "both", label: "Insieme" },
              { value: "one", label: "Un lato" },
            ],
            open,
            ...(of ? { of } : {}),
            save: async () => null,
          },
        },
      ]}
    />
  </AboutWords>
);

describe("a grown choice: all tiles, the one on with its words (PAT-13, way B)", () => {
  it("a worded choice, even of two, grows its tile: the one on its name in bold and its words on the line, the other its name", () => {
    const html = renderToStaticMarkup(sides(true, "sides"));
    expect(html).toContain("k-grown");
    expect(html).toMatch(
      /k-choiceopt on" aria-pressed="true"><span class="k-choicewhat"><b>Insieme<\/b> le due braccia insieme<\/span>/,
    );
    expect(html).toMatch(/k-choiceopt" aria-pressed="false">Un lato<\/button>/);
    // in the area under the row, not in the tile nor in a tile beside
    expect(html).toMatch(/<\/span><\/div><div class="k-grownpart" role="group"/);
  });
  it("shut, its tile has no hold (R6: a hold never explains)", () => {
    const html = renderToStaticMarkup(sides(false, "sides"));
    expect(html).not.toContain("k-hold");
    expect(html).not.toContain("k-choiceopt");
  });
  it("a choice of two with no words still goes to the next on a tap (W-124)", () => {
    const html = renderToStaticMarkup(sides(true));
    expect(html).not.toContain("k-grown");
  });
});
