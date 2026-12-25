// BD-40, BD-44, Q-657 (a), Q-660 (a), PAT-108: what the band brings to a day's rows, and the row an
// address opens. The look on but where said. Made-up values.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item } from "@lifeos/core/day/test-day";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { typeOf } from "@lifeos/core/kinds";
import { grownField, hands, planBox, unplanned } from "@/features/box/plan";
import { inDay } from "@/features/band/door";
import { afterNight, deviceTiles, openedOf, rowToOpen } from "./band-row";
import { entryGrown, rowValue } from "./entry-grown";
import { entryForm } from "./entry-form";
import { nightOf, type ScoreContext } from "./score";

const state = vi.hoisted(() => ({ shown: true }));
vi.mock("@/features/band/writes", () => ({
  BAND_WRITES: false,
  get BAND_SHOWN() {
    return state.shown;
  },
}));
vi.mock("@lifeos/core/band/shown", () => ({
  get VITALS_SHOWN() {
    return state.shown;
  },
  unseen: () => false,
}));
beforeEach(() => void (state.shown = true));

const DAY = "2026-06-11" as IsoDate;
const ctx: ScoreContext = {
  date: DAY,
  clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  weighings: null,
  weightGoal: null,
  nights: [],
  sex: null,
  foods: new Map(),
  now: null,
};
const seal = (more: object, whole = true) =>
  JSON.stringify({ print: "x", whole, by: "b", ...more });
const phases = { awakeMin: 10, deepMin: 90, lightMin: 250, remMin: 100 };
const sleep = (id: string, from: string, to: string, band = false) => {
  const [start, end] = [new Date(from), new Date(to)];
  return item("sleep", {
    id,
    start,
    end,
    minute: 420,
    values: band ? { bandRead: seal({ minutes: phases }) } : {},
  });
};
const steps = (id: string, n: number, hours?: number[]) =>
  item("steps", {
    id,
    values: {
      steps: String(n),
      ...(hours ? { bandRead: seal({ from: 0, to: hours.length * 3600, hours }) } : {}),
    },
  });
const vitals = (values: DayItem["values"] = {}) =>
  item("vitals", { values: { ...values, bandRead: seal({ to: 0 }) } });
const night = sleep("band", "2026-06-10T21:00Z", "2026-06-11T05:00Z", true);

describe("the facts an open row draws (BD-40, BD-44)", () => {
  it("each on the band's own row, a typed one beside it has none", () => {
    const band = steps("band", 1200, [300, 900]);
    const typed = steps("typed", 8000);
    const day = [band, typed, night];
    expect(openedOf(band, day, ctx)).toMatchObject({ of: "steps", hours: [300, 900] });
    expect(openedOf(typed, day, ctx)).toBeNull();
    expect(openedOf(night, day, ctx)).toEqual({
      of: "sleep",
      minutes: phases,
      unsaid: 30,
    });
  });

  it("the typed night further apart is read; the phases stay on the band's row, by its own hours", () => {
    const typed = sleep("typed", "2026-06-10T23:00Z", "2026-06-11T05:00Z");
    const day = [night, typed];
    expect(nightOf(day, ctx)).toBe(typed);
    expect(openedOf(typed, day, ctx)).toBeNull();
    expect(openedOf(night, day, ctx)).toMatchObject({ unsaid: 30 });
  });

  it("the row that speaks for a night in pieces has the phases of all of them", () => {
    const next = sleep("next", "2026-06-11T05:30Z", "2026-06-11T06:30Z");
    const day = [night, next];
    expect(nightOf(day, ctx)).toBe(next); // 9 h, the typed hour with no phase
    expect(openedOf(next, day, ctx)).toEqual({
      of: "sleep",
      minutes: phases,
      unsaid: 90,
    });
  });

  it("off, nothing", () => {
    state.shown = false;
    expect(openedOf(night, [night], ctx)).toBeNull();
    expect(deviceTiles(vitals({ hrMean: "70" }))).toEqual([]);
    expect(afterNight([night], [vitals()], night)).toEqual([[night], [vitals()]]);
    expect(rowToOpen("sleep", [night], [night], night)).toBeUndefined();
    expect(grownField("vitals")).toBeNull();
    expect(rowValue(vitals({ hrRest: "55" }))).toBeNull();
  });
});

describe("the body's day (Q-660 (a), PAT-108)", () => {
  const before = (ns: number[]) => ns.map((n, k) => ({ day: addDays(DAY, -(k + 1)), n }));

  it("shut, the pulse at rest; open, its line on the user's own mean", () => {
    const i = vitals({ hrRest: "55" });
    const g = entryGrown(i, before([57, 58, 58]), null, DAY)!;
    expect([rowValue(i), g.value]).toEqual(["55\u00a0bpm", "55\u00a0bpm"]);
    expect(g.at!.value).toBe("\u22122");
    expect(g.at!.levels[0]!.panels[0]).toMatchObject({
      smooth: [58, 58, 57, 55],
      goal: 57,
    });
    // under four days no line, the number still said
    expect(entryGrown(i, before([57]), null, DAY)).toBeNull();
  });

  it("no pulse at rest: «—», no line, never another number in its place", () => {
    const i = vitals({ hrMean: "70" });
    expect(rowValue(i)).toBe("—");
    expect(entryGrown(i, before([57, 58, 58, 58]), null, DAY)).toBeNull();
  });

  it("the other five are tiles through the one door, each only when given", () => {
    const all = { hrRest: "55", hrMean: "70", hrMax: "120", hrMin: "48" };
    const tiles = deviceTiles(vitals({ ...all, stressMean: "30", spo2Mean: "97" }));
    expect(tiles.map((t) => t.key)).toEqual([
      "hrMean",
      "hrMax",
      "hrMin",
      "stressMean",
      "spo2Mean",
    ]);
    expect(deviceTiles(vitals({ hrMean: "70" }))).toHaveLength(1);
    const slot = grownField("vitals")!.slot;
    const facts = tiles.map((t) => ({ ...t, slot }));
    expect(planBox("vitals", { facts }).facts).toHaveLength(5);
    expect(unplanned("vitals")).toEqual([]);
  });

  it("no form offers its numbers, and no other type's row changes", () => {
    const { kind } = vitals();
    expect(kind.fields).toEqual([]);
    expect(JSON.stringify(entryForm(kind))).not.toMatch(/hr|spo2|stressMean|bandRead/);
    const seen = (types: string[]) =>
      types.map((t) => [t, grownField(t), hands(t)] as const);
    const others = [
      "steps",
      "sleep",
      "nap",
      "checkin",
      "measurements",
      "weigh_in",
      "trip",
    ];
    const on = seen(others);
    state.shown = false;
    expect(seen(others)).toEqual(on);
    expect(typeOf("vitals")).toMatchObject({ capture: "specialised" });
  });

  it("right after the night; with none, among the untimed", () => {
    const [body, walked] = [vitals(), steps("s", 1200)];
    const nap = item("nap", { minute: 900 });
    const [timed, untimed] = afterNight([night, nap], [walked, body], night);
    expect(timed).toEqual([night, body, nap]);
    expect(untimed).toEqual([walked]);
    expect(afterNight([nap], [walked, body], null)).toEqual([[nap], [walked, body]]);
  });
});

describe("the row an address opens (BD-44)", () => {
  const opens = (type: unknown, day: DayItem[]) =>
    rowToOpen(type, day, day, nightOf(day, ctx));

  it("the address: the day and the type", () => {
    expect(inDay(DAY, "steps")).toBe("/oggi/2026-06-11?apri=steps");
  });

  it("one row, that one; no such row, or no type, none", () => {
    expect(opens("sleep", [night])).toBe("band");
    expect(opens("steps", [night])).toBeUndefined();
    for (const x of ["nothing", "", undefined, ["sleep"]])
      expect(opens(x, [night])).toBeUndefined();
  });

  it("two rows of Passi: the band's; of two bands, the one that counted more", () => {
    const day = [
      steps("typed", 8000),
      steps("low", 900, [900]),
      steps("high", 1200, [1200]),
    ];
    expect(opens("steps", day)).toBe("high");
    expect(opens("steps", [steps("a", 900), { ...steps("b", 950), minute: 700 }])).toBe(
      "b",
    );
  });

  it("two nights: the one that is read", () => {
    const typed = sleep("typed", "2026-06-10T23:00Z", "2026-06-11T05:00Z");
    expect(opens("sleep", [night, typed])).toBe("typed");
    const near = sleep("near", "2026-06-10T21:10Z", "2026-06-11T05:10Z");
    expect(opens("sleep", [near, night])).toBe("band");
  });
});
