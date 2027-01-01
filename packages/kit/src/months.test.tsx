// The month's name takes no line of its own (W-219 (7)): a tile by the day's title on Oggi, the
// months over its open month, a period's arrows by its dates. In the days of a thing: `time.test.tsx`.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DateNav } from "./DateNav";
import { RangeNav } from "./RangeNav";

describe("DateNav as the page's header: the month is a tile by the title (W-219 (7))", () => {
  const head = (day: string) =>
    renderToStaticMarkup(
      <DateNav
        day={day}
        today="2026-12-16"
        hrefBase="/oggi/"
        levelKey="t"
        bars={{}}
        rhythm={{}}
        page={{ of: { place: "oggi" }, context: "Riposo" }}
      />,
    );
  it("its name and the week's dots in one tile; no line for the month, no week's number", () => {
    const h = head("2026-12-16");
    const tile = h.slice(h.indexOf('class="k-monthtile"') - 200, h.indexOf("Profilo"));
    expect(tile).toContain('aria-label="dicembre. Tocca per aprire il mese"');
    expect(tile).toContain("<span>dic</span>");
    expect(tile.match(/<i /g)).toHaveLength(3);
    expect(h).not.toMatch(/sett\.|Dicembre/);
    expect(h).not.toContain("Torna a oggi");
  });
  it("away from today the way back stands before the title, in the sign's place", () => {
    const h = head("2026-12-30");
    expect(h).toContain(
      '<a class="back" href="/oggi/2026-12-16" aria-label="Torna a oggi">↩</a><h1 class="k-ph-t"><button',
    );
  });
  it("the open month's line: the months as links, the same day in each, clamped", () => {
    const h = head("2026-12-31");
    for (const [d, name] of [
      ["2026-10-31", "ottobre"],
      ["2026-11-30", "novembre"],
      ["2027-01-31", "gennaio 2027"],
      ["2027-02-28", "febbraio 2027"],
    ])
      expect(h).toContain(`<a href="/oggi/${d}" aria-label="${name}">`);
    expect(h).toContain('aria-label="dicembre. Tocca per chiudere il mese"');
  });
});

it("a period's arrows stand beside its dates, none at the sides of its month", () => {
  const h = renderToStaticMarkup(
    <RangeNav
      from="2026-11-10"
      to="2026-12-09"
      today="2026-12-16"
      prevHref="/before"
      nextHref="/after"
      todayHref="/now"
      presets={[]}
      dayHref={(d) => "/oggi/" + d}
    />,
  );
  const line = h.slice(0, h.indexOf("<nav"));
  const order = ["/before", 'class="ttl"', "/after", "/now"].map((t) => line.indexOf(t));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(order[0]).toBeGreaterThan(0);
  expect(h.match(/k-side/g)).toHaveLength(2);
});
