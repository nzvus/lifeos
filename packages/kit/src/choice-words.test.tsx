// Q-506 (a), Q-507 (C), PAT-13: a choice he changes says each option's «cos'è» inside its grown tile; no hold explains (R6).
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
  it("a worded choice, even of two, grows its tile, each choice its name in bold and its words on the line", () => {
    const html = renderToStaticMarkup(sides(true, "sides"));
    expect(html).toContain("k-grown");
    const run = (name: string, text: string) =>
      `<span class="ln"><b class="nm">${name}</b>: ${text}</span>`;
    expect(html).toContain(run("Insieme", "Le due braccia insieme."));
    expect(html).toContain(run("Un lato", "Un lato alla volta."));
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
