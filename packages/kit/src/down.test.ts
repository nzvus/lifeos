import { describe, expect, it } from "vitest";
import { goesDown } from "./down";

const named = (values: number, ...names: string[]) =>
  names.map((name) => ({ name, values }));

describe("goesDown (PAT-40, VIS-06): sideways or down, by what each thing holds", () => {
  it("one thing alone is a tile, whatever it holds", () => {
    expect(goesDown([])).toBe(false);
    expect(goesDown(named(3, "Porridge with raspberries and walnuts"))).toBe(false);
  });

  it("two values beside the name: down from two things on, short names too", () => {
    expect(goesDown(named(2, "Melon", "Cream"))).toBe(true);
    expect(goesDown(named(1, "Melon", "Cream"))).toBe(false);
  });

  it("a name past 14 letters: down only when the names do not all fit", () => {
    expect(goesDown(named(0, "Fourteen chars", "Fourteen chars"))).toBe(false);
    expect(goesDown(named(0, "Fifteen letters", "Short"))).toBe(false);
    expect(goesDown(named(1, "Machine chest press", "Peck back", "Incline press"))).toBe(
      true,
    );
  });

  it("many short names stay one sideways row", () => {
    expect(goesDown(named(0, ...Array.from({ length: 26 }, () => "Sat 19")))).toBe(false);
  });
});
