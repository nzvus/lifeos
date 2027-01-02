import { describe, expect, it } from "vitest";
import { servedStep, servedWords, stepServings, typedServings } from "./servings";

describe("the day's −/+ on servings (v1 S-T10)", () => {
  it("quarters below 1, halves up to 4, whole numbers after", () => {
    expect(stepServings("1", 1)).toBe("1.5");
    expect(stepServings("1", -1)).toBe("0.75");
    expect(stepServings("0.5", 1)).toBe("0.75");
    expect(stepServings("3.5", 1)).toBe("4");
    expect(stepServings("4", 1)).toBe("5");
    expect(stepServings("4", -1)).toBe("3.5");
    expect(stepServings("5", -1)).toBe("4");
  });

  it("stays between ¼ and 20, and reads a missing value as 1", () => {
    expect(stepServings("0.25", -1)).toBe("0.25");
    expect(stepServings("20", 1)).toBe("20");
    expect(stepServings("", 1)).toBe("1.5");
  });
});

describe("typedServings — servings typed by hand (W-48)", () => {
  it("keeps what he typed to the hundredth, within ¼ … 20", () => {
    expect(typedServings(1.3)).toBe("1.3");
    expect(typedServings(0.333)).toBe("0.33");
    expect(typedServings(0.1)).toBe("0.25");
    expect(typedServings(50)).toBe("20");
  });
});

describe("the grams on the plate of a dish weighed cooked (W-159, Q-699 (a))", () => {
  const step = (served: string, plate?: number) => {
    const said: string[] = [];
    return { a: servedStep(served, plate, "Spezzatino", (x) => void said.push(x)), said };
  };
  it("in the place of «× n»: typed, they are the porzioni", () => {
    const { a, said } = step("1", 980);
    expect(a.step).toMatchObject({ value: "980\u00a0g" });
    expect(a.step.prefix).toBeUndefined();
    expect(a.typed).toMatchObject({ value: "980", unit: "g" });
    a.typed!.onSet(490);
    a.typed!.onSet(301);
    a.typed!.onSet(99_999);
    expect(said).toEqual(["0.5", "0.3071", "20"]);
    expect(servedWords("0.3071", 980)).toBe("301\u00a0g");
  });
  it("−/+ go to the next ten, never under it", () => {
    const { a, said } = step("0.3071", 1000);
    a.onMinus();
    a.onPlus();
    expect(said).toEqual(["0.3", "0.31"]);
    const low = step("0.01", 1000);
    low.a.onMinus();
    expect(low.said).toEqual(["0.01"]);
  });
  it("one never weighed keeps its «× n»", () => {
    const { a, said } = step("1.5");
    expect(a.step).toMatchObject({ value: "1,5", prefix: "×" });
    a.onPlus();
    a.typed!.onSet(1.337);
    expect(said).toEqual(["2", "1.34"]);
    expect(servedWords("1.5")).toBe("×\u00a01,5");
  });
});
