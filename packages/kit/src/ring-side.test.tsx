// PAT-71 (W-251): the rings have their height before any script reads their width. The server drew
// them for a row of 300 px, 72 px high, and they went to 80 (390) or 63 (320) when the script
// came, all the day under them with them. That nothing moves was seen in the browser, 23 Dec.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MacroRings } from "./MacroRings";

const css = fs.readFileSync(
  path.resolve(import.meta.dirname, "../styles/kit.css"),
  "utf8",
);
const DATA = {
  macros: (["protein", "carbs", "fat", "fiber"] as const).map((key) => ({ key, v: 10 })),
  foods: [],
};

describe("a ring's square, its side (PAT-71)", () => {
  it("the server writes no size of its own: kit.css gives it", () => {
    const html = renderToStaticMarkup(<MacroRings data={DATA} />);
    expect(html.match(/class="k-ring-sq/g)).toHaveLength(4);
    expect(html).not.toMatch(/class="k-ring-sq[^>]*height/);
    expect(html).not.toMatch(/<svg[^>]*(width|height)=/);
    for (const of of ["k-ring-sq", "k-ring-svg"])
      expect(css).toMatch(new RegExp(`\\n\\.${of} \\{[^}]*height: var\\(--cell\\);`));
  });
  it("kit.css's side is the drawing's own, at every width", () => {
    const sum =
      /--cell: max\(40px, round\(down, \(round\(100cqw, 1px\) - (\d+)px\) \/ (\d+), 1px\)\);/;
    const [, gaps, n] = sum.exec(css)!.map(Number);
    // the drawing's: `MacroRings` `cell`, four rings, 4 px between them
    for (let w = 100; w <= 700; w++)
      expect(Math.max(40, Math.floor((w - gaps!) / n!))).toBe(
        Math.max(40, Math.floor((w - 4 * 3) / 4)),
      );
  });
});
