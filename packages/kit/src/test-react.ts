/**
 * A small React for the tests of how a piece is left (no DOM in node): state by its place, layout
 * effects run at once and cleared by `leave` (the piece taken off the page), and a page that hears
 * `beforeunload`, `pagehide`, `visibilitychange`. The piece's own handlers are called from the
 * tree it draws. Used with `vi.mock("react", …)`.
 */
type Slot = {
  v: unknown;
  set?: (n: unknown) => void;
  deps?: readonly unknown[] | undefined;
  end?: unknown;
};
let slots: Slot[] = [];
let at = 0;
/** Drawn by `onPage`. */
let inPage = false;
const slot = (init: () => unknown): Slot => (slots[at++] ??= { v: init() });
const call = (f: unknown) => (typeof f === "function" ? (f as () => unknown)() : f);

const useState = (init: unknown) => {
  const s = slot(() => call(init));
  const set = (n: unknown) =>
    void (s.v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n);
  // on a page one for good, as React's; alone (`draw`) one a drawing
  if (inPage) s.set ??= set;
  return [s.v, s.set ?? set];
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
  useCallback: (f: unknown, deps?: readonly unknown[]) => {
    const s = slot(() => f);
    if (!deps?.every((d, i) => Object.is(d, s.deps?.[i]))) s.v = f;
    s.deps = deps;
    return s.v;
  },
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
export type El = { type: unknown; key: string | null; props: Props };
type Context = { _currentValue: unknown };
const isContext = (t: unknown): t is Context =>
  !!t && typeof t === "object" && "_currentValue" in t;

/**
 * A whole tree on the page, each piece in it drawn too, its state its own by its place and key:
 * one that goes is taken off, one that comes starts anew. `draw` answers every element, in order.
 */
export function onPage(root: () => unknown) {
  const held = new Map<string, Slot[]>();
  const off = (all: Slot[] | undefined) => {
    for (const s of all ?? []) call(s.end);
  };
  const once = () => {
    const seen = new Set<string>();
    const out: El[] = [];
    const walk = (n: unknown, place: string): void => {
      if (Array.isArray(n))
        return n.forEach((x, i) =>
          walk(x, place + "/" + ((x as El | null)?.key ?? "#" + i)),
        );
      const e = n as El | null;
      if (!e || typeof e !== "object" || !e.props) return;
      out.push(e);
      const { type: t, props } = e;
      const piece = (
        typeof t === "function" ? t : (t as { render?: unknown })?.render
      ) as ((p: Props) => unknown) | undefined;
      if (piece) {
        const id = place + ":" + piece.name + ":" + (e.key ?? "");
        seen.add(id);
        const was = [slots, at] as const;
        [slots, at, inPage] = [held.get(id) ?? [], 0, true];
        const drawn = piece(props);
        held.set(id, slots);
        [slots, at, inPage] = [...was, false];
        return walk(drawn, id);
      }
      if (!isContext(t)) return walk(props["children"], place + ">" + String(t));
      const was = t._currentValue;
      t._currentValue = props["value"];
      walk(props["children"], place + ">c");
      t._currentValue = was;
    };
    walk(root(), "");
    for (const [id, all] of held)
      if (!seen.has(id)) {
        held.delete(id);
        off(all);
      }
    return out;
  };
  return {
    // again until it stands still: its effects, then what they set
    draw: () => (once(), once(), once()),
    leave: () => {
      for (const all of held.values()) off(all);
      held.clear();
    },
  };
}
/** Every element of a drawn tree, in order; the pieces in it not drawn. */
export function all(tree: unknown): El[] {
  if (Array.isArray(tree)) return tree.flatMap(all);
  if (!tree || typeof tree !== "object" || !("props" in tree)) return [];
  const el = tree as El;
  return [el, ...all(el.props["children"])];
}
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
