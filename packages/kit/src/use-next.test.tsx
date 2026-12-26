// The «+N» tile tapped (PAT-40): each tap shows the next ones, until none is left and it goes.
import { afterEach, describe, expect, it, vi } from "vitest";
import { draw, find, leave } from "./test-react";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));
import { useNext } from "./List";

afterEach(leave);

describe("a list's «+N», wherever it stands (PAT-40)", () => {
  it("a window of two: the tile says how many come, a tap brings them, then it is gone", () => {
    const see = () => draw(() => useNext(8, 2));
    const tap = () =>
      (find(see().more, (p) => "onClick" in p)["onClick"] as () => void)();
    expect(see().shown).toBe(2);
    expect(find(see().more, () => true)["aria-label"]).toBe(
      "Mostra altri 6 (ne restano 6)",
    );
    tap();
    expect(see()).toEqual({ shown: 8, more: null });
  });
});
