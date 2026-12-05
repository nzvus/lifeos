// VIS-06 (his 20 Nov, proposal §128; his 5 Dec, W-135): no scrollbar, on a phone or with a mouse;
// the wheel moves a sideways row (SidewaysWheel) and its edges fade where more is waiting.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(
  path.resolve(import.meta.dirname, "../styles/kit.css"),
  "utf8",
);

describe("scrollbars (VIS-06)", () => {
  it("every scrollbar is hidden", () => {
    expect(css).toMatch(/\*\s*\{\s*scrollbar-width:\s*none;\s*\}/);
    expect(css).not.toMatch(/scrollbar-width:\s*(thin|auto)/);
    expect(css).not.toMatch(/::-webkit-scrollbar\s*\{[^}]*display:\s*block/);
  });

  it("every sideways row fades at its edges instead", () => {
    const rule = css.match(/([^{}]*)\{\s*animation: k-doors-edge/);
    for (const row of [".k-doors", ".k-hrow", ".k-dockrow", ".k-tabs", ".k-findbar"])
      expect(rule?.[1]).toContain(row);
  });
});
