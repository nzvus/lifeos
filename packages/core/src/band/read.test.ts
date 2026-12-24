// W-233, BD-44: the band's rows read into facts. Every row here is made up: the repo is public.
import { describe, expect, it } from "vitest";
import { seeded } from "../verbs/property";
import { bandMissing, BAND_TABLES, bandFacts, knownTo, sealOf, type BandRows } from ".";
import { factId } from "./id";
import { ctx, day, minutes, night, none, read, sec, steps } from "./test-band";

describe("a day's steps, one fact with its hours, and the readings it gives (BD-40)", () => {
  it("one fact a day: the count, each hour's steps, an hour not heard of null, up to when", () => {
    const m = minutes("2026-06-10T04:00Z", "2026-06-10T09:20Z", {
      "2026-06-10T06:05Z": 30,
      "2026-06-10T09:10Z": 5,
    });
    const facts = read({ minutes: m });
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({
      kind: "steps",
      day: "2026-06-10",
      startAt: null,
      endAt: null,
      values: { steps: 35 },
      more: {
        from: sec("2026-06-10T02:00Z"),
        to: sec("2026-06-10T09:20Z"),
        hours: [null, null, 0, 0, 30, 0, 0, 5],
      },
      whole: false,
    });
    expect(knownTo(sealOf(facts[0]!))).toEqual(new Date("2026-06-10T09:20Z"));
    // a day with no step is no fact
    expect(read({ minutes: minutes("2026-06-10T04:00Z", "2026-06-10T09:20Z") })).toEqual(
      [],
    );
  });

  it("a day of a clock change has its 25 or 23 hours", () => {
    const lengths = (from: string, to: string, at: string) =>
      read({ minutes: minutes(from, to, { [at]: 1 }) }).map(
        (f) => "hours" in f.more && [f.day, f.more.hours.length, f.whole],
      );
    expect(
      lengths("2026-10-24T02:00Z", "2026-10-25T03:00Z", "2026-10-25T01:10Z"),
    ).toEqual([["2026-10-24", 25, true]]);
    expect(
      lengths("2026-03-28T03:00Z", "2026-03-29T02:00Z", "2026-03-28T09:00Z"),
    ).toEqual([["2026-03-28", 23, true]]);
  });

  it("a reading at the end of an hour that moved or comes before one that did, and at the last known", () => {
    const m = minutes("2026-06-10T04:00Z", "2026-06-10T10:00Z", {
      "2026-06-10T06:05Z": 30,
      "2026-06-10T06:40Z": 20,
      "2026-06-10T09:10Z": 5,
    });
    expect(steps(read({ minutes: m }))).toEqual([
      ["2026-06-10", "06:00", 0],
      ["2026-06-10", "07:00", 50],
      ["2026-06-10", "09:00", 50],
      ["2026-06-10", "10:00", 55],
    ]);
  });

  it("the count starts at his boundary: steps at 01:30 end the day before (E1)", () => {
    const m = minutes("2026-01-10T20:00Z", "2026-01-11T05:00Z", {
      "2026-01-10T20:30Z": 100,
      "2026-01-11T00:30Z": 10,
      "2026-01-11T04:00Z": 7,
    });
    expect(steps(read({ minutes: m }))).toEqual([
      ["2026-01-10", "21:00", 100],
      ["2026-01-10", "00:00", 100],
      ["2026-01-10", "01:00", 110],
      ["2026-01-10", "03:00", 110],
      ["2026-01-11", "04:00", 0],
      ["2026-01-11", "05:00", 7],
    ]);
  });

  it("the clock change: 25 October's two 02:00 hours are two, 29 March's day is whole", () => {
    const oct = read({
      minutes: minutes("2026-10-24T22:00Z", "2026-10-25T06:00Z", {
        "2026-10-25T00:10Z": 1,
        "2026-10-25T01:10Z": 2,
        "2026-10-25T03:10Z": 4,
      }),
    });
    expect(steps(oct)).toEqual([
      ["2026-10-24", "00:00", 0],
      ["2026-10-24", "01:00", 1],
      ["2026-10-24", "02:00", 3],
      ["2026-10-24", "03:00", 3],
      ["2026-10-25", "04:00", 4],
      ["2026-10-25", "06:00", 4],
    ]);
    expect(new Set(oct.map((f) => f.id)).size).toBe(2);
    const march = read({
      minutes: minutes("2026-03-28T23:00Z", "2026-03-29T23:00Z", {
        "2026-03-29T00:59Z": 1,
        "2026-03-29T01:00Z": 2,
        "2026-03-29T02:00Z": 4,
      }),
      // its midnight is in winter time, its end in summer time: 23 hours, nothing missing
      days: [day("2026-03-28T23:00Z", 7)],
    });
    expect(steps(march)).toEqual([
      ["2026-03-28", "00:00", 0],
      ["2026-03-28", "01:00", 1],
      ["2026-03-28", "02:00", 3],
      ["2026-03-29", "03:00", 4],
      ["2026-03-29", "23:00", 4],
    ]);
  });

  it("an hour of a zone off the hour starts at its own :00", () => {
    const m = minutes("2026-06-10T04:00Z", "2026-06-10T07:00Z", {
      "2026-06-10T04:29Z": 1,
      "2026-06-10T04:31Z": 2,
    });
    const kolkata = { timeZone: "Asia/Kolkata", boundaryMin: 0 };
    expect(steps(read({ minutes: m }, kolkata))).toEqual([
      ["2026-06-10", "04:30", 1],
      ["2026-06-10", "05:30", 3],
      ["2026-06-10", "07:00", 3],
    ]);
  });

  describe("steps the summary has and the minutes have not", () => {
    // 10 June in Rome: from 22:00Z of the 9th; the band's minutes start at 13:00Z
    const late = minutes("2026-06-10T13:00Z", "2026-06-11T03:00Z", {
      "2026-06-10T14:10Z": 40,
    });
    const said = day("2026-06-09T22:00Z", 1000, {}, 8);

    it("lost before the first minute: the readings after count them", () => {
      expect(steps(read({ minutes: late, days: [said] }))).toEqual([
        ["2026-06-10", "14:00", 960],
        ["2026-06-10", "15:00", 1000],
        ["2026-06-10", "02:00", 1000],
      ]);
    });

    it("the day still runs: nothing is added", () => {
      const now = late.filter((m) => m.at < sec("2026-06-10T18:00Z"));
      expect(steps(read({ minutes: now, days: [said] }))).toEqual([
        ["2026-06-10", "14:00", 0],
        ["2026-06-10", "15:00", 40],
        ["2026-06-10", "18:00", 40],
      ]);
    });

    it("lost at the day's end: its total is a reading with no hour", () => {
      const m = [
        ...minutes("2026-06-09T22:00Z", "2026-06-10T15:00Z", { "2026-06-10T08:00Z": 40 }),
        ...minutes("2026-06-11T06:00Z", "2026-06-11T07:00Z"),
      ];
      expect(steps(read({ minutes: m, days: [said] }))).toEqual([
        ["2026-06-10", "08:00", 0],
        ["2026-06-10", "09:00", 40],
        ["2026-06-10", null, 1000],
      ]);
    });

    it("two holes: a reading between them is not known, so not written", () => {
      const m = minutes("2026-06-09T22:00Z", "2026-06-11T03:00Z", {
        "2026-06-10T06:00Z": 1,
        "2026-06-10T10:00Z": 2,
        "2026-06-10T18:00Z": 4,
      }).filter((x) => {
        const h = new Date(x.at * 1000).toISOString().slice(8, 13);
        return h !== "10T08" && h !== "10T15";
      });
      expect(steps(read({ minutes: m, days: [said] }))).toEqual([
        ["2026-06-10", "06:00", 0],
        ["2026-06-10", "07:00", 1],
        ["2026-06-10", "18:00", 996],
        ["2026-06-10", "19:00", 1000],
        ["2026-06-10", "02:00", 1000],
      ]);
    });

    it("a day with a summary alone has its total; another zone's summary is not compared", () => {
      const m = minutes("2026-06-11T06:00Z", "2026-06-11T07:00Z");
      expect(steps(read({ minutes: m, days: [said] }))).toEqual([
        ["2026-06-10", null, 1000],
      ]);
      const tokyo = day("2026-06-09T15:00Z", 1000, {}, 36);
      expect(steps(read({ minutes: m, days: [tokyo] }))).toEqual([]);
    });
  });

  it("totals = parts: random days, the app's days add to the minutes and the lost", () => {
    const r = seeded(7);
    for (let i = 0; i < 40; i++) {
      const from = sec("2026-10-23T22:00Z");
      const list: BandRows["minutes"] = [];
      const hole = r.int(0, 3) ? null : from + r.int(0, 4000) * 60;
      const by = new Map<string, number>();
      for (let at = from; at < from + 4 * 86400; at += 60) {
        const n = r.next() < 0.1 ? r.int(1, 90) : 0;
        // the summary counts what the hole lost: on its own date
        const on = new Date((at + (at < sec("2026-10-25T01:00Z") ? 7200 : 3600)) * 1000)
          .toISOString()
          .slice(0, 10);
        by.set(on, (by.get(on) ?? 0) + n);
        if (hole === null || at < hole || at >= hole + 200 * 60)
          list.push({ device: 1, at, steps: n });
      }
      const mids = ["2026-10-23T22:00Z", "2026-10-24T22:00Z", "2026-10-25T23:00Z"];
      const zones = [8, 8, 4];
      const days = mids.map((at, k) => {
        const d = new Date(Date.parse(at) + zones[k]! * 900_000).toISOString();
        return day(at, by.get(d.slice(0, 10))!, {}, zones[k]);
      });
      const facts = bandFacts({ ...none, minutes: list, days }, ctx);
      const total = new Map<string, number>();
      for (const f of facts)
        if ("steps" in f.values)
          total.set(f.day, Math.max(total.get(f.day) ?? 0, f.values.steps!));
      const lost = days.reduce((a, d) => {
        const end = d.at / 1000 + (d.zone === 8 && d.at === days[1]!.at ? 25 : 24) * 3600;
        const own = list.filter((m) => m.at >= d.at / 1000 && m.at < end);
        return a + d.steps! - own.reduce((x, m) => x + m.steps, 0);
      }, 0);
      const sum = list.reduce((a, m) => a + m.steps, 0);
      expect([...total.values()].reduce((a, n) => a + n, 0)).toBe(sum + lost);
      for (const f of facts)
        if (f.kind === "steps" && "hours" in f.more)
          expect(
            f.more.hours.reduce<number>((a, n) => a + (n ?? 0), f.more.lost?.steps ?? 0),
          ).toBe(f.values["steps"]);
      // one fact a day, and its readings never go down and end at its count
      expect(facts.filter((f) => f.kind === "steps")).toHaveLength(total.size);
      for (const d of total.keys()) {
        const own = steps(facts.filter((f) => f.day === d)).map((x) => Number(x[2]));
        expect(own).toEqual([...own].sort((a, b) => a - b));
        expect(own.at(-1)).toBe(total.get(d));
      }
    }
  });
});

describe("the night and the day", () => {
  it("a night is filed on the date it ends, with its minutes as given", () => {
    const [f] = read({ nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")] });
    expect(f).toMatchObject({
      day: "2026-06-11",
      whole: true,
      values: {},
      more: { minutes: { awakeMin: 5, deepMin: 60, lightMin: 200, remMin: 90 } },
    });
    // a wake at 01:00 is that date's, though his day has not turned
    const [short] = read({ nights: [night("2026-06-10T21:00Z", "2026-06-10T23:00Z")] });
    expect(short!.day).toBe("2026-06-11");
  });

  it("rows of one night are one fact, the ended one; no night over 14 hours", () => {
    const cut = night("2026-06-10T21:10Z", "2026-06-11T02:00Z", { ended: 0 });
    const all = night("2026-06-10T21:00Z", "2026-06-11T05:00Z");
    const facts = read({ nights: [cut, all] });
    expect(facts.map((f) => f.endAt!.toISOString())).toEqual([
      "2026-06-11T05:00:00.000Z",
    ]);
    expect(read({ nights: [night("2026-06-10T10:00Z", "2026-06-11T05:00Z")] })).toEqual(
      [],
    );
    expect(read({ nights: [{ ...all, wake: null }] })).toEqual([]);
  });

  it("a sleep begun, not ended, with no minute in any phase is none; ended or with a minute it is", () => {
    const none = { deepMin: 0, lightMin: 0, remMin: 0, awakeMin: 0 };
    const nap = (more: object) =>
      read({ nights: [night("2026-06-11T14:00Z", "2026-06-11T14:27Z", more)] }).length;
    expect(nap({ ...none, ended: 0 })).toBe(0);
    expect(nap({ ...none, ended: 0, lightMin: 12 })).toBe(1);
    expect(nap({ ...none, ended: 1 })).toBe(1);
  });

  it("the day's numbers: what the band did not measure is absent, never 0", () => {
    const d = day("2026-06-09T22:00Z", null, { hrRest: 60, hrMax: 255, spo2Mean: 0 }, 8);
    const [f] = read({ days: [d] });
    expect(f).toMatchObject({ day: "2026-06-10", values: { hrRest: 60 }, whole: false });
    expect(read({ days: [day("2026-06-09T22:00Z", 5, {}, 8)] })).toEqual([]);
  });

  it("two bands are two: no id shared; the phone's number for a band does not count", () => {
    const nights = [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")];
    const [a] = read({ nights });
    const as = (device: number, key: string, owner = "someone") =>
      bandFacts(
        {
          ...none,
          devices: [{ device, key }],
          nights: nights.map((n) => ({ ...n, device })),
        },
        { ...ctx, owner },
      )[0]!.id;
    expect(as(9, "AA:BB")).toBe(a!.id);
    expect(as(1, "CC:DD")).not.toBe(a!.id);
    expect(as(1, "AA:BB", "another")).not.toBe(a!.id);
  });

  it("an id is a uuid, and 100.000 of them do not meet", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100_000; i++) ids.add(factId("o", "k", "steps", i * 3600));
    expect(ids.size).toBe(100_000);
    for (const id of [...ids].slice(0, 50))
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
  });

  it("names the columns a file lacks", () => {
    const whole = (table: string) =>
      Object.values(BAND_TABLES).flatMap((t) =>
        t.table === table ? (Object.values(t.columns) as string[]) : [],
      );
    expect(bandMissing(whole)).toEqual([]);
    expect(bandMissing((t) => whole(t).filter((c) => c !== "IS_AWAKE"))).toEqual([
      "XIAOMI_SLEEP_TIME_SAMPLE.IS_AWAKE",
    ]);
  });
});
