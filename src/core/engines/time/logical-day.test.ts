import { describe, expect, it } from "vitest";
import { instantAt, localParts, logicalDay } from "./logical-day";

const rome = { timeZone: "Europe/Rome", boundaryMin: 4 * 60 };

describe("logicalDay", () => {
  it("is the local date in the person's zone, not UTC's", () => {
    // 23:30 UTC on 15 Oct is 01:30 on 16 Oct in Rome (UTC+2)
    expect(
      logicalDay(new Date("2026-10-15T23:30:00Z"), {
        timeZone: "Europe/Rome",
        boundaryMin: 0,
      }),
    ).toBe("2026-10-16");
  });

  it("puts the hours before the boundary in the day before", () => {
    expect(logicalDay(new Date("2026-10-15T23:30:00Z"), rome)).toBe("2026-10-15"); // 01:30 local
    expect(logicalDay(new Date("2026-10-16T02:00:00Z"), rome)).toBe("2026-10-16"); // 04:00 local: the new day
  });

  it("holds on the night the clocks go back (25 Oct 2026, 03:00 → 02:00 in Rome)", () => {
    // 01:30 UTC is 02:30 local after the change (UTC+1): before the 04:00 boundary
    expect(logicalDay(new Date("2026-10-25T01:30:00Z"), rome)).toBe("2026-10-24");
    // 03:00 UTC is 04:00 local (UTC+1): the 25th starts
    expect(logicalDay(new Date("2026-10-25T03:00:00Z"), rome)).toBe("2026-10-25");
  });

  it("rejects a boundary outside the day", () => {
    expect(() =>
      logicalDay(new Date(), { timeZone: "Europe/Rome", boundaryMin: 24 * 60 }),
    ).toThrow(RangeError);
  });
});

describe("localParts", () => {
  it("gives the wall-clock minute", () => {
    expect(localParts(new Date("2026-10-15T18:00:00Z"), "Europe/Rome")).toEqual({
      date: "2026-10-15",
      minute: 20 * 60,
    });
  });

  it("an answer given again is the one a new formatter gives: 2.000 random instants, two zones (DT-63)", () => {
    let seed = 20261213;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const timeZone of ["Europe/Rome", "America/St_Johns"]) {
      const fresh = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      });
      for (let i = 0; i < 1000; i++) {
        // 2020…2030, to the millisecond; asked twice: computed, then given again
        const at = new Date(1577836800000 + Math.floor(next() * 315_360_000_000));
        const p = Object.fromEntries(
          fresh.formatToParts(at).map((x) => [x.type, x.value]),
        );
        const want = {
          date: `${p["year"]}-${p["month"]}-${p["day"]}`,
          minute: Number(p["hour"]) * 60 + Number(p["minute"]),
        };
        expect(localParts(at, timeZone)).toEqual(want);
        expect(localParts(new Date(at.getTime()), timeZone)).toEqual(want);
      }
    }
  });

  it("throws on an invalid date, each time", () => {
    const bad = new Date(NaN);
    expect(() => localParts(bad, "Europe/Rome")).toThrow();
    expect(() => localParts(bad, "Europe/Rome")).toThrow();
  });
});

describe("instantAt", () => {
  const at = (day: string, min: number) => instantAt(day, min, rome).toISOString();

  it("is the wall-clock time of the logical day in the person's zone", () => {
    expect(at("2026-10-15", 8 * 60 + 30)).toBe("2026-10-15T06:30:00.000Z"); // CEST, UTC+2
    expect(at("2026-11-02", 8 * 60 + 30)).toBe("2026-11-02T07:30:00.000Z"); // CET, UTC+1
  });

  it("puts minutes past 1440 in the night after, and reads back as the same day", () => {
    const t = instantAt("2026-10-15", 1440 + 30, rome); // 00:30 on the 16th
    expect(t.toISOString()).toBe("2026-10-15T22:30:00.000Z");
    expect(logicalDay(t, rome)).toBe("2026-10-15");
  });

  it("takes the first of a repeated hour and moves past a skipped one", () => {
    // 25 Oct 2026: 02:30 happens twice (CEST, then CET); the first is 00:30 UTC.
    expect(at("2026-10-24", 1440 + 150)).toBe("2026-10-25T00:30:00.000Z");
    // 29 Mar 2026: 02:30 does not exist (02:00 → 03:00); it lands on 03:30 CEST.
    expect(at("2026-03-28", 1440 + 150)).toBe("2026-03-29T01:30:00.000Z");
  });
});
