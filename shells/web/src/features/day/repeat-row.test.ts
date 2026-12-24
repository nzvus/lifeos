// PL-44, PRD-22: which entries can be repeated, and where one planned for a part of the day stands.
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { DEFAULT_ROLE_BOUNDS, kindRegistry } from "@lifeos/core/kinds";
import { atItsPart, inTheirPart, repeatRow } from "./repeat-row";

const kinds = kindRegistry();
const item = (over: Partial<DayItem> & { id: string }, kind = "meal") =>
  ({
    kind: kinds.get(kind),
    status: "planned",
    minute: null,
    item: null,
    blockId: null,
    source: "typed",
    values: {},
    lines: [{}],
    ...over,
  }) as unknown as DayItem;
const DAY = { boundaryMin: 240, roleBounds: DEFAULT_ROLE_BOUNDS };
const minute = (i: DayItem) => i.minute!;
const inPart = (id: string, dayPart: string) => item({ id, values: { dayPart } });
const places = (r: ReturnType<typeof inTheirPart>) =>
  r.timed.map((i) => [i.id, r.minuteOf(i)]);

describe("repeatRow", () => {
  it("foods and a routine's session can be repeated; a weighing, an empty meal, a free session cannot", () => {
    expect(repeatRow(item({ id: "a" }))).toEqual({ repeat: "new" });
    expect(repeatRow(item({ id: "a", blockId: "b" }, "intake"))).toEqual({
      repeat: "kept",
    });
    const push = { id: "r", name: "Push", drawing: {} };
    expect(repeatRow(item({ id: "a", item: push, lines: [] }, "session"))).toEqual({
      repeat: "new",
    });
    expect(repeatRow(item({ id: "a", lines: [] }, "session"))).toEqual({});
    expect(repeatRow(item({ id: "a", lines: [] }))).toEqual({});
    expect(repeatRow(item({ id: "a", lines: [] }, "measurement"))).toEqual({});
  });
  it("one its repeat wrote comes back tomorrow while planned, not once done", () => {
    const row = { id: "a", blockId: "b", source: "template" as const };
    expect(repeatRow(item(row))).toMatchObject({ comesBack: true });
    expect(repeatRow(item({ ...row, status: "done" }))).toEqual({ repeat: "kept" });
  });
});

describe("a part of the day", () => {
  it("while it runs, after now and after what it holds; one with no hour and no part stays out", () => {
    const timed = [
      item({ id: "early", minute: 420 }),
      item({ id: "lunch", minute: 780 }),
    ];
    const got = inTheirPart(
      timed,
      [inPart("oats", "morning"), item({ id: "none" })],
      { ...DAY, now: 480 },
      minute,
    );
    expect(places(got)).toEqual([
      ["early", 420],
      ["oats", 481],
      ["lunch", 780],
    ]);
    expect(got.untimed.map((i) => i.id)).toEqual(["none"]);
  });
  it("gone by or to come: beside its part's last, so no empty hours are drawn; alone, at its start", () => {
    const timed = [item({ id: "early", minute: 420 })];
    const pick = [inPart("oats", "morning"), inPart("soup", "evening")];
    for (const now of [null, 1200])
      expect(places(inTheirPart(timed, pick, { ...DAY, now }, minute))).toEqual([
        ["early", 420],
        ["oats", 420],
        ["soup", now === null ? 1110 : 1201],
      ]);
  });
  it("done, it stands where its own minute says", () => {
    const done = item({ id: "a", status: "done", values: { dayPart: "morning" } });
    expect(inTheirPart([], [done], { ...DAY, now: null }, minute).untimed).toHaveLength(
      1,
    );
  });
  it("a coming day's row goes to its part's start; one with an hour is untouched", () => {
    const at = atItsPart(DAY);
    expect(at({ minute: 1439, part: "afternoon" })).toMatchObject({ minute: 660 });
    expect(at({ minute: 500 })).toEqual({ minute: 500 });
  });
});
