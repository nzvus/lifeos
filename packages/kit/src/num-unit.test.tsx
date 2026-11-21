import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NumUnit } from "./NumUnit";

describe("NumUnit (VIS-11, his §161, §197): the unit a size smaller, «kcal/100» a small fraction", () => {
  it("a plain unit after its number", () => {
    const html = renderToStaticMarkup(<NumUnit v={"1.633 kcal"} className="b3" />);
    expect(html).toContain('<span class="k-unit"> kcal</span>');
  });
  it("a unit per 100 as a fraction", () => {
    const html = renderToStaticMarkup(<NumUnit v={"372 kcal/100"} className="d4" />);
    expect(html).toContain('class="k-frac"');
    expect(html).toContain("<span>kcal</span><span>100</span>");
  });
  it("a time keeps its words; a unit per week is not a fraction", () => {
    expect(renderToStaticMarkup(<NumUnit v="5 h 50" className="d4" />)).not.toContain(
      "k-unit",
    );
    expect(
      renderToStaticMarkup(<NumUnit v={"−0,9\u00a0kg/sett."} className="d4" />),
    ).not.toContain("k-frac");
  });
});
