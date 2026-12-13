import { describe, expect, it } from "vitest";
import { heldStore, type Held } from "./held";

const whole: Held<string> = { m: "L1", ms: ["a", "b"], add: { a: "apple", b: "bread" } };

describe("the phone's held lists (ADR-0066, DT-62)", () => {
  it("a list that came whole is kept, and its mark alone gives it back", () => {
    const s = heldStore();
    const first = s.take(whole);
    expect(first).toEqual(["apple", "bread"]);
    expect(s.take({ m: "L1" })).toBe(first);
    expect(s.told()).toBe("L1");
  });

  it("a changed list is rebuilt from the held pieces and the new one", () => {
    const s = heldStore();
    s.take(whole);
    expect(s.take({ m: "L2", ms: ["b", "c"], add: { c: "cocoa" } })).toEqual([
      "bread",
      "cocoa",
    ]);
    expect(s.told()).toBe("L1.L2");
  });

  it("a mark or a piece not held answers null, never a wrong list", () => {
    const s = heldStore();
    expect(s.take({ m: "L9" })).toBeNull();
    expect(s.take({ m: "L3", ms: ["a", "z"], add: { a: "apple" } })).toBeNull();
    expect(s.told()).toBe("");
  });

  it("the oldest lists leave with the pieces only they used; the cookie names the newest", () => {
    const s = heldStore(2, 1);
    s.take(whole);
    s.take({ m: "L2", ms: ["b", "c"], add: { c: "cocoa" } });
    s.take({ m: "L3", ms: ["c"], add: {} });
    expect(s.take({ m: "L1" })).toBeNull();
    // «a» left with L1; «b» stays, L2 still uses it
    expect(s.take({ m: "L4", ms: ["a"] })).toBeNull();
    expect(s.take({ m: "L5", ms: ["b"] })).toEqual(["bread"]);
    expect(s.told()).toBe("L5");
  });
});
