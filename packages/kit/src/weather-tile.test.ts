// The weather's tile tapped (PAT-13, W-273 (4)): it stays and grows into the one part, its card in it.
// No DOM in node: the small React.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Grown } from "./grown";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));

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

it("its tile stays and grows into one part with the card inside, and the same tap shuts it", async () => {
  const { WeatherTile } = await import("./WeatherTile");
  const draw = () =>
    small.it!.draw(() =>
      WeatherTile({ temp: "7°", word: "Sereno", now: null, panel: "the card" }),
    );
  const tile = () =>
    small.it!.find(draw(), (p) => String(p["className"]).split(" ").includes("k-wxt"));
  const part = () => small.it!.find(draw(), (p) => "grown" in p);
  const tap = () => (tile()["onClick"] as () => void)();

  expect(tile()["aria-expanded"]).toBe(false);
  expect(part).toThrow();
  tap();
  expect(tile()["className"]).toBe("k-wxt k-grown");
  expect(tile()["aria-expanded"]).toBe(true);
  expect(part()["children"]).toBe("the card");
  // its part goes back up into it
  const grown = part()["grown"] as Grown;
  grown.leave.current = () => grown.set(null);
  tap();
  expect(part).toThrow();
});
