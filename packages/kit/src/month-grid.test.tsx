// The one month grid (W-219): the letters, the blank cells, a day with a page and a day that is a key.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthDot, MonthGrid } from "./MonthGrid";

describe("MonthGrid", () => {
  it("a day with a page is a link, as Oggi's month draws it", () => {
    const h = renderToStaticMarkup(
      <MonthGrid
        day="2026-12-16"
        label="Il mese"
        cell={(d) => ({
          href: "/oggi/" + d,
          mark: d === "2026-12-16" ? "today" : "",
          label: d,
          drawn: <MonthDot tone="transparent" />,
        })}
      />,
    );
    expect(h).toContain(
      '<a href="/oggi/2026-12-16" class="c today" aria-label="2026-12-16"><span>16</span><span class="dot" style="background:transparent"></span></a>',
    );
    expect(h).toContain('<span class="h">D</span><span class="c out"></span><a');
    expect(h.match(/<a /g)).toHaveLength(31);
  });

  it("with no page it is a key; a blank cell has no touch; what comes back signs its letter", () => {
    const h = renderToStaticMarkup(
      <MonthGrid
        day="2026-12-16"
        label="Dicembre"
        sign={(n) => n === 2 && <i>+</i>}
        cell={(d) => ({ label: d, press: { "data-day": d } })}
      />,
    );
    expect(h.match(/<button /g)).toHaveLength(31);
    expect(h.match(/<span class="c out"><\/span>/g)).toHaveLength(1);
    expect(h.match(/class="h again"/g)).toHaveLength(1);
    expect(h).toContain('<span class="h again">M<i>+</i></span>');
  });
});
