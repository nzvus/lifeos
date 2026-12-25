/** The taps made on the day drawn ahead (`looks.ts`, W-237): done on the same piece, or not at all. */
import { afterEach, expect, it } from "vitest";
import { tapsMade } from "./looks";

const page = globalThis as { lifeosTaps?: unknown };
afterEach(() => void delete page.lifeosTaps);

/** A page with these pieces to press, each by its name; answers what was pressed. */
function pressed(names: string[], taps: [string, number, number][]): number[] {
  const done: number[] = [];
  const all = names.map((name, n) => ({
    getAttribute: () => (n % 2 ? name : null),
    textContent: name,
    click: () => done.push(n),
  }));
  const main = { querySelectorAll: () => all } as never;
  page.lifeosTaps = taps;
  tapsMade(main);
  tapsMade(main);
  return done;
}

it("is done once, on the one of its name in its order, whatever came before it", () => {
  expect(pressed(["meteo", "Fatto", "+250", "Fatto"], [["Fatto", 1, 2]])).toEqual([3]);
  expect(
    pressed(
      ["a", "b"],
      [
        ["b", 0, 1],
        ["a", 0, 1],
      ],
    ),
  ).toEqual([1, 0]);
});
it("is dropped when it is gone, or when more or fewer have its name", () => {
  expect(pressed(["a"], [["b", 0, 1]])).toEqual([]);
  expect(pressed(["Fatto"], [["Fatto", 0, 2]])).toEqual([]);
  expect(pressed(["Fatto", "Fatto"], [["Fatto", 0, 1]])).toEqual([]);
});
