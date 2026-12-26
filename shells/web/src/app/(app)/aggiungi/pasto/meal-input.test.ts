import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_BOUNDS } from "@lifeos/core/kinds";
import { formLines, roleOf } from "./meal-input";

describe("a meal's role is stored (capture.md §4, §8.2)", () => {
  it("27 Oct 11:09 with no choice, lunch from 11:00 → lunch, taken from the time", () => {
    expect(roleOf("", "11:09", DEFAULT_ROLE_BOUNDS)).toEqual({
      role: "lunch",
      roleSource: "auto",
    });
  });
  it("a chosen role stays the person's; no time and no choice → none", () => {
    expect(roleOf("snack", "11:09", DEFAULT_ROLE_BOUNDS)).toEqual({
      role: "snack",
      roleSource: "manual",
    });
    expect(roleOf("", "", DEFAULT_ROLE_BOUNDS)).toEqual({ role: "", roleSource: "" });
  });
  it("the person's own bounds: lunch from 12:00 makes 11:09 a breakfast", () => {
    expect(roleOf("", "11:09", { ...DEFAULT_ROLE_BOUNDS, lunchFrom: 720 }).role).toBe(
      "breakfast",
    );
  });
});

it("an estimate's kcal typed «1.000» are a thousand, its grams a decimal (door-7)", () => {
  const read = (typed: Record<string, string>) =>
    formLines({ estimate: "yes", ...typed }, [], []);
  expect(read({ "est.kcal": "1.000", "est.salt": "1,25" })).toMatchObject({
    ok: true,
    lines: [{ per100: { kcal: "1000", salt: "1.25" } }],
  });
  expect(read({ "est.kcal": "1.234,5" })).toMatchObject({
    lines: [{ per100: { kcal: "1234.5" } }],
  });
});
