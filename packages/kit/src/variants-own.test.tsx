import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { nextPick, PlanBox } from "./PlanBox";

const entry = { fam: "food", title: "Noci", value: "713 kcal/100" };

describe("a variants row's own (ADR-0068, W-188: a cibo's marche and their mean)", () => {
  it("its own tile first, lit with no variant picked: the thing's own shows (Q-513 (a), ADR-0068)", () => {
    const v = (key: string, label: string, kcal: string) => ({
      key,
      label,
      head: { value: kcal },
      slots: [{ key: "nova", label: "NOVA", word: "1" }],
    });
    const html = renderToStaticMarkup(
      <PlanBox
        entry={{ ...entry, value: "370 kcal/100" }}
        startOpen
        variantsLabel="Marche"
        variantsOwn={{ label: "Media", meta: "2 marche" }}
        picked="a"
        variants={[v("a", "Coop", "360 kcal/100"), v("b", "Quaker", "380 kcal/100")]}
      />,
    );
    expect(html.indexOf("Media")).toBeLessThan(html.indexOf("Coop"));
    expect(html).toContain('aria-pressed="true"><span class="k-kinname">Coop');
    expect(html).toContain('aria-pressed="false"><span class="k-kinname">Media');
  });

  it("the lit tile tapped again is none: the thing's own shows (Q-194 (a); ADR-0068, W-188)", () => {
    expect(nextPick("b", "b")).toBeUndefined();
    expect(nextPick("b", "a")).toBe("a");
    expect(nextPick(undefined, "a")).toBe("a");
  });
});
