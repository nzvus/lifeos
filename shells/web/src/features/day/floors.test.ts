import { describe, expect, it } from "vitest";
import { day, item, line } from "@lifeos/core/day/test-day";
import { presentDay } from "./nutrients";
import { unsaid } from "./floors";

// FD-06, W-56: what a rough food does not say makes the day's sum «≥», never a 0. Invented numbers.
const LABEL = { kcal: "600", protein: "20", carbs: "80", fat: "20", fibre: "5" };
const rough = (values: Record<string, string>) =>
  item("meal", { confidence: "0.6", lines: [line("Panino", "100", values)] });
const limits = (values: Record<string, string>) =>
  Object.fromEntries(
    presentDay(day([rough(values)]), null, new Map(), null, 75)!.nutrients.limits!.map(
      (l) => [l.key, !!l.atLeast],
    ),
  );

describe("the day's floors", () => {
  it("a limit a rough food does not say is a floor; one it says is not", () => {
    expect(limits(LABEL)).toEqual({ sugars: true, sat: true, salt: true });
    expect(limits({ ...LABEL, sugars: "9", saturatedFat: "4", salt: "1" })).toEqual({
      sugars: false,
      sat: false,
      salt: false,
    });
  });
  it("a macro too, and a food of the Elenco makes none", () => {
    const { protein: _, ...no } = LABEL;
    const of = (values: Record<string, string>, itemId: string | null) =>
      unsaid([item("meal", { lines: [line("Panino", "100", values, { itemId })] })])(
        "protein",
      );
    expect(of(no, null)).toBe(true);
    expect(of(LABEL, null)).toBe(false);
    expect(of(no, "food")).toBe(false);
  });
});
