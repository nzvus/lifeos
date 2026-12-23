import { describe, expect, it } from "vitest";
import { dayReadings } from "./readings";

const kind = { fields: [{ key: "steps", running: true }, { key: "level" }] };
const r = (id: string, minute: number | null, steps: number) => ({
  id,
  minute,
  status: "done",
  kind,
  values: { steps: String(steps) },
});

describe("the day's passi as readings (BD-40, ATT-159, ATT-160)", () => {
  it("each placed reading says its step from the one before; the first is its own count", () => {
    const d = dayReadings([r("c", 1200, 9100), r("a", 540, 4200), r("b", 780, 4700)]);
    expect([...d.stepOf]).toEqual([
      ["b", 500],
      ["c", 4400],
    ]);
    expect(d.last).toBe("c");
  });

  it("a count typed again lower is a step of 0, never a negative one (ACT-19)", () => {
    const d = dayReadings([r("a", 540, 5200), r("b", 600, 4900)]);
    expect(d.stepOf.get("b")).toBe(0);
  });

  it("a reading under 15 min after the one before replaces it: no step of its own (Q-186)", () => {
    // his 30 Nov: 3 000 at 13:42, 6 000 a minute later
    const d = dayReadings([r("a", 540, 1500), r("x", 822, 3000), r("b", 823, 6000)]);
    expect([...d.stepOf]).toEqual([["b", 4500]]);
    expect(d.last).toBe("b");
  });

  it("the band's day (BD-40) speaks for the day unless a count is typed", () => {
    const band = r("band", null, 9000);
    const device = { ...band, values: { ...band.values, bandRead: "{}" } };
    expect(dayReadings([device]).last).toBe("band");
    expect(dayReadings([device, r("x", null, 8000)]).last).toBe("x");
    expect(dayReadings([device, r("a", 540, 8000)]).last).toBe("a");
  });

  it("a reading with no hour has no step; alone, it speaks for the day", () => {
    const d = dayReadings([r("x", null, 9000)]);
    expect(d.stepOf.size).toBe(0);
    expect(d.last).toBe("x");
    expect(dayReadings([]).last).toBeNull();
  });

  it("only done voci of a running total are readings (the registry's `running`, MOD-02)", () => {
    const other = { ...r("m", 600, 80), kind: { fields: [{ key: "steps" }] } };
    const planned = { ...r("p", 700, 6000), status: "planned" };
    expect(dayReadings([other, planned, r("a", 540, 4200)]).last).toBe("a");
  });
});
