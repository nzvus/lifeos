// The trial's count and its verdict (W-233): 3 openings over 2 days, no question asked.
import { describe, expect, it } from "vitest";
import {
  APART_MS,
  isFresh,
  verdictOf,
  withOpening,
  type Opening,
  type Outcome,
} from "./openings";

const DAY1 = new Date(2026, 11, 23, 12, 0).getTime();
const H = APART_MS;
const o = (hours: number, outcome: Outcome, more: Partial<Opening> = {}): Opening => ({
  at: DAY1 + hours * H,
  load: hours,
  outcome,
  ms: 100,
  mark: "m" + hours,
  fresh: true,
  app: true,
  ...more,
});
const run = (...all: Opening[]) =>
  all.reduce<readonly Opening[]>((l, x) => withOpening(l, x), []);

describe("the openings that count (W-233)", () => {
  it("three over two days, none asked: yes", () => {
    expect(verdictOf([])).toEqual({ is: "wait", left: 3, otherDay: true });
    expect(verdictOf(run(o(0, "chosen")))).toEqual({
      is: "wait",
      left: 2,
      otherDay: true,
    });
    const day1 = run(o(0, "chosen"), o(3, "silent"), o(6, "silent"));
    expect(verdictOf(day1)).toEqual({ is: "wait", left: 1, otherDay: true });
    expect(verdictOf(withOpening(day1, o(20, "silent")))).toEqual({
      is: "yes",
      slow: false,
      stale: false,
    });
  });
  it("a reload seconds later finishes nothing, whatever the times", () => {
    const l = run(o(0, "chosen"), o(3, "silent"));
    expect(withOpening(l, o(3.001, "silent"))).toBe(l);
    expect(withOpening(l, o(3.9, "silent"))).toBe(l);
    expect(withOpening(l, o(4, "silent"))).toHaveLength(3);
  });
  it("a page only back in view does not count, a question there does", () => {
    const l = run(o(0, "chosen"));
    expect(withOpening(l, o(9, "silent", { load: 0 }), true)).toBe(l);
    const asked = withOpening(l, o(9, "asked", { load: 0 }), true);
    expect(asked.map((x) => x.outcome)).toEqual(["chosen", "asked"]);
  });
  it("a question is listed even soon after, once; the yes after it does not hide it", () => {
    const l = run(o(0, "chosen"), o(0.01, "asked", { ms: null, mark: null }));
    const read = withOpening(l, o(0.01, "silent"));
    expect(read.map((x) => [x.outcome, x.ms])).toEqual([
      ["chosen", 100],
      ["asked", 100],
    ]);
    expect(withOpening(read, o(0.02, "asked"))).toBe(read);
    const after = run(...read, o(5, "silent"), o(24, "silent"));
    expect(verdictOf(after)).toEqual({ is: "no", asked: 1, failed: 0, of: 4 });
  });
  it("a file that did not open says no, also after it is chosen again", () => {
    const l = run(o(0, "chosen"), o(5, "failed"), o(5, "chosen"));
    expect(l.map((x) => x.outcome)).toEqual(["chosen", "failed", "chosen"]);
    expect(verdictOf(l).is).toBe("no");
  });
  it("a file cut halfway does not count, read whole it does; it is no «no»", () => {
    const cut = run(o(0, "chosen"), o(24, "cut"));
    expect(verdictOf(cut)).toEqual({ is: "wait", left: 2, otherDay: true });
    const whole = withOpening(cut, o(24, "silent"));
    expect(verdictOf(whole)).toEqual({ is: "wait", left: 1, otherDay: false });
  });
  it("yes, said with what is missing: slow, or never a new content", () => {
    const l = run(
      o(0, "chosen", { fresh: null }),
      o(5, "silent", { fresh: false, ms: 1000 }),
      o(24, "silent", { fresh: false }),
    );
    expect(verdictOf(l)).toEqual({ is: "yes", slow: true, stale: true });
  });
  it("new content: against the last opening that read the file, not its own", () => {
    const l = run(o(0, "chosen"), o(5, "cut", { mark: null }));
    expect(isFresh([], 0, "m0")).toBeNull();
    expect(isFresh(l, 9, "m0")).toBe(false);
    expect(isFresh(l, 9, "m1")).toBe(true);
    expect(isFresh(l, 0, "m1")).toBeNull();
    expect(isFresh(l, null, "m1")).toBe(true);
  });
});
