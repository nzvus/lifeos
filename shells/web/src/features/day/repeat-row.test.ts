// PL-44, PRD-22: which entries can be repeated, and where one planned for a part of the day stands.
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item as madeItem, line } from "@lifeos/core/day/test-day";
import { DEFAULT_ROLE_BOUNDS } from "@lifeos/core/kinds";
import { atItsPart, inTheirPart, repeatRow } from "./repeat-row";

const item = (over: Partial<DayItem>, kind = "meal") =>
  madeItem(kind, {
    status: "planned",
    source: "typed",
    lines: [line("Avena", "60")],
    ...over,
  });
const DAY = { boundaryMin: 240, roleBounds: DEFAULT_ROLE_BOUNDS };
const minute = (i: DayItem) => i.minute!;
const inPart = (id: string, dayPart: string) => item({ id, values: { dayPart } });
const places = (r: ReturnType<typeof inTheirPart>) =>
  r.timed.map((i) => [i.id, r.minuteOf(i)]);

describe("repeatRow", () => {
  it("foods and a routine's session can be repeated; an empty meal, a free session cannot", () => {
    expect(repeatRow(item({ id: "a" }))).toEqual({ repeat: true });
    expect(repeatRow(item({ id: "a", blockId: "b" }, "intake"))).toEqual({
      repeat: true,
    });
    const push = { id: "r", name: "Push", drawing: {} };
    expect(repeatRow(item({ id: "a", item: push, lines: [] }, "session"))).toEqual({
      repeat: true,
    });
    expect(repeatRow(item({ id: "a", lines: [] }, "session"))).toEqual({});
    expect(repeatRow(item({ id: "a", lines: [] }))).toEqual({});
  });
  it("a kind alone too, not a count nor a percorso; a reminder with nothing said asks (W-283)", () => {
    const of = (kind: string, over: Partial<DayItem> = {}) =>
      repeatRow(item({ id: "a", lines: [], ...over }, kind));
    for (const kind of ["water", "sleep", "nap"])
      expect(of(kind)).toEqual({ repeat: true });
    for (const kind of ["weigh_in", "measurements", "checkin", "journal"])
      expect(of(kind)).toEqual({ repeat: true, asks: true });
    const kg = { values: { weightKg: "83.4" } };
    expect(of("weigh_in", kg)).toEqual({ repeat: true });
    expect(of("journal", { note: "chiavi" })).toEqual({ repeat: true });
    expect(of("weigh_in", { status: "done" })).toEqual({ repeat: true });
    for (const kind of ["steps", "trip", "vitals", "activity"])
      expect(of(kind)).toEqual({});
  });
  it("an esercizio alone, a percorso, one run too; two esercizi and no scheda not (W-283)", () => {
    const squat = { id: "q", name: "Squat", drawing: {} };
    const child = (id: string) =>
      item({ id, item: { ...squat, id }, lines: [] }, "session_exercise");
    const session = (over: Partial<DayItem>) =>
      repeatRow(item({ id: "a", lines: [], ...over }, "session"));
    expect(session({ children: [child("q")] })).toEqual({ repeat: true });
    expect(session({ children: [child("q"), child("p")] })).toEqual({});
    const run = { children: [child("q")], values: { routeId: "r" } };
    expect(session(run)).toEqual({ repeat: true });
    const lake = { id: "r", name: "Al lago", drawing: {} };
    expect(repeatRow(item({ id: "a", item: lake, lines: [] }, "trip"))).toEqual({
      repeat: true,
    });
  });
  it("one its repeat wrote comes back tomorrow while planned, not once done", () => {
    const row = { id: "a", blockId: "b", source: "template" as const };
    expect(repeatRow(item(row))).toMatchObject({ comesBack: true });
    expect(repeatRow(item({ ...row, status: "done" }))).toEqual({ repeat: true });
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
