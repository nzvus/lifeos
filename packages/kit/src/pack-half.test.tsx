/** A confezione's own half in its box (Q-153 (a), PAT-30). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanBox } from "./PlanBox";

const entry = { fam: "food" as const, title: "Yogurt", value: "97 kcal/100", href: "/x" };

describe("PlanBox: a confezione picked", () => {
  it("a confezione with its own label shows its own half, not its marca's (Q-153 (a))", () => {
    const half = (says: string) => ({
      made: says,
      parts: "Usato in",
      first: "kcal",
      panel: () => null,
    });
    const html = renderToStaticMarkup(
      <PlanBox
        entry={entry}
        startOpen
        variants={[
          {
            key: "o",
            label: "Orto",
            slots: [],
            halves: half("9 g"),
            children: {
              items: [{ key: "500", label: "500 g" }],
              words: { row: "Confezioni", add: "Nuova", name: "Grammi" },
              own: { "500": { halves: half("7 g") } },
            },
          },
        ]}
      />,
    );
    expect(html).toContain(">7 g</button>");
    expect(html).not.toContain(">9 g</button>");
  });
});
