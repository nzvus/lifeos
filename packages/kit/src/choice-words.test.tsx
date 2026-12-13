// Q-506 (a), Q-507 (C): a choice he changes says each option's «cos'è» in its row of choices; no hold explains (R6).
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

describe("Q-507 (C) every choice with its words, read before it is picked", () => {
  it("a worded choice, even of two, opens as its row, each choice its words", () => {
    const html = renderToStaticMarkup(sides(true, "sides"));
    expect(html).toContain("k-facts choosing worded");
    expect(html).toContain('<span class="k-choicewhat">Le due braccia insieme.</span>');
    expect(html).toContain('<span class="k-choicewhat">Un lato alla volta.</span>');
  });
  it("shut, its tile has no hold (R6: a hold never explains)", () => {
    const html = renderToStaticMarkup(sides(false, "sides"));
    expect(html).not.toContain("k-hold");
    expect(html).not.toContain("k-choicewhat");
  });
  it("a choice of two with no words still goes to the next on a tap (W-124)", () => {
    const html = renderToStaticMarkup(sides(true));
    expect(html).not.toContain("choosing");
  });
});
