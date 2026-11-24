import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Nutrients } from "./Nutrients";

describe("Nutrients with only one group: open, under its door's name (VIS-50; his Q-34 (a))", () => {
  it("an assunzione's «Composti»: its bar drawn at once, no micros' row, nothing folded", () => {
    const h = renderToStaticMarkup(
      <Nutrients
        data={{
          macros: [],
          micros: {
            summary: "",
            groups: [
              {
                name: "Composti",
                items: [{ name: "Caffeina", v: 95, t: 400, unit: "mg", state: "good" }],
              },
            ],
          },
        }}
      />,
    );
    // its door names it: no second title (k-cap) over its one group
    expect(h).not.toContain("k-cap");
    expect(h).toContain("Caffeina");
    expect(h).toContain("k-mmicro");
    expect(h).not.toContain("Vitamine e minerali");
    expect(h).not.toContain("A posto");
  });
});
