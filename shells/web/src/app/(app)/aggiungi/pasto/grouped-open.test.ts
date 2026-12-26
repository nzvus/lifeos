// The app writes, the reader reads (door-7): what the app puts in a grouped field of a form, left
// or stepped, is stored as itself, never a thousand times it.
import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import type { FoodChoice } from "@lifeos/core/food/choices";
import { kindRegistry } from "@lifeos/core/kinds";
import { formFields, stepBy } from "@lifeos/kit";
import { formLines } from "./meal-input";
import { formOf, readEntryForm } from "@/features/day/entry-form";
import { typedAmount } from "@/features/library/pantry";
import {
  closeTheGap,
  estimateDraft,
  mealTotals,
  parseLines,
  repeatLines,
} from "@/features/food/composer";

const STORED = ["133.333", "1.125", "62.125", "1234.5", "12.3456", "1000"];
/** The text left as it opened, and one step up and down. */
const moves = (text: string, n: string): [string, number][] => [
  [text, Number(n)],
  [stepBy(text, 1, true), Number(n) + 1],
  [stepBy(text, -1, true), Number(n) - 1],
];

describe("a grouped field opened by the app", () => {
  it("the entry sheet: ml, steps, minutes, kcal", () => {
    const reg = kindRegistry([]);
    for (const [kind, field] of [
      ["water", "ml"],
      ["steps", "steps"],
      ["steps", "walkingMin"],
      ["session", "kcalEstimate"],
    ] as const)
      for (const n of STORED) {
        const item = {
          kind: reg.get(kind),
          values: { [field]: n },
          status: "done",
          note: "",
        };
        const opened = formOf(
          { ...item, start: null, end: null } as unknown as DayItem,
          "UTC",
        );
        for (const [text, is] of moves(opened["v." + field]!, n)) {
          const posted = { ...opened, ["v." + field]: text };
          const { values } = readEntryForm(reg.get(kind), "2026-12-26", posted, 240);
          expect(Number(values[field]!.replace(",", "."))).toBeCloseTo(is, 6);
        }
      }
  });

  it("a rough meal's kcal, from a saved one or a logged one", () => {
    for (const n of STORED)
      for (const [text, is] of moves(estimateDraft({ kcal: n })["est.kcal"]!, n)) {
        const r = formLines({ estimate: "yes", "est.kcal": text }, [], []);
        expect(r.ok && Number(r.lines[0]!.per100["kcal"]), text).toBeCloseTo(is, 6);
      }
  });

  it("a pack bought, its amount and how many", () => {
    for (const n of STORED) {
      const [quantity, packages] = formFields(
        [
          { key: "quantity", label: "x", type: "number", unit: "g" },
          { key: "packages", label: "x", type: "integer" },
        ],
        { quantity: n, packages: n },
      );
      for (const [text, is] of moves(quantity!.defaultValue!, n))
        expect(Number(typedAmount(text, true)), text).toBeCloseTo(is, 6);
      for (const [text, is] of moves(packages!.defaultValue!, n))
        expect(Number(typedAmount(text)), text).toBeCloseTo(is, 6);
    }
  });
});

describe("a meal's lines (the column keeps two decimals)", () => {
  const per100 = { kcal: "100", protein: "20" };
  const cod = {
    key: "cod",
    foodId: "cod",
    productId: null,
    name: "x",
    unit: "g",
    per100,
    uses: 5,
  };
  const by = new Map([["cod", cod as unknown as FoodChoice]]);
  const read = (quantity: string) =>
    parseLines(JSON.stringify([{ key: "cod", quantity }]))[0]!.quantity.replace(",", ".");

  it("registered again, left or stepped", () => {
    for (const n of ["133.33", "62.13", "1234.50", "1000.00"]) {
      const { lines } = repeatLines(
        [{ itemId: "cod", productId: null, quantity: n }],
        new Set(["cod"]),
      );
      for (const [text, is] of moves(lines[0]!.quantity, n))
        expect(Number(read(text))).toBeCloseTo(is, 6);
    }
  });
  it("«Porta … a …» writes a decimal comma", () => {
    const block = { kcal: 900, protein: 60 } as Parameters<typeof closeTheGap>[1];
    const [idea] = closeTheGap(
      {},
      block,
      [{ key: "cod", quantity: "62.125" }],
      [...by.values()],
    )!.ideas;
    expect(Number(read(idea!.quantity))).toBeCloseTo(124.25, 6);
  });
  it("a stored amount summed for a box is never read as typed", () => {
    for (const n of STORED)
      expect(mealTotals([{ key: "cod", quantity: n }], by)["kcal"]).toBeCloseTo(
        Number(n),
        6,
      );
  });
});
