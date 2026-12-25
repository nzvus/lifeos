import { expect, it } from "vitest";
import { doseWords } from "./intake-words";

it("a dose's words: its name with one number, never two (W-42)", () => {
  expect(doseWords("5", "g", "capsula")).toBe("1 capsula");
  expect(doseWords("5", "g", "1 capsula")).toBe("1 capsula");
  expect(doseWords("10", "g", "2 capsule")).toBe("2 capsule");
  expect(doseWords("3", "g", null)).toMatch(/^3\sg$/);
});
