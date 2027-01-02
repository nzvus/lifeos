// The head in tiles (PAT-102, VIS-111, VIS-63): what the gallery's photos and the layout check
// see in the browser, held here on kit.css's own words, before a browser is opened.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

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
  it("the open door stands on the accent, as all that is chosen (VIS-85)", () => {
    expect(rule('.k-doorbar .k-doors > [aria-pressed="true"]')).toMatch(
      /background: var\(--chosen\);\s+box-shadow: var\(--chosen-line\);/,
    );
  });
  it("an opened day's key whose panel is open has the timeline's open mark, no slab of ink", () => {
    const lit =
      /\.k-timeground \.k-btn\[aria-pressed="true"\]:is\(\.k-box\.bands \.k-btn\.act, \*\) \{([^}]*)\}/;
    const [, look = ""] = lit.exec(css) ?? [];
    expect(look).toContain("color-mix(in srgb, var(--fam) 26%, transparent)");
    expect(look).not.toContain("var(--ink)");
    expect(rule(".k-choicelist.inside .k-chip.k-choiceopt.on")).toMatch(
      /background: var\(--chosen\);\s+box-shadow: var\(--chosen-line\);/,
    );
  });
  it("an action beside a name on two lines is as tall as it", () => {
    expect(rule(".k-top > .k-line > .k-trail > .k-btn")).toMatch(/align-self: stretch;/);
  });
});
