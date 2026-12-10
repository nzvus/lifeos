import { describe, expect, it } from "vitest";
import type { DoneSet } from "./gym-types";
import { carriedRir, flownSet } from "./use-rir";

const set = (position: number, rir: number | null, warmup = false): DoneSet => ({
  position,
  reps: 10,
  loadKg: "30",
  rir,
  durationS: null,
  warmup,
  loadEntry: "total",
  restBeforeS: null,
  endedAt: null,
});

describe("the RIR a new working serie starts on (Q-423 (a), TR-32)", () => {
  it("is the one of the working serie before it, by place — never a warm-up's", () => {
    expect(carriedRir("e", [set(0, null, true), set(2, 1), set(1, 2)])).toBe(1);
    expect(carriedRir("e", [set(1, 2), set(2, null, true)])).toBe(2);
  });
  it("is none on an esercizio's first working serie, and when the one before had none", () => {
    expect(carriedRir("e", [])).toBeNull();
    expect(carriedRir("e", [set(0, null, true)])).toBeNull();
    expect(carriedRir("e", [set(0, 2), set(1, null)])).toBeNull();
  });
  it("follows what he stepped on the serie before, before the page reads it back", () => {
    expect(carriedRir("e", [set(0, 2)], { "e:0": 0 })).toBe(0);
    expect(carriedRir("e", [set(0, 2)], { "e:0": null })).toBeNull();
    // another esercizio's serie in the same place is not his
    expect(carriedRir("e", [set(0, 2)], { "other:0": 0 })).toBe(2);
  });
  it("is drawn on the serie tapped done; a warm-up has none", () => {
    const s = { reps: 10, kg: 30, warmup: false };
    expect(flownSet(1, s, null, false, 0, 2).rir).toBe(2);
    expect(flownSet(1, { ...s, warmup: true }, null, false, 0, 2).rir).toBeNull();
    expect(flownSet(1, s, null, false, 0).rir).toBeNull();
  });
});
