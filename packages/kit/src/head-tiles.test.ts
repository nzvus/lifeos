// The head in tiles (PAT-102, VIS-111, VIS-63): what the gallery's photos and the layout check
// see in the browser, held here on kit.css's own words, before a browser is opened.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MET, PART } from "./format";
import { zoom } from "./Score";

const css = fs.readFileSync(
  path.resolve(import.meta.dirname, "../styles/kit.css"),
  "utf8",
);
/** The last rule whose selector ends with these words. */
const rule = (selector: string) => {
  const at = css.lastIndexOf(selector + " {");
  return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
};

describe("a box's head in tiles", () => {
  it("the open door is lit under its dark words", () => {
    expect(rule('.k-doorbar .k-doors > [aria-pressed="true"]')).toMatch(
      /background: var\(--ink\);/,
    );
  });
  it("an opened day's key whose panel is open is ink, after the light look of the others", () => {
    const lit =
      /> \.k-btn\[aria-pressed="true"\]:is\(\.k-box\.bands \.k-btn\.act, \*\) \{([^}]*)\}/;
    const [, look = ""] = lit.exec(css) ?? [];
    expect(look).toMatch(/background: var\(--ink\);\s+color: var\(--paper\);/);
    expect(css.search(lit)).toBeGreaterThan(
      css.lastIndexOf(".k-timeground .k-grownpart > .k-btn:is("),
    );
    expect(rule(".k-choicelist.inside .k-chip.k-choiceopt.on")).toMatch(
      /background: var\(--ink\);\s+color: var\(--paper\);/,
    );
  });
  it("the mini score's ground is its tile's, the bands at the drawing's heights", () => {
    const tile = rule(".k-trail:has(> .k-sky.mini + .k-vn)");
    const [part, met] = [PART, MET].map((v) => Math.round(zoom(v / 100) * 100) + "%");
    expect(tile).toContain(`var(--heat-bad) 2.25%, transparent) ${part},`);
    expect(tile).toContain(`var(--heat-fair) 2.25%, transparent) ${part} ${met},`);
    expect(tile).toContain(`var(--heat-good) 2.25%, transparent) ${met}`);
    // once: the drawing no longer draws them there
    expect(rule(".k-trail:has(> .k-vn) .k-voto-bars > rect")).toContain("display: none");
  });
  it("an action beside a name on two lines is as tall as it", () => {
    expect(rule(".k-top > .k-line > .k-trail > .k-btn")).toMatch(/align-self: stretch;/);
  });
});
