import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageSwipe } from "./PageSwipe";
import { DRAG, slideTo } from "./swipe-axis";

describe("PageSwipe (PAT-54; his §267 (e): from one day to the next anywhere on the page)", () => {
  it("a long sideways drag leads left to the next, right to the one before", () => {
    expect(slideTo(-DRAG - 1, 4)).toBe("next");
    expect(slideTo(DRAG + 1, -4)).toBe("prev");
  });
  it("a short one, or a scroll, leads nowhere", () => {
    expect(slideTo(-40, 0)).toBeNull();
    expect(slideTo(-90, 120)).toBeNull();
  });
  it("nothing at rest; dragged, the day it leads to slides in, lit at the end", () => {
    const rest = renderToStaticMarkup(
      <PageSwipe prev="/a" next="/b" prevLabel="dom 9" nextLabel="mar 11" />,
    );
    expect(rest).not.toContain("pill");
    const shown = renderToStaticMarkup(
      <PageSwipe prev="/a" next="/b" prevLabel="dom 9" nextLabel="mar 11" shown="next" />,
    );
    expect(shown).toContain("k-pgswipe next go");
    expect(shown).toContain("mar 11 ›");
  });
});
