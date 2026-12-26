"use client";
/**
 * The lists the phone holds (ADR-0066, DT-62; his W-185): a page hands a big list (the add's
 * things) as its mark and, only when this phone lacks them, its pieces. What came once stays in
 * this page's memory — never stored on the device (DT-60) — and a cookie of marks tells the
 * server what is held, so a tap's answer brings a list's mark alone. A mark this phone does not
 * hold (another tab changed the cookie, a list that left the memory) loads the page again: a page
 * load is always answered whole. The page is never drawn from the missing list (W-236): `useHeld`
 * throws, and `HeldKeep`, around every page, shows the wait and loads.
 */
import {
  Component,
  createElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { HELD_COOKIE } from "./held-name";

/** A list as it travels: `m` alone when the phone holds it; else its pieces' marks (`ms`, or `as`: a
 * held list's with one stretch replaced) and the new ones. */
export type Held<T> = {
  m: string;
  ms?: string[];
  as?: Stretch;
  add?: Record<string, T>;
  by?: Record<string, Differs>;
  /** The list itself, made on this phone (`heldHere`): nothing travelled, nothing to keep. */
  here?: readonly T[];
};

/** Of the held list `of`, `out` marks from `at` on are `put` (`core/held.ts`). */
type Stretch = Record<"at" | "out", number> & { of: string; put: string[] };
/** A big piece that is the held one `of`, but for `to`. */
type Differs = { of: string; to: Change };
/** The fields to `set`, those changed inside (`in`) and gone (`out`); a list's new length `n`. */
type Change = Partial<{
  n: number;
  out: string[];
  in: { [field: string]: Change };
  set: object;
}>;

/** The value `to` makes out of `old`, which stays as it is: what did not change is shared. */
export function changed(old: unknown, to: Change): unknown {
  const was = old as Record<string, unknown>;
  const v = (Array.isArray(old) ? [...old] : { ...was }) as Record<string, unknown>;
  for (const k of to.out ?? []) delete v[k];
  if (to.n !== undefined) (v as unknown as unknown[]).length = to.n;
  for (const [k, c] of Object.entries(to.in ?? {})) v[k] = changed(was[k], c);
  return Object.assign(v, to.set);
}

/** A list the phone made itself (the device draws the page, W-237 A2). */
export const heldHere = <T>(list: readonly T[]): Held<T> => ({ m: "", here: list });

/** Lists kept in memory; the cookie names the newest. */
const KEEP = 64;
const TOLD = 16;

type HeldStore = {
  /** The list, from what came and what is held; null: this phone lacks a piece of it. */
  take: <T>(h: Held<T>) => readonly T[] | null;
  /** `mark` was drawn in this place and another list is now: told after the lists in use. */
  past: (mark: string) => void;
  /** The marks of the lists in use, then of the newest past ones, as the cookie's text. */
  told: () => string;
};

export function heldStore(keep = KEEP, told = TOLD): HeldStore {
  const lists = new Map<string, readonly unknown[]>();
  const pieces = new Map<string, unknown>();
  const marks = new Map<string, readonly string[]>();
  // the lists another took the place of: a gym set makes three, and six sets pushed out Oggi's
  const gone = new Set<string>();
  const trim = () => {
    if (lists.size <= keep) return;
    // the past ones first: a long session's lists never push out a page's
    for (const k of [...gone, ...lists.keys()]) {
      if (lists.size <= keep) break;
      lists.delete(k);
      marks.delete(k);
      gone.delete(k);
    }
    const used = new Set<string>();
    for (const ms of marks.values()) for (const k of ms) used.add(k);
    for (const k of pieces.keys()) if (!used.has(k)) pieces.delete(k);
  };
  return {
    take<T>(h: Held<T>) {
      gone.delete(h.m);
      const had = lists.get(h.m);
      if (had) return had as readonly T[];
      const like = h.as && marks.get(h.as.of);
      const ms = like ? like.toSpliced(h.as!.at, h.as!.out, ...h.as!.put) : h.ms;
      if (!ms) return null;
      for (const [k, v] of Object.entries(h.add ?? {}))
        if (!pieces.has(k)) pieces.set(k, v);
      for (const [k, c] of Object.entries(h.by ?? {}))
        if (!pieces.has(k) && pieces.has(c.of))
          pieces.set(k, changed(pieces.get(c.of), c.to));
      const out: T[] = [];
      for (const k of ms) {
        if (!pieces.has(k)) return null;
        out.push(pieces.get(k) as T);
      }
      lists.set(h.m, out);
      marks.set(h.m, ms);
      trim();
      return out;
    },
    past: (mark) => void (lists.has(mark) && gone.add(mark)),
    told: () => {
      const all = [...lists.keys()];
      return [...all.filter((k) => gone.has(k)), ...all.filter((k) => !gone.has(k))]
        .slice(-told)
        .join(".");
    },
  };
}

const NONE: readonly never[] = [];
/** No list at all: a piece drawn without one. */
export const NO_HELD: Held<never> = { m: "" };
let store: HeldStore | null = null;
/** Whether this page load has drawn a held list yet. */
let drawn = false;

const tell = (text: string) => {
  document.cookie =
    `${HELD_COOKIE}=${text}; path=/; SameSite=Lax` +
    (location.protocol === "https:" ? "; Secure" : "") +
    (text ? "" : "; max-age=0");
};
const told = () =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(HELD_COOKIE + "="))
    ?.slice(HELD_COOKIE.length + 1) ?? "";

/** Thrown by a piece whose list this phone lacks: `HeldKeep` loads the page again. */
export class HeldLost extends Error {
  constructor() {
    super("a held list is not on this phone");
    this.name = "HeldLost";
  }
}

/** A held list as its pieces, never less: not held, the page is loaded again (`HeldKeep`). */
export function useHeld<T>(h: Held<T>): readonly T[] {
  const onPhone = typeof document !== "undefined";
  let list: readonly T[] | null;
  if (h.m === "") list = h.here ?? NONE;
  else if (onPhone) {
    store ??= heldStore();
    list = store.take(h);
  } else list = h.ms && h.add ? h.ms.map((k) => h.add![k] as T) : null;
  if (list === null) throw new HeldLost();
  const drawnHere = useRef(h.m);
  // after every draw, not only a new list: another tab may have rewritten or cleared the cookie
  useEffect(() => {
    if (!drawn) {
      // a page drawn with its lists: the loads that brought it are no longer in a row
      drawn = true;
      sessionStorage.removeItem(AGAIN_KEY);
    }
    store ??= heldStore();
    if (drawnHere.current !== h.m) store.past(drawnHere.current);
    drawnHere.current = h.m;
    const now = store.told();
    if (told() !== now) tell(now);
  });
  return list;
}

const tellOwn = () => tell((store ??= heldStore()).told());

/** The cookie follows this page's memory: listens until the returned function is called. */
export function watchHeld(): () => void {
  // the page leaves (a reload, the app shut): its memory goes, so the cookie must not outlive it
  const gone = () => tell("");
  // in view again from another tab, which told its own lists
  const seen = () => {
    if (document.visibilityState === "visible") tellOwn();
  };
  // what a page left behind (a tab killed never says it leaves); the lists drawn told theirs
  tellOwn();
  window.addEventListener("pagehide", gone);
  // shown again from the browser's own keep (back): its memory is still here
  window.addEventListener("pageshow", tellOwn);
  document.addEventListener("visibilitychange", seen);
  return () => {
    window.removeEventListener("pagehide", gone);
    window.removeEventListener("pageshow", tellOwn);
    document.removeEventListener("visibilitychange", seen);
  };
}

/** Loads in a row for a lost list, each this soon after the last, before it stops. */
const AGAIN = 3;
const AGAIN_MS = 10_000;
const AGAIN_KEY = "held-again";

/**
 * Whether a lost list may load the page once more. A page load is whole, so one is enough; were it
 * ever not, the third in a row (none drawn with its lists between) is the last. Kept for the tab: a
 * time and a count, no data (DT-60).
 */
export function loadAgain(
  box: Pick<Storage, "getItem" | "setItem">,
  now: number,
): boolean {
  const [at, n] = (box.getItem(AGAIN_KEY) ?? "").split(" ").map(Number);
  const row = at && now - at < AGAIN_MS ? (n ?? 0) : 0;
  if (row >= AGAIN) return false;
  box.setItem(AGAIN_KEY, `${now} ${row + 1}`);
  return true;
}

/** The wait on screen while the page loads again; drawn, so the address is the page he moved to. */
function Again({ wait }: { wait: ReactNode }): ReactNode {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!loadAgain(sessionStorage, Date.now())) return setOver(true);
    // the cookie no longer says what is not here: the answer is whole by this alone too
    tell("");
    location.reload();
  }, []);
  // no more loads: the page's own error, with its key to try again
  if (over) throw new Error("a page load came without its held lists");
  return wait;
}

type KeepProps = { wait: ReactNode; children: ReactNode };

export class LostHeld extends Component<KeepProps, { lost: boolean }> {
  override state = { lost: false };
  /** Only a lost list is taken here: any other error goes on to who draws it. */
  static getDerivedStateFromError(e: unknown) {
    if (!(e instanceof HeldLost)) throw e;
    return { lost: true };
  }
  override render(): ReactNode {
    return this.state.lost
      ? createElement(Again, { wait: this.props.wait })
      : this.props.children;
  }
}

/**
 * Once around every page. The cookie is kept true also on a page with no held list: he leaves
 * Oggi by a move, then reloads a page that holds none, and only this clears it (DT-62). A page
 * whose list is lost shows `wait`, the look of a page that loads, and is loaded again (W-236).
 */
export function HeldKeep(p: KeepProps): ReactNode {
  useEffect(watchHeld, []);
  return createElement(LostHeld, p);
}
