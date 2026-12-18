// VIS-90: `prefers-reduced-motion` turns every move off. One rule, for every piece, that no
// later or more specific rule can outrank — the shut box's drawing outranked its own
// «animation: none» (18 Dec: 45 animations still played on 7 pages, 0 after).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(
  path.resolve(import.meta.dirname, "../styles/kit.css"),
  "utf8",
);
const START =
  "@media (prefers-reduced-motion: reduce) {\n  *,\n  *::before,\n  *::after {";
const at = css.lastIndexOf(START);
const calm = css.slice(at);

describe("reduced motion (VIS-90)", () => {
  it("one rule ends every animation at once, on every element", () => {
    expect(at).toBeGreaterThan(-1);
    expect(calm).toMatch(/animation-duration: 0\.01ms !important;/);
    expect(calm).toMatch(/animation-iteration-count: 1 !important;/);
    expect(calm).toMatch(/animation-delay: 0s !important;/);
  });

  it("nothing outside it can outrank it", () => {
    // only an `!important` animation could; the rule is the file's last word
    expect(css.slice(0, at)).not.toMatch(/animation[a-z-]*:[^;{}]*!important/);
    expect(calm.trimEnd().endsWith("}")).toBe(true);
    expect(calm.match(/@media/g)).toHaveLength(1);
  });

  it("keeps only the wait ring turning: a state, not a move", () => {
    const kept = calm.slice(calm.indexOf("}") + 1);
    const selectors = kept.slice(0, kept.indexOf("{"));
    expect(selectors).toContain(".k-bspin");
    expect(selectors).toContain('[aria-busy="true"]');
    expect(selectors.trim().split(",\n")).toHaveLength(2);
  });
});
