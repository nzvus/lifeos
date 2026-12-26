/**
 * A big piece sent as its difference (W-250, ADR-0066): what the phone makes of it is the piece
 * itself, its fields in their order, whatever changed. Random pieces, the server's half
 * (`core/held.ts`) against the phone's (`kit/held.ts`), each value through the wire's own rule:
 * a field with no value does not travel.
 */
import { describe, expect, it } from "vitest";
import { heldMemory, holdList } from "@lifeos/core/held";
import { seeded } from "@lifeos/core/verbs/property";
import { heldStore, type Held } from "@lifeos/kit";

const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
type R = ReturnType<typeof seeded>;
const KEYS = ["a", "b", "c", "d", "e", "7", "3"];

function value(r: R, deep: number): unknown {
  const n = r.int(0, deep > 0 ? 7 : 4);
  if (n === 0) return null;
  if (n === 1) return r.next() < 0.5;
  if (n < 4) return r.int(-9, 9) / 4;
  if (n === 4) return "testo ".repeat(r.int(0, 20));
  if (n === 5) return Array.from({ length: r.int(0, 6) }, () => value(r, deep - 1));
  const keys = KEYS.filter(() => r.next() < 0.7).sort(() => r.next() - 0.5);
  return Object.fromEntries(
    keys.map((k) => [k, r.next() < 0.1 ? undefined : value(r, deep - 1)]),
  );
}

/** The value with some of it changed: a number, a field gone, added or moved, a list longer. */
function touched(r: R, v: unknown): unknown {
  if (r.next() < 0.08) return value(r, 1);
  if (Array.isArray(v)) {
    const list = v.map((x) => (r.next() < 0.3 ? touched(r, x) : x));
    if (r.next() < 0.2) list.push(value(r, 1));
    if (r.next() < 0.2) list.shift();
    return list;
  }
  if (v === null || typeof v !== "object")
    return typeof v === "number" && r.next() < 0.5 ? v + 1 : v;
  let of = Object.entries(v).map(([k, x]) => [k, r.next() < 0.3 ? touched(r, x) : x]);
  if (r.next() < 0.1) of = of.filter(() => r.next() < 0.8);
  if (r.next() < 0.1) of.push(["new", value(r, 1)]);
  if (r.next() < 0.05) of.reverse();
  return Object.fromEntries(of) as unknown;
}

const phoneHas = (m: string) => ({ flight: true, has: new Set([m]) });
const LOAD = { flight: false, has: new Set<string>() };

describe("a big piece as its difference from the one held", () => {
  it("3000 random pieces changed at random come back the same, order too", () => {
    const r = seeded(250);
    let sent = 0;
    for (let i = 0; i < 3000; i++) {
      const memory = heldMemory();
      const phone = heldStore();
      const old = [1, 2, 3].map((id) => ({
        id,
        body: Array.from({ length: 9 }, () => value(r, 3)),
      }));
      const first = holdList(old, LOAD, memory);
      phone.take(wire(first) as Held<unknown>);
      const before = JSON.stringify(phone.take({ m: first.m }));
      const next = old.map((p) => touched(r, p));
      const got = holdList(next, phoneHas(first.m), memory);
      sent += Object.keys(got.by ?? {}).length;
      expect(JSON.stringify(phone.take(wire(got) as Held<unknown>))).toBe(
        JSON.stringify(next),
      );
      // the list held before is as it was
      expect(JSON.stringify(phone.take({ m: first.m }))).toBe(before);
    }
    expect(sent).toBeGreaterThan(500);
  });

  const row = (id: string, score: number) => ({
    id,
    score,
    words: "perché ".repeat(300),
  });

  it("one number changed in a big row costs the number, from its own row", () => {
    const memory = heldMemory();
    const first = holdList([row("a", 1), row("b", 2)], LOAD, memory);
    const got = holdList([row("a", 1), row("b", 3)], phoneHas(first.m), memory);
    expect(got.add).toEqual({});
    expect(got.by).toEqual({
      [got.ms![1]!]: { of: first.ms![1], to: { set: { score: 3 } } },
    });
  });

  it("another's piece is no base: a long list never compares each with all", () => {
    const memory = heldMemory();
    const first = holdList([row("a", 1)], LOAD, memory);
    expect(holdList([row("b", 1)], phoneHas(first.m), memory).by).toBeUndefined();
  });

  it("a page load, a small piece and a piece the server forgot go whole", () => {
    const memory = heldMemory();
    const first = holdList([row("a", 1)], LOAD, memory);
    expect(holdList([row("a", 2)], LOAD, memory).by).toBeUndefined();
    const small = holdList([{ v: 1 }], LOAD, memory);
    expect(holdList([{ v: 2 }], phoneHas(small.m), memory).by).toBeUndefined();
    const tight = heldMemory(400, 10);
    holdList([row("a", 1)], LOAD, tight);
    const got = holdList([row("a", 3)], phoneHas(first.m), tight);
    expect(got.by).toBeUndefined();
    expect(Object.values(got.add!)).toEqual([row("a", 3)]);
  });

  it("random lists with pieces put in, taken out and moved come back in their order", () => {
    const r = seeded(251);
    let short = 0;
    for (let i = 0; i < 1000; i++) {
      const memory = heldMemory();
      const phone = heldStore();
      const old = Array.from({ length: r.int(0, 30) }, () => r.int(0, 40));
      const first = holdList(old, LOAD, memory);
      phone.take(wire(first) as Held<number>);
      const next = [...old];
      for (let n = r.int(0, 3); n > 0; n--)
        next.splice(r.int(0, next.length), r.int(0, 2), ...(n > 1 ? [r.int(0, 60)] : []));
      const got = holdList(next, phoneHas(first.m), memory);
      if (got.as) short++;
      expect(phone.take(wire(got) as Held<number>)).toEqual(next);
    }
    expect(short).toBeGreaterThan(300);
  });

  it("a piece changed in the server's hands after it was sent is no base", () => {
    const memory = heldMemory();
    const mine = row("a", 1);
    const first = holdList([mine], LOAD, memory);
    mine.score = 9;
    expect(holdList([row("a", 2)], phoneHas(first.m), memory).by).toBeUndefined();
  });
});
