import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HolidayTile, holidayPieces } from "./HolidayTile";

describe("FestaTile (W-152, Q-488 (f); VIS-90)", () => {
  it("at rest is the words tile, lit, with its marks hidden from a reader and no pieces", () => {
    const h = renderToStaticMarkup(
      <HolidayTile>Giornata chiusa: ho segnato tutto</HolidayTile>,
    );
    expect(h).toMatch(
      /^<span class="k-infotile k-festa">Giornata chiusa: ho segnato tutto/,
    );
    expect(h).toContain('<span class="k-festa-marks" aria-hidden="true">');
    expect(h).not.toContain("k-festa-sky");
  });
  it("plays only with `go`", () => {
    expect(renderToStaticMarkup(<HolidayTile go>x</HolidayTile>)).toContain(
      "k-infotile k-festa go",
    );
  });
  it("forty pieces from inside the tile, each up first then down, the same every time", () => {
    const box = { left: 28, top: 460, width: 215, height: 48 };
    const a = holidayPieces(box);
    expect(a).toHaveLength(40);
    expect(a).toEqual(holidayPieces(box));
    for (const p of a) {
      expect(p.left).toBeGreaterThanOrEqual(box.left);
      expect(p.left).toBeLessThanOrEqual(box.left + box.width);
      expect(p.y).toBeLessThan(0);
      expect(p.fall).toBeGreaterThan(0);
    }
  });
});
