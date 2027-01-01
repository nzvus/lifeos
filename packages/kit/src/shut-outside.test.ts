import { describe, expect, it, vi } from "vitest";
import { holdActed, holdReset } from "./hold";
import { shutsAt } from "./shut-outside";

// a tiny tree: a row with two keys, the tile after it, and a box around both
type N = { kids: N[]; up?: N; name: string };
const n = (name: string, kids: N[] = []): N => {
  const me: N = { name, kids };
  for (const k of kids) k.up = me;
  return me;
};
const key1 = n("key1"),
  key2 = n("key2"),
  row = n("row", [key1, key2]),
  word = n("word"),
  tile = n("tile", [word]),
  kcal = n("kcal"),
  box = n("box", [kcal, row, tile]);
const el = (x: N): Element =>
  ({
    contains: (t: N) => {
      for (let c: N | undefined = t; c; c = c.up) if (c === x) return true;
      return false;
    },
  }) as unknown as Element;
const at = (t: N) =>
  shutsAt(el(tile), { run: () => {}, keep: () => el(row) }, t as unknown as Element);

describe("a «cos'è» tile goes at a tap outside it (PAT-51; Q-472 (b))", () => {
  it("a tap elsewhere in the box, or outside it, shuts it", () => {
    expect(at(kcal)).toBe(true);
    expect(at(box)).toBe(true);
  });
  it("a tap on the tile itself, or on the row of its keys, is theirs: no shut here", () => {
    expect(at(word)).toBe(false);
    expect(at(key1)).toBe(false);
    expect(at(key2)).toBe(false);
  });
  it("without a row to keep, only the tile is kept", () => {
    expect(shutsAt(el(tile), { run: () => {} }, key1 as unknown as Element)).toBe(true);
  });
  it("a tap with a job of its own is spared: it leaves the tile open (the gym's − and +)", () => {
    const spare = (t: Element) => (t as unknown as N) === key1;
    const shuts = (t: N) =>
      shutsAt(el(tile), { run: () => {}, spare }, t as unknown as Element);
    expect([shuts(key1), shuts(kcal)]).toEqual([false, true]);
  });
  it("a hold's lift is no tap: the page scrolled under it, what the hold opened stays (W-216)", () => {
    vi.stubGlobal("document", { addEventListener: () => {} });
    vi.stubGlobal("navigator", {});
    holdActed();
    expect(at(kcal)).toBe(false);
    holdReset();
    expect(at(kcal)).toBe(true);
    vi.unstubAllGlobals();
  });
});
