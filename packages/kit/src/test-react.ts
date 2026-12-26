/**
 * A small React for the tests of how a piece is left (no DOM in node): state by its place, layout
 * effects run at once and cleared by `leave` (the piece taken off the page), and a page that hears
 * `beforeunload`, `pagehide`, `visibilitychange`. The piece's own handlers are called from the
 * tree it draws. Used with `vi.mock("react", …)`.
 */
type Slot = { v: unknown; deps?: readonly unknown[] | undefined; end?: unknown };
let slots: Slot[] = [];
let at = 0;
const slot = (init: () => unknown): Slot => (slots[at++] ??= { v: init() });
const call = (f: unknown) => (typeof f === "function" ? (f as () => unknown)() : f);

const useState = (init: unknown) => {
  const s = slot(() => call(init));
  const set = (n: unknown) =>
    void (s.v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n);
  return [s.v, set];
};
const useLayoutEffect = (run: () => unknown, deps?: readonly unknown[]) => {
  const s = slot(() => null);
  if (s.deps && deps?.every((d, i) => Object.is(d, s.deps![i]))) return;
  call(s.end);
  s.deps = deps;
  s.end = run();
};

export const react = {
  useState,
  useReducer: (r: (s: unknown, e: unknown) => unknown, init: unknown) => {
    const s = slot(() => init);
    return [s.v, (e: unknown) => void (s.v = r(s.v, e))];
  },
  useRef: (v: unknown) => slot(() => ({ current: v })).v,
  useCallback: (f: unknown) => f,
  useMemo: (f: () => unknown) => f(),
  useContext: (c: { _currentValue: unknown }) => c._currentValue,
  useSyncExternalStore: (_: unknown, now: () => unknown) => now(),
  useTransition: () => [false, (run: () => unknown) => void run()],
  useEffect: useLayoutEffect,
  useLayoutEffect,
};

/** The piece drawn again, its state kept. */
export const draw = <T>(piece: () => T): T => ((at = 0), piece());

/** The piece taken off the page. */
export function leave() {
  const gone = slots;
  slots = [];
  for (const s of gone) call(s.end);
}

type Props = Record<string, unknown>;
/** The first props of a drawn tree that `is` picks. */
export function find(tree: unknown, is: (p: Props) => boolean): Props {
  const seen: unknown[] = [tree];
  while (seen.length) {
    const n = seen.shift();
    if (Array.isArray(n)) seen.push(...n);
    else if (n && typeof n === "object" && "props" in n) {
      const p = n.props as Props;
      if (is(p)) return p;
      seen.push(p["children"]);
    }
  }
  throw new Error("not drawn");
}

/** The page: `window` and `document` in one, for `vi.stubGlobal`. */
export const page = Object.assign(new EventTarget(), {
  visibilityState: "visible",
  cookie: "",
  location: { href: "/oggi" },
  matchMedia: () => ({ matches: false }),
});
const tell = (how: string) => () => void page.dispatchEvent(new Event(how));

/** Every way out that says no blur: what was typed or stepped is saved by the piece itself. */
export const WAYS_OUT: Record<string, () => void> = {
  "the piece taken off (its box shut, a link, back)": leave,
  "a reload": tell("beforeunload"),
  "the page hidden for good": tell("pagehide"),
  "the app put in the background": () => {
    page.visibilityState = "hidden";
    tell("visibilitychange")();
    page.visibilityState = "visible";
  },
};
