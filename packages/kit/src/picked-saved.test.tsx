// A pick the caller saves (Q-695 (a)): lit at the tap; not saved, the one before is lit again.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { PlanBox } from "./PlanBox";
import { draw, leave, type El } from "./test-react";
import { VariantRow } from "./VariantRow";

afterEach(leave);

const all = (n: unknown): El[] =>
  Array.isArray(n)
    ? n.flatMap(all)
    : n && typeof n === "object" && "props" in n
      ? [n as El, ...all((n as El).props["children"])]
      : [];

describe("a variant picked and saved by the caller", () => {
  it.each([
    [true, "b"],
    [false, "a"],
  ])("saved %s: «%s» is lit", async (saved, lit) => {
    const onPicked = vi.fn(async () => saved);
    const row = () =>
      all(
        draw(() =>
          PlanBox({
            entry: { fam: "food", title: "Porridge" },
            variants: ["a", "b"].map((key) => ({ key, label: key, slots: [] })),
            picked: "a",
            onPicked,
          }),
        ),
      ).find((e) => e.type === VariantRow)!.props as {
        on: string;
        onPick: (k: string) => void;
      };
    row().onPick("b");
    expect(row().on).toBe("b");
    await Promise.resolve();
    await Promise.resolve();
    expect(onPicked).toHaveBeenCalledWith("b");
    expect(row().on).toBe(lit);
  });
});
