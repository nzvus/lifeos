import { describe, expect, it } from "vitest";
import { heldMarks, heldMemory, holdList, markOf } from "./held";

const things = [
  { key: "a", uses: 1 },
  { key: "b", uses: 2 },
  { key: "c", uses: Number.NaN },
];
const none = new Set<string>();

describe("held lists (ADR-0066, DT-62): the phone gets only what it lacks", () => {
  it("a page load is answered whole, whatever the cookie says", () => {
    const memory = heldMemory();
    const first = holdList(things, { flight: false, has: none }, memory);
    const again = holdList(things, { flight: false, has: new Set([first.m]) }, memory);
    expect(again.ms).toHaveLength(3);
    expect(again.ms!.map((k) => again.add![k])).toEqual(things);
  });

  it("a tap whose list the phone holds gets the mark alone", () => {
    const memory = heldMemory();
    const first = holdList(things, { flight: false, has: none }, memory);
    expect(holdList(things, { flight: true, has: new Set([first.m]) }, memory)).toEqual({
      m: first.m,
    });
  });

  it("a list changed in one piece sends that piece, the order kept", () => {
    const memory = heldMemory();
    const first = holdList(things, { flight: false, has: none }, memory);
    const next = [things[1]!, { key: "a", uses: 5 }, things[2]!];
    const got = holdList(next, { flight: true, has: new Set([first.m]) }, memory);
    expect(Object.values(got.add!)).toEqual([{ key: "a", uses: 5 }]);
    // the phone rebuilds it from what it holds and what came
    const pieces = new Map(first.ms!.map((k) => [k, first.add![k]]));
    for (const [k, v] of Object.entries(got.add!)) pieces.set(k, v);
    expect(got.ms!.map((k) => pieces.get(k))).toEqual(next);
  });

  it("a mark this server never sent is answered whole", () => {
    const got = holdList(
      things,
      { flight: true, has: new Set(["0123456789ab"]) },
      heldMemory(),
    );
    expect(Object.keys(got.add!)).toHaveLength(3);
  });

  it("a value that is not a number has its own mark, and the memory forgets the oldest", () => {
    expect(markOf({ v: Number.NaN })).not.toBe(markOf({ v: null }));
    expect(markOf(undefined)).toMatch(/^[0-9a-f]{12}$/);
    const memory = heldMemory(2);
    memory.set("a", ["1"]);
    memory.set("b", ["2"]);
    memory.set("c", ["3"]);
    expect(memory.get("a")).toBeUndefined();
    expect(memory.get("c")).toEqual(["3"]);
  });

  it("a cookie's text keeps marks only", () => {
    expect([...heldMarks("0123456789ab.x.<script>.ffffffffffff")]).toEqual([
      "0123456789ab",
      "ffffffffffff",
    ]);
    expect(heldMarks(undefined).size).toBe(0);
  });
});
