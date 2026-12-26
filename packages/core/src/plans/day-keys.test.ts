// What a day of a thing says and can have done (W-219, days.tsv). Every state of a scheda is tried
// on its box (`features/library/thing-days.test.ts`); here what no state of the table says.
import { describe, expect, it } from "vitest";
import type { IsoDate } from "../engines/time";
import { emptyDay, readDayKeys, repeatsFor, usualMinute } from "./day-keys";
import type { ThingRepeat, ThingUse } from "./thing-days";

const TODAY = "2026-12-16";
const DAY = "2026-12-18" as IsoDate;
const use = (over: Partial<ThingUse> = {}): ThingUse => ({
  ...{ id: "u", status: "done", running: false, inside: null, blockId: null },
  ...{ minute: 600, part: null, ...over },
});
const keys = (uses: ThingUse[], catalog = "routine", day: string = DAY) =>
  readDayKeys({ uses, fills: [], off: [] }, { day, today: TODAY, catalog, repeats: [] });

describe("readDayKeys", () => {
  it("a thing whose keys are not said is only looked at; what is there can still be taken out", () => {
    expect(keys([], "person")).toEqual({ parts: [], keys: ["toDay"] });
    expect(keys([use()], "person", "2026-12-01").parts[0]!.keys).toEqual(["out"]);
  });

  it("inside another thing it has no key of its own", () => {
    const inside = { id: "p", name: "Total body" };
    expect(keys([use({ inside })], "routine", TODAY).parts[0]!.keys).toEqual([]);
  });

  it("a ciclo's step with no blocco: begun today, else only read; the day has it already", () => {
    const fills = [{ blockId: null, inside: null, minute: null, part: null }];
    const of = (day: string) =>
      readDayKeys(
        { uses: [], fills, off: [] },
        { day, today: TODAY, catalog: "routine", repeats: [] },
      );
    expect(of(TODAY)).toMatchObject({ parts: [{ keys: ["start"] }], keys: [] });
    expect(of(DAY)).toMatchObject({ parts: [{ keys: [] }], keys: ["toDay"] });
  });

  it("by their hour, those with none last", () => {
    const uses = [
      use({ id: "c", minute: null }),
      use({ id: "b" }),
      use({ id: "a", minute: 5 }),
    ];
    expect(keys(uses).parts.map((x) => x.key)).toEqual(["a", "b", "c"]);
  });
});

it("a «Ripeti» is about the use's own repeat, else every one of the thing's, never what holds it", () => {
  const r = (blockId: string, inside: ThingRepeat["inside"] = null): ThingRepeat => ({
    ...{ blockId, days: [1], at: null, from: null, inside },
  });
  const all = [r("a"), r("b"), r("c", { id: null, name: "Push" })];
  const ids = (blockId: string | null) =>
    repeatsFor({ blockId }, all).map((x) => x.blockId);
  expect([ids("b"), ids(null), ids("gone"), ids("c")]).toEqual([
    ["b"],
    ...[
      ["a", "b"],
      ["a", "b"],
      ["a", "b"],
    ],
  ]);
});

it("the usual hour is the middle of the last uses done, to the quarter; none is made up", () => {
  const on = (
    day: string,
    minute: number | null,
    status: "done" | "planned" = "done",
  ) => ({
    ...emptyDay(day as IsoDate),
    uses: [use({ minute, status })],
  });
  expect(usualMinute([])).toBeNull();
  expect(
    usualMinute([on("2026-12-01", null), on("2026-12-20", 60, "planned")]),
  ).toBeNull();
  const days = [on("2026-12-01", 1082), on("2026-12-03", 1090), on("2026-12-05", 420)];
  expect(usualMinute(days)).toBe(1080);
});
