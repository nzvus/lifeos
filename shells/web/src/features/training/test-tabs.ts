// A small React for the gym's tests: state by its place, effects after each draw, drawn until
// nothing moves. `vi.mock("react", …)` puts `fake.react` in the screen's place of the real one; a
// second one (`make`) is a second tab: the hooks are those of the one being drawn.
type Hooks = Record<string, (...a: never[]) => unknown>;
let drawn: Hooks;
export const make = () => {
  type Slot = { v?: unknown; deps?: unknown[] | undefined; off?: unknown };
  let slots: Slot[] = [];
  let at = 0;
  let after: (() => void)[] = [];
  let moved = false;
  const slot = (init: () => Slot) => (slots[at++] ??= init());
  const useState = (init: unknown) => {
    const s = slot(() => ({ v: typeof init === "function" ? init() : init }));
    const set = (n: unknown) => {
      const v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n;
      if (!Object.is(v, s.v)) moved = true;
      s.v = v;
    };
    return [s.v, set];
  };
  const useEffect = (run: () => unknown, deps?: unknown[]) => {
    const s = slot(() => ({}));
    const same = s.deps && deps?.every((d, i) => Object.is(d, s.deps![i]));
    if (same) return;
    s.deps = deps;
    after.push(() => {
      if (typeof s.off === "function") s.off();
      s.off = run();
    });
  };
  const hooks: Hooks = {
    useState,
    useReducer: (r: (s: unknown, e: unknown) => unknown, init: unknown) => {
      const [v, set] = useState(init) as [unknown, (f: (s: unknown) => unknown) => void];
      return [v, (e: unknown) => set((s) => r(s, e))];
    },
    useRef: (v: unknown) => slot(() => ({ v: { current: v } })).v,
    useCallback: (f: unknown) => f,
    useMemo: (f: () => unknown) => f(),
    useContext: (c: { _currentValue: unknown }) => c._currentValue,
    useEffect,
    useLayoutEffect: () => {},
  };
  return {
    react: Object.fromEntries(
      Object.keys(hooks).map((k) => [k, (...a: never[]) => drawn[k]!(...a)]),
    ),
    /** Drawn until nothing moves, its effects run. */
    draw<T>(f: () => T): T {
      for (let n = 0; ; n++) {
        at = 0;
        moved = false;
        drawn = hooks;
        const tree = f();
        const run = after;
        after = [];
        run.forEach((r) => r());
        if (!moved || n > 9) return tree;
      }
    },
    leave() {
      for (const s of slots) if (typeof s.off === "function") s.off();
      slots = [];
    },
  };
};

export const fake = make();
