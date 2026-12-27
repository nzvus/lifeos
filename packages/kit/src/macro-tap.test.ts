// The tap on a macro's ring (W-273, PAT-13): its area opens right under its own row; another ring
// moves it; the same one shuts it; looking writes nothing. No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NutrientsData } from "./nutrient-rows";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));
const settle = () => new Promise((r) => setTimeout(r, 20));
type Props = Record<string, unknown>;

const data: NutrientsData = {
  kcal: { v: 600 },
  macros: [
    { key: "protein", v: 21 },
    { key: "fat", v: 50 },
  ],
};
beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal("document", small.it!.page);
  // the pieces a tap draws, here before it, as on a page at rest
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

/** The drawn pieces of the column, in order: what each is, and whose. */
const column = (tree: unknown) =>
  (
    (tree as { props: { children: unknown[] } }).props.children.flat() as unknown[]
  ).flatMap((c) => {
    const p = (c as { props?: Props } | null)?.props;
    if (!p) return [];
    if ("k" in p) return ["part of " + String(p["k"])];
    if ("onPick" in p) return ["rings"];
    return String(p["className"]).startsWith("k-nkcal") ? ["kcal"] : [];
  });

describe("a ring tapped, in a box", () => {
  it("opens under its row, moves, shuts; the box's pick goes with it; nothing is written", async () => {
    const { Nutrients } = await import("./Nutrients");
    const save = vi.fn(async () => null);
    let picked: string | null = null;
    const draw = () =>
      small.it!.draw(() =>
        Nutrients({
          data,
          part: "main",
          inline: true,
          picked,
          onPick: (k) => (picked = picked === k ? null : k),
          edit: { save },
        }),
      );
    const tap = async (k: string) => {
      const p = small.it!.find(draw(), (q) => "limitEditor" in q);
      (p["onPick"] as (k: string) => void)(k);
      await settle();
      return column(draw());
    };
    draw();
    await settle();
    expect(column(draw())).toEqual(["kcal", "rings"]);
    expect(await tap("fat")).toEqual(["kcal", "rings", "part of fat"]);
    expect(picked).toBe("fat");
    expect(await tap("protein")).toEqual(["kcal", "rings", "part of protein"]);
    expect(picked).toBe("protein");
    expect(await tap("kcal")).toEqual(["kcal", "part of kcal", "rings"]);

    // the same one again: its part goes up into it, and the pick with it
    const part = small.it!.find(draw(), (q) => q["k"] === "kcal");
    const grown = part["grown"] as import("./grown").Grown;
    grown.leave.current = () => grown.set(null);
    expect(await tap("kcal")).toEqual(["kcal", "rings"]);
    expect(picked).toBe(null);
    expect(save).not.toHaveBeenCalled();
  });
  it("shut by a tap outside it stays picked, for its half; tapped then, it grows again", async () => {
    const { Nutrients } = await import("./Nutrients");
    let picked: string | null = "fat";
    const draw = () =>
      small.it!.draw(() =>
        Nutrients({
          data,
          part: "main",
          inline: true,
          picked,
          onPick: (k) => (picked = picked === k ? null : k),
        }),
      );
    draw();
    await settle();
    const p = small.it!.find(draw(), (q) => "limitEditor" in q);
    (p["onPick"] as (k: string) => void)("fat");
    await settle();
    expect(column(draw())).toContain("part of fat");
    expect(picked).toBe("fat");
  });
});
