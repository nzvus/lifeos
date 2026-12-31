import { describe, expect, it } from "vitest";
import { checkRoute, tripEnd } from "./routes";

describe("a route of the library", () => {
  it("checks what is typed; on foot the whole way is walked unless said", () => {
    expect(
      checkRoute({
        name: " Casa → palestra ",
        mode: "walk",
        distanceKm: "1,4",
        durationMin: "18",
        walkingM: "",
        mapsUrl: "",
      }),
    ).toEqual({
      ok: true,
      route: {
        name: "Casa → palestra",
        mode: "walk",
        distanceKm: 1.4,
        durationMin: 18,
        walkingM: 1400,
        mapsUrl: null,
      },
    });
    expect(
      checkRoute({
        name: "Treno",
        mode: "train",
        distanceKm: "35",
        durationMin: "40",
        walkingM: "600",
        mapsUrl: "https://maps.app.goo.gl/abc",
      }),
    ).toMatchObject({
      ok: true,
      route: { walkingM: 600, mapsUrl: "https://maps.app.goo.gl/abc" },
    });
    expect(
      checkRoute({
        name: "x",
        mode: "plane",
        distanceKm: "tanti",
        durationMin: "",
        walkingM: "",
        mapsUrl: "http://evil.example",
      }),
    ).toEqual({ ok: false, errors: ["name", "mode", "distanceKm", "mapsUrl"] });
  });
});

describe("a tragitto logged with one tap (ACT-18, BD-43: a span at its hour)", () => {
  const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
  const now = new Date("2026-11-29T14:30:00Z"); // 15:30 in Rome
  const base = { day: "2026-11-29", today: "2026-11-29", minutes: 18, now, clock };

  it("today, with no hour asked: it ends now", () => {
    expect(tripEnd({ ...base, at: null })).toEqual(now);
  });

  it("from an empty time of the rail: it starts there and lasts its minutes", () => {
    // 09:00 in Rome is 08:00 UTC; + 18 minutes
    expect(tripEnd({ ...base, at: 9 * 60 })?.toISOString()).toBe(
      "2026-11-29T08:18:00.000Z",
    );
  });

  it("on a day to come: at this same hour of it; on a day gone nobody said when (PRD-22)", () => {
    expect(tripEnd({ ...base, day: "2026-12-01", at: null })?.toISOString()).toBe(
      "2026-12-01T14:30:00.000Z",
    );
    expect(tripEnd({ ...base, day: "2026-11-27", at: null })).toBeNull();
  });
});
