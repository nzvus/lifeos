// The micros' chart tapped (PAT-13, W-273 (5)): its tile grows into the one part, the label in it.
// No DOM in node: the small React.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Grown } from "./grown";
import type { NutrientsData } from "./nutrient-rows";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

const micros = {
  summary: "",
  groups: [
    {
      name: "Minerali",
      items: [{ key: "zn", name: "Zinco", v: 1, t: 10, unit: "mg" }],
    },
  ],
} as unknown as NutrientsData["micros"];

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

it("its tile grows into one part with the label inside, and the same tap shuts it", async () => {
  const { MicroSky } = await import("./MicroSky");
  const draw = () => small.it!.draw(() => MicroSky({ micros, reading: "food" }));
  const classed = (c: string) =>
    small.it!.find(draw(), (p) => String(p["className"]).split(" ").includes(c));
  const part = () => small.it!.find(draw(), (p) => "grown" in p);
  const tap = () => (classed("k-msky-bars")["onClick"] as () => void)();

  expect(() => classed("k-grown")).toThrow();
  tap();
  expect(classed("k-grown")["className"]).toContain("k-msky-tile");
  expect(small.it!.find(part()["children"], (p) => "factorOf" in p)["held"]).toBe(null);
  expect(classed("k-msky-bars")["aria-expanded"]).toBe(true);
  // its part goes back up into it
  const grown = part()["grown"] as Grown;
  grown.leave.current = () => grown.set(null);
  tap();
  expect(part).toThrow();
});
