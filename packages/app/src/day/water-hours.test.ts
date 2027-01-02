/** The water's row under the day's hours (W-269 (1), Q-698): the box's own number, the plan over it. */
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { waterAt } from "../../../kit/src/day-hours";
import { waterHours } from "./water-hours";
import { waterOf, type WaterContext, type WaterSay } from "./water";

const kinds = kindRegistry([]);
const at = (m: number) => new Date(Date.UTC(2026, 0, 14, 0, m));
const item = (
  kind: string,
  minute: number | null,
  status: string,
  more: object = {},
): DayItem =>
  ({
    id: kind + minute + status,
    kind: kinds.get(kind),
    status,
    minute,
    start: minute === null ? null : at(minute),
    end: null,
    values: {},
    lines: [],
    children: [],
    ...more,
  }) as unknown as DayItem;
const drink = (m: number | null, ml: string, status = "done") =>
  item("water", m, status, { values: { ml } });
const soup = (m: number, grams: string, status = "done", values = {}) =>
  item("meal", m, status, {
    values,
    lines: [
      {
        id: "l" + m,
        name: "Zuppa",
        itemId: "soup",
        quantity: grams,
        unit: "g",
        values: {},
      },
    ],
  });
const ctx = (now: number | null): WaterContext => ({
  date: "2026-01-14" as never,
  clock: { timeZone: "UTC", boundaryMin: 0 } as never,
  nights: [],
  sex: "male",
  foods: new Map([["soup", { water: "90" }]]),
  now,
});
const frame = { at: 0, end: 1440 };
const say = {
  trained: {},
  score: { how: "", parts: { expected: {}, spread: {} } },
} as unknown as WaterSay;
const box = (items: DayItem[], now: number | null) => waterOf(items, ctx(now), say);

describe("the water by the hour", () => {
  const done = [drink(480, "300"), soup(780, "400"), drink(800, "250")];
  const plan = [soup(1200, "500", "planned"), drink(1230, "500", "planned")];

  it("at now it is the water box's number, and what is due there too", () => {
    for (const now of [500, 790, 900, 1100]) {
      const so = done.filter((i) => i.minute! <= now);
      const w = waterHours([...so, ...plan], ctx(now), frame)!;
      const b = box([...so, ...plan], now);
      expect(waterAt(w, now).had).toBeCloseTo(b.had, 2);
      expect(w.due.find(([m]) => m === now)![1]).toBeCloseTo(b.due!, 2);
    }
  });

  it("a day over ends at the box's number", () => {
    const w = waterHours(done, ctx(null), frame)!;
    expect(waterAt(w, 1440).had).toBeCloseTo(box(done, null).had, 2);
    expect(waterAt(w, 1440).plan).toBe(0);
  });

  it("a plan stands over what is had from its own hour, food apart from drinks", () => {
    const w = waterHours([...done, ...plan], ctx(900), frame)!;
    expect(waterAt(w, 1199).plan).toBe(0);
    // 360 g had, 450 g planned: 0,81 l, under the litre that counts at most
    expect(w.pts.at(-1)![3]).toBeCloseTo(0.45, 2);
    expect(w.pts.at(-1)![4]).toBe(0.5);
    // what is had stays as it is after now
    expect(waterAt(w, 1440).had).toBeCloseTo(waterAt(w, 900).had, 2);
  });

  it("the food's water counts a litre at most, its plan too", () => {
    const w = waterHours(
      [soup(700, "900"), soup(1200, "900", "planned")],
      ctx(800),
      frame,
    )!;
    expect(w.pts.at(-1)![1] + w.pts.at(-1)![3]).toBeCloseTo(1, 2);
  });

  it("a plan left out of the day, or with no hour, is not drawn; a drink with no hour is had", () => {
    const w = waterHours(
      [
        soup(1200, "500", "planned", { leftOut: true }),
        drink(null, "500", "planned"),
        drink(null, "200"),
      ],
      ctx(900),
      frame,
    )!;
    expect(waterAt(w, 1440).plan).toBe(0);
    expect(w.pts[0]![2]).toBe(0.2);
  });

  it("a session still to do raises what is due by the day's end, not by now", () => {
    const gym = item("session", 1080, "planned", { values: { durationMin: "60" } });
    const w = waterHours([gym], ctx(900), frame)!;
    const none = waterHours([], ctx(900), frame)!;
    expect(w.due.at(-1)![1] - none.due.at(-1)![1]).toBeCloseTo(0.7, 2);
    expect(w.due[2]).toEqual(none.due[2]);
  });

  it("the box's level is the row at the day's end: each part, and the need (W-269 (1d))", () => {
    const gym = item("session", 1080, "planned", { values: { durationMin: "60" } });
    const left = soup(1210, "500", "planned", { leftOut: true });
    const ran = item("session", 600, "done", { values: { durationMin: "45" } });
    for (const now of [500, 790, 900, 1100, null])
      for (const more of [
        [],
        plan,
        [...plan, gym, left],
        [ran, gym],
        [drink(null, "200")],
      ]) {
        const items = [...done, ...more];
        const end = waterHours(items, ctx(now), frame)!;
        const b = box(items, now);
        const last = end.pts.at(-1)!;
        expect(b.need).toBeCloseTo(end.due.at(-1)![1], 2);
        const row = [b.food!.counted, b.drunk, b.plan!.food, b.plan!.drink];
        row.forEach((l, k) => expect(l).toBeCloseTo(last[k + 1]!, 2));
      }
  });

  it("a session never done is in no need once the day is over", () => {
    const gym = item("session", 1080, "planned", { values: { durationMin: "60" } });
    expect(box([gym], 900).need).toBeCloseTo(3.2, 2);
    expect(box([gym], null).need).toBe(2.5);
  });

  it("the voto and what is due by now stay the sessions done alone", () => {
    const gym = item("session", 1080, "planned", { values: { durationMin: "60" } });
    expect(box([...done, gym], 900).due).toBe(box(done, 900).due);
    expect(box([...done, gym], 900).box.score).toEqual(box(done, 900).box.score);
  });

  it("with no sex there is no need, and no row", () => {
    expect(waterHours(done, { ...ctx(900), sex: null }, frame)).toBeNull();
  });
});
