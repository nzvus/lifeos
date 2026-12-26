// A composer refused for its lines (too many, not his any more): said where the lines are.
import { expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { Composer } from "./Composer";
import { draw } from "./test-react";

it("a refusal about the lines is said with lines there too, not only on an empty list", () => {
  const html = (n: number) =>
    JSON.stringify(
      draw(() =>
        Composer({
          lines: Array.from({ length: n }, (_, i) => ({
            key: "k" + i,
            quantity: "10",
            unit: "g",
            step: 1,
            entry: { fam: "food", title: "Riso" },
          })),
          empty: "Vuoto",
          errors: { lines: "Al massimo 40." },
          saveLabel: "Salva",
          cancelHref: "/",
          action: () => {},
        }),
      ),
    );
  expect(html(41)).toContain("Al massimo 40.");
  expect(html(0)).not.toContain("Al massimo 40.");
});
