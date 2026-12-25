import { describe, expect, it } from "vitest";
import { holdWords } from "./about-words";

describe("the page's words come late (Q-304 (a), W-237)", () => {
  it("those who listen hear once; what the server drew with stays as it was", () => {
    const none = { words: {}, terms: {} };
    const held = holdWords(none);
    let heard = 0;
    const stop = held.listen(() => (heard += 1));
    const late = { words: { "group:veg": { what: "a", touches: "b" } }, terms: {} };
    held.set(late);
    held.set({ ...late });
    expect(heard).toBe(1);
    expect(held.now()).toBe(late);
    expect(held.first()).toBe(none);
    stop();
    held.set(none);
    expect(heard).toBe(1);
  });
});
