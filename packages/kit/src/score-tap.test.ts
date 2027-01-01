// A criterion tapped (PAT-13, W-273 (5)): its own row grows; another takes its place; the same one
// shuts it; what its box lights is the one picked, kept by the box. No DOM in node: the small React.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CriteriaData } from "./Score";
import type { Grown } from "./grown";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

const data: CriteriaData = {
  value: 60,
  parts: [
    { name: "densità", key: "density", score: 0.5, weight: 0.6, why: "Quanto porta." },
    { name: "limiti", key: "limits", score: 0.8, weight: 0.4, why: "Quanto pesa." },
  ],
  missing: [],
};
beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal("document", small.it!.page);
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

it.each(["its own pick", "its box's pick"])(
  "%s: one row grown, moved, shut",
  async (whose) => {
    const { Score } = await import("./Score");
    let kept: string | null = null;
    const set = vi.fn((to: unknown) => {
      kept = typeof to === "function" ? to(kept) : (to as string | null);
    });
    const filter = () =>
      whose === "its own pick"
        ? {}
        : { filter: { lit: null, wide: [], picked: [kept, set] as const } };
    const draw = () =>
      small.it!.draw(() => Score({ data, initialOpen: true, list: true, ...filter() }));
    const row = (k: string) =>
      small.it!.find(draw(), (p) => String(p["aria-label"]).startsWith(k));
    const part = () => {
      try {
        return small.it!.find(draw(), (p) => "tint" in p) as {
          of: { name: string };
          grown: Grown;
        };
      } catch {
        return null;
      }
    };
    const tap = (k: string) => (row(k)["onClick"] as () => void)();

    expect(part()).toBe(null);
    tap("densità");
    expect(part()!.of.name).toBe("densità");
    expect(row("densità")["aria-expanded"]).toBe(true);
    tap("limiti");
    expect(part()!.of.name).toBe("limiti");
    expect(row("densità")["aria-expanded"]).toBe(false);
    // the same one again: its part goes up into it
    const { grown } = part()!;
    grown.leave.current = () => grown.set((now) => (now === "limits" ? null : now));
    tap("limiti");
    expect(part()).toBe(null);
  },
);
