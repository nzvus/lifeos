import { describe, expect, it } from "vitest";
import type { DayContext, DayEntry } from "./apply";
import { apply, defaultTime } from "./apply";
import type { Block } from "./model";
import { clockMin } from "./time";

const h = (hh: number, mm = 0) => hh * 60 + mm;

const breakfast: Block = {
  id: "b",
  kind: "meal",
  when: { type: "afterWake", offsetMin: 30 },
};
const lunch: Block = { id: "l", kind: "meal", when: { type: "at", min: h(13) } };
const work: Block = {
  id: "w",
  kind: "activity",
  when: { type: "at", min: h(9) },
  durationMin: 480,
};
const session: Block = {
  id: "s",
  kind: "session",
  when: { type: "unset" },
  durationMin: 75,
};
const pre: Block = {
  id: "pre",
  kind: "meal",
  when: { type: "after", anchor: "s", offsetMin: -90 },
};
const post: Block = {
  id: "post",
  kind: "meal",
  when: { type: "after", anchor: "s", offsetMin: 40 },
};

const blocks: Block[] = [
  breakfast,
  { ...lunch, when: { type: "at", min: h(12, 30) } },
  work,
  session,
  pre,
  post,
];

let n = 0;
const id = () => `e${++n}`;
const tue = "2026-10-20";
const ctx = (over: Partial<DayContext> = {}): DayContext => ({
  date: tue,
  entries: [],
  wake: h(7),
  history: [],
  ...over,
});
const at = (es: DayEntry[]) => Object.fromEntries(es.map((e) => [e.fromBlock, e.at]));

describe("apply: planned entries linked to their blocks", () => {
  it("places absolute, after-wake and relative blocks; an unplaceable session has no time", () => {
    const es = apply(blocks, ctx(), id);
    expect(es.every((e) => e.status === "planned" && e.day === tue)).toBe(true);
    expect(at(es)).toEqual({
      b: h(7, 30),
      l: h(12, 30),
      w: h(9),
      s: undefined,
      pre: undefined,
      post: undefined,
    });
  });
  it("the session takes its last Tuesday time, and the meals follow it (not v1's 17:30)", () => {
    const history: DayEntry[] = [
      {
        id: "x1",
        kind: "session",
        day: "2026-10-06",
        at: h(18),
        status: "done",
        fromBlock: "s",
      },
      {
        id: "x2",
        kind: "session",
        day: "2026-10-13",
        at: h(19),
        status: "done",
        fromBlock: "s",
      },
      {
        id: "x3",
        kind: "session",
        day: "2026-10-15",
        at: h(7),
        status: "done",
        fromBlock: "s",
      },
    ];
    const t = at(apply(blocks, ctx({ history }), id));
    expect([t.s, t.pre, t.post]).toEqual([h(19), h(17, 30), h(19, 40)]);
  });
  it("relative blocks read the real start first, then the planned one", () => {
    const planned: DayEntry = {
      id: "p",
      kind: "session",
      day: tue,
      at: h(18),
      status: "planned",
      fromBlock: "s",
    };
    const done: DayEntry = { ...planned, id: "d", at: h(18, 25), status: "done" };
    expect(at(apply(blocks, ctx({ entries: [planned] }), id)).post).toBe(h(18, 40));
    expect(at(apply(blocks, ctx({ entries: [planned, done] }), id)).post).toBe(h(19, 5));
  });
  it("a block already on the day is not planned again", () => {
    const eaten: DayEntry = {
      id: "e",
      kind: "meal",
      day: tue,
      at: h(8),
      status: "done",
      fromBlock: "b",
    };
    expect(
      apply(blocks, ctx({ entries: [eaten] }), id).map((e) => e.fromBlock),
    ).not.toContain("b");
  });
  it("a late block crosses midnight without wrapping: 00:30 is 1470", () => {
    const late: Block = {
      id: "snack",
      kind: "meal",
      when: { type: "beforeBed", offsetMin: 30 },
    };
    const [e] = apply([late], ctx({ bed: h(25) }), id);
    expect([e!.at, clockMin(e!.at!)]).toEqual([1470, 30]);
  });
  it("anchors in a loop fall back to the default time", () => {
    const a: Block = {
      id: "a",
      kind: "x",
      when: { type: "after", anchor: "c", offsetMin: 10 },
    };
    const c: Block = {
      id: "c",
      kind: "x",
      when: { type: "after", anchor: "a", offsetMin: 10 },
    };
    const es = apply([a, c], ctx({ kindDefault: new Map([["x", h(10)]]) }), id);
    expect(es.every((e) => e.at !== undefined)).toBe(true);
  });
});

describe("defaultTime", () => {
  it("block first, then kind, on the same weekday, then the kind's default", () => {
    const history: DayEntry[] = [
      { id: "k", kind: "session", day: "2026-10-13", at: h(20), status: "done" },
      { id: "z", kind: "session", day: "2026-10-13", at: h(17), status: "skipped" },
    ];
    expect(defaultTime(session, ctx({ history }))).toBe(h(20));
    expect(
      defaultTime(session, ctx({ kindDefault: new Map([["session", h(18)]]) })),
    ).toBe(h(18));
    expect(defaultTime(session, ctx())).toBeUndefined();
  });
});
