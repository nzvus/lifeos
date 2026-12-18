// VIS-90 (his Q-579 (B), 18 Dec): a box, a sheet and a toast come on Move and go on Base; a
// leaving thing stays for the length the page names, and for none where no page names one.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { leaveMs, msOf } from "./leave";

const read = (f: string) =>
  fs.readFileSync(path.resolve(import.meta.dirname, "../styles", f), "utf8");

describe("a thing's way out (VIS-90)", () => {
  it("reads a length in ms or s, and nothing as 0", () => {
    expect(msOf("180ms")).toBe(180);
    expect(msOf(" 0.5s")).toBe(500);
    expect(msOf("0s")).toBe(0);
    expect(msOf("")).toBe(0);
  });

  it("is 0 where there is no page", () => {
    expect(leaveMs()).toBe(0);
  });

  it("the kit names the way out's length once, on the scale by job (Q-579 (B))", () => {
    const css = read("kit.css");
    expect(css).toMatch(
      /--t-move: 240ms;\s*--t-base: 180ms;\s*--t-leave: var\(--t-base\);/,
    );
    // a box, a sheet and a toast: to come on Move, to go on Base
    for (const k of ["k-mv-grow", "k-mv-up", "k-mv-dim", "k-mv-toast"])
      expect(css).toContain(`animation: ${k} var(--t-move) var(--ease) backwards;`);
    for (const k of ["k-mv-shrink", "k-mv-down", "k-mv-dim-out", "k-mv-toast-out"])
      expect(css).toContain(`animation: ${k} var(--t-base) var(--ease) forwards;`);
  });

  it("under reduced motion nothing waits for a way out that does not play", () => {
    expect(read("kit.css")).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*:root \{\s*--t-leave: 0s;/,
    );
  });
});
