import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item, line } from "@lifeos/core/day/test-day";
import { keepsLongerSaid } from "@/i18n/judgements";
import { longerOn } from "./longer";

/** A lunch of 400 kcal in `g` grams. */
const lunch = (id: string, g: number, of: Partial<DayItem> = {}) =>
  item("meal", {
    ...{ id, subcategory: "lunch", minute: 780 },
    lines: [line("x", String(g), { kcal: String(40000 / g) }, { itemId: "stew" })],
    ...of,
  });
const foods = new Map([["stew", { group: "veg", water: "80" }]]);
const session = (minute: number) =>
  item("session", { id: "s", status: "planned", minute });
const before = ["a", "b", "c"].map((id) => ({ timed: [lunch(id, 400)], untimed: [] }));
const on = (items: DayItem[], asked = ["stew"]) =>
  longerOn(
    items,
    [...before, { timed: items.filter((i) => i.id !== "s"), untimed: [] }],
    foods,
    new Set(asked),
  );

describe("the day's pasti that keep longer (FD-51, W-268)", () => {
  it("each by its id with why, the others not at all", () => {
    expect(on([lunch("big", 600), lunch("same", 400)])).toEqual({
      big: { water: true, fibre: false },
    });
  });
  it("a planned one too, a skipped one never", () => {
    expect(Object.keys(on([lunch("m", 600, { status: "planned" })]))).toEqual(["m"]);
    expect(on([lunch("m", 600, { status: "skipped" })])).toEqual({});
  });
  it("nothing before a session: 90 minutes, not 91", () => {
    expect(on([lunch("m", 600), session(870)])).toEqual({});
    expect(Object.keys(on([lunch("m", 600), session(871)]))).toEqual(["m"]);
  });
  it("a past pasto of a food not asked for is no measure", () => {
    expect(on([lunch("m", 600)], [])).toEqual({});
  });
  it("its words name only what is true", () => {
    const said = (water: boolean, fibre: boolean) => keepsLongerSaid({ water, fibre });
    expect([
      said(true, true),
      said(true, false),
      said(false, true),
      said(false, false),
    ]).toEqual([
      "ti tiene di più: più acqua e fibre",
      "ti tiene di più: più acqua",
      "ti tiene di più: più fibre",
      "ti tiene di più: pesa di più a parità di calorie",
    ]);
  });
});
