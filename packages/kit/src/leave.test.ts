// The moves' trial (change 2026-12-18-moves; VIS-90 holds until he picks): with no trial on, a
// thing leaves at once, as before — the length is read from the page, and no page names one.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { leaveMs, msOf } from "./leave";

const read = (f: string) =>
  fs.readFileSync(path.resolve(import.meta.dirname, "../styles", f), "utf8");

describe("a thing's way out (VIS-90, the trial)", () => {
  it("reads a length in ms or s, and nothing as 0", () => {
    expect(msOf("180ms")).toBe(180);
    expect(msOf(" 0.5s")).toBe(500);
    expect(msOf("0s")).toBe(0);
    expect(msOf("")).toBe(0);
  });

  it("is 0 where there is no page", () => {
    expect(leaveMs()).toBe(0);
  });

  it("only the trial's stylesheet names a length, and only under data-moves", () => {
    expect(read("kit.css")).not.toMatch(/--mv-(in|out)/);
    expect(read("tokens.css")).not.toMatch(/--mv-(in|out)/);
    const trial = read("moves-trial.css");
    // every rule but the switch's own starts at html[data-moves…]
    const heads = [
      ...trial.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(^|\})\s*([^{}@]+)\{/g),
    ]
      .map((m) => m[2]!.trim())
      .filter((s) => !/^(from|to|\d+%)/.test(s));
    expect(heads.length).toBeGreaterThan(8);
    for (const h of heads)
      expect(h === ".k-mv-switch" || h.startsWith("html[data-moves"), h).toBe(true);
  });

  it("under reduced motion the trial has no length: nothing plays, nothing waits", () => {
    expect(read("moves-trial.css")).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*html\[data-moves\] \{\s*--mv-in: 0s;\s*--mv-out: 0s;/,
    );
  });
});
