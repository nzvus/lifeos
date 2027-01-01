// What the page does while a part is open, said by a mark on its root (W-273): an `html:has(…)`
// says the same, but the browser then styles the root again at every change of the page.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Grown } from "./grown";
import { useGrowing } from "./growing";

/** The part being drawn, and the ends of its effects. */
const now = vi.hoisted(() => ({ part: null as unknown, ends: [] as unknown[] }));
vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  useRef: (v: unknown) => ({ current: v ?? now.part }),
  useEffect: () => {},
  useLayoutEffect: (run: () => unknown) => void now.ends.push(run()),
}));

let root: Map<string, string>;
let frames: (() => void)[];
const frame = () => frames.splice(0).forEach((f) => f());
const mark = () => root.get("data-grown");

beforeEach(() => {
  root = new Map();
  frames = [];
  vi.stubGlobal("document", {
    documentElement: {
      setAttribute: (k: string, v: string) => root.set(k, v),
      removeAttribute: (k: string) => root.delete(k),
    },
  });
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => frames.push(f));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

/** A part grown by a hand inside `place`: the mark at each scroll, and how it is taken off. */
function grow(place: string) {
  const scrolled: unknown[] = [];
  const el = (more: object) => ({
    style: { setProperty: () => {}, removeProperty: () => {} },
    getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    scrollIntoView: () => scrolled.push(mark()),
    addEventListener: () => {},
    removeEventListener: () => {},
    contains: () => true,
    ...more,
  });
  const tile = el({ parentElement: el({}) });
  now.part = el({ closest: (css: string) => (css === place ? {} : null) });
  now.ends = [];
  const ref = <T>(current: T) => ({ current });
  useGrowing({
    at: ref(tile),
    leave: ref(null),
    byHand: ref(true),
    swapped: ref(true),
  } as unknown as Grown);
  const ends = now.ends;
  const off = () => ends.forEach((end) => typeof end === "function" && end());
  return { scrolled, off };
}

it("marked before its part is scrolled in sight, and till two frames after it is gone", () => {
  const score = grow(".k-voto-grid");
  expect(score.scrolled).toEqual(["voto", "voto"]);
  score.off();
  frame();
  expect(mark()).toBe("voto");
  frame();
  expect(mark()).toBeUndefined();
});

it("one of two gone leaves the other's mark; a place with no word has none", () => {
  const [one, two, plain] = [
    grow(".k-voto-grid"),
    grow(".k-voto-grid"),
    grow(".k-facts"),
  ];
  const settled = () => (frame(), frame(), mark());
  one.off();
  expect(settled()).toBe("voto");
  two.off();
  expect(settled()).toBeUndefined();
  plain.off();
  expect(settled()).toBeUndefined();
});

it("no rule of the stylesheet asks the root what it holds", () => {
  const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8");
  expect(css.match(/(html|:root)[^\s{},]*:has\(/g)).toBeNull();
  expect(css).toContain('html[data-grown~="voto"]');
});
