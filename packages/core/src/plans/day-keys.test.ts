// What a day of a thing says and can have done (W-219, days.tsv). Every state of a scheda is tried
// on its box (`features/library/thing-days.test.ts`); here what no state of the table says.
import { describe, expect, it } from "vitest";
import type { IsoDate } from "../engines/time";
import {
  emptyDay,
  inPlace,
  linesOf,
  putAt,
  readDayKeys,
  repeatsFor,
  usualMinute,
} from "./day-keys";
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
    expect(keys([], "person")).toEqual({
      parts: [],
      keys: ["toDay"],
      put: null,
      puts: "planned",
    });
    expect(keys([use()], "person", "2026-12-01").parts[0]!.keys).toEqual(["out"]);
  });

  it("inside another thing it has no key of its own", () => {
    const inside = { id: "p", name: "Total body" };
    expect(keys([use({ inside })], "routine", TODAY).parts[0]!.keys).toEqual([]);
  });

  const PAST = "2026-12-01";
  it("a food, a pasto or a percorso: put done on a day gone, ticked today and there, never in the gym", () => {
    const planned = [use({ status: "planned" })];
    for (const c of ["food", "recipe", "route"]) {
      expect(keys([], c, PAST)).toMatchObject({ keys: ["put", "toDay"], puts: "done" });
      expect(keys(planned, c, PAST).parts[0]!.keys).toEqual(["done", "out"]);
      expect(keys(planned, c, TODAY).parts[0]!.keys).toEqual([
        ...["hour", "repeat", "done", "out"],
      ]);
      expect(keys(planned, c).parts[0]!.keys).toEqual(["hour", "repeat", "out"]);
    }
  });

  it("begun in the gym: a scheda is said done on a day gone, an esercizio is its serie and is not", () => {
    const planned = [use({ status: "planned" })];
    expect(keys([], "routine", PAST)).toMatchObject({
      ...{ keys: ["put", "toDay"], put: null, puts: "done" },
    });
    expect(keys(planned, "routine", PAST).parts[0]!.keys).toEqual(["done", "out"]);
    expect(keys([], "exercise", PAST).keys).toEqual(["toDay"]);
    expect(keys(planned, "exercise", PAST).parts[0]!.keys).toEqual(["out"]);
    for (const c of ["routine", "exercise"]) {
      expect(keys([], c, TODAY).keys).toEqual(["repeat"]);
      expect(keys(planned, c, TODAY).parts[0]!.keys).toEqual([
        ...["hour", "repeat", "start", "out"],
      ]);
      expect(keys(planned, c).parts[0]!.keys).toEqual(["hour", "repeat", "out"]);
    }
  });

  it("inside a pasto that repeats, a cibo can still be put and repeated by itself", () => {
    const inside = { id: "p", name: "Colazione" };
    const repeats = [{ blockId: "b", days: [5], at: null, from: null, inside }];
    const read = (off: string[], uses: ThingUse[]) =>
      readDayKeys(
        { uses, fills: [], off },
        { day: DAY, today: TODAY, catalog: "food", repeats },
      ).keys;
    const its = use({ inside, status: "planned", blockId: "b" });
    expect(read([], [its])).toEqual(["put", "repeat", "toDay"]);
    expect(read(["b"], [])).toEqual(["put", "repeat", "toDay"]);
    expect(read(["own"], [])).toEqual(["put", "toDay"]);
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

  it("the keys of a line have one order, whatever the day gives", () => {
    const all = [
      "toDay",
      "put",
      "out",
      "goOn",
      "done",
      "start",
      "repeat",
      "hour",
    ] as const;
    expect(inPlace(all)).toEqual([...all].reverse());
    // on a day with nothing the first put stands where the hour will
    expect(inPlace(["toDay", "repeat", "put"], true)).toEqual(["put", "repeat", "toDay"]);
    expect(inPlace(["out", "hour"])).toEqual(["hour", "out"]);
    // what a use is given stands in that order already
    for (const day of ["2026-12-01", TODAY, DAY])
      for (const status of ["planned", "done"] as const)
        for (const { keys: k } of keys([use({ status })], "routine", day).parts)
          expect(k).toEqual(inPlace(k));
  });

  it("the day's own keys share the line of its one use; with two they have the last one", () => {
    const own = (uses: ThingUse[]) =>
      linesOf(keys(uses)).map((l) => [l.x?.key ?? null, ...l.own]);
    const planned = { status: "planned" } as const;
    expect(own([])).toEqual([[null, "put", "repeat", "toDay"]]);
    expect(own([use(planned)])).toEqual([["u", "hour", "repeat", "out", "put", "toDay"]]);
    expect(own([use(planned), use({ ...planned, id: "v", minute: 1000 })])).toEqual([
      ["u", "hour", "repeat", "out"],
      ["v", "hour", "repeat", "out"],
      [null, "put", "toDay"],
    ]);
    // today the day has no key of its own: no line for nothing
    const today = keys([use(), use({ id: "v" })], "routine", TODAY);
    expect(linesOf(today)).toHaveLength(2);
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
  // its day ends at 04:00: 03:55 rounded is never the next one's, nor 04:05 the one before's
  expect(usualMinute([on("2026-12-01", 1675)], 240)).toBe(1665);
  expect(usualMinute([on("2026-12-01", 247)], 245)).toBe(255);
  const days = [on("2026-12-01", 1082), on("2026-12-03", 1090), on("2026-12-05", 420)];
  expect(usualMinute(days)).toBe(1080);
});

describe("the minute one more is offered at", () => {
  const at = (...minutes: (number | null)[]) => minutes.map((minute) => ({ minute }));
  it.each([
    ["none there: the usual one", at(), 1035, 1035],
    ["none known: none said", at(600), null, null],
    ["a use with no hour takes no minute", at(null), 1035, 1035],
    ["taken: an hour after", at(1035), 1035, 1095],
    [
      "near, before or after it: an hour after the day's last, to the quarter",
      at(1040),
      1035,
      1110,
    ],
    ["near a use, and a later one there", at(1000, 1200), 1035, 1260],
    ["an hour away it is free", at(975), 1035, 1035],
    ["the last one offered: 23:45", at(1365), 1365, 1425],
    ["past it: none", at(1366), 1365, undefined],
  ])("%s", (_, parts, usual, to) => expect(putAt(parts, usual)).toBe(to));

  it("today it is still to come: the usual one, else an hour from now", () => {
    expect(putAt([], 1035, 600)).toBe(1035);
    expect(putAt([], 480, 600)).toBe(660);
    expect(putAt([], null, 601)).toBe(675);
    expect(putAt(at(700), 480, 600)).toBe(765);
    expect(putAt([], 480, 1400)).toBeUndefined();
  });

  it("too late for one more, the day has no such key", () => {
    const read = (minute: number) =>
      readDayKeys(
        { uses: [use({ status: "planned", minute })], fills: [], off: [] },
        { day: DAY, today: TODAY, catalog: "routine", repeats: [], usual: 1380 },
      );
    expect(read(1380).keys).toEqual(["toDay"]);
    expect(read(1320)).toMatchObject({ keys: ["put", "toDay"], put: 1380 });
  });
});
