"use client";
/**
 * A change that waits for its save (PAT-13: «leaving or Enter saves»): a number still being typed,
 * or one stepped whose taps have not paused yet. One for every piece, so none can drop it: it is
 * saved when its time is up, when the piece says so (`flush`), when the piece is taken off the
 * page, and when the page is left (a reload, another address, the app put in the background).
 * Saved once: what is flushed no longer waits. Only `drop` (Esc) loses it.
 */
import { useLayoutEffect, useRef, useState } from "react";

export type Waits<T> = {
  /** The newest value of `key`: it takes the place of the one that waited. */
  keep: (value: T, key?: string) => void;
  /** Saves now what waits (of `key`; none: all). */
  flush: (key?: string) => void;
  /** What waits (of `key`; none: all) is not saved. */
  drop: (key?: string) => void;
  has: (key?: string) => boolean;
};

/** Everything that waits now, wherever it is. */
const waiting = new Set<() => void>();
/**
 * All that is being typed or stepped, saved: what the page shows is over, its address the same (the
 * day ends while it is open). A layout effect's end says it, before the fields that go.
 */
export const saveTyped = () => [...waiting].forEach((left) => left());

/** `ms`: how long a value waits for a newer one; none: until the piece or the page is left. */
export function waits<T>(save: (value: T, key: string) => void, ms?: number): Waits<T> {
  type Held = { value: T; clock?: ReturnType<typeof setTimeout> | undefined };
  const held = new Map<string, Held>();
  const of = (key?: string) =>
    key === undefined ? [...held.keys()] : held.has(key) ? [key] : [];
  const take = (key: string) => {
    const h = held.get(key)!;
    clearTimeout(h.clock);
    held.delete(key);
    if (held.size === 0) listen(false);
    return h.value;
  };
  const flush = (key?: string) => of(key).forEach((k) => save(take(k), k));
  const left = () => flush();
  const hidden = () => document.visibilityState === "hidden" && flush();
  // `beforeunload` first: a request started there still leaves, one started at `pagehide` may be
  // cut with the page; the phone's app switch says only that it is hidden. Heard only while
  // something waits
  const listen = (on: boolean) => {
    const how = on ? "addEventListener" : "removeEventListener";
    window[how]("beforeunload", left);
    window[how]("pagehide", left);
    document[how]("visibilitychange", hidden);
    waiting[on ? "add" : "delete"](left);
  };
  return {
    keep: (value, key = "") => {
      if (held.size === 0) listen(true);
      clearTimeout(held.get(key)?.clock);
      const clock = ms === undefined ? undefined : setTimeout(() => flush(key), ms);
      held.set(key, { value, clock });
    },
    flush,
    drop: (key) => of(key).forEach(take),
    has: (key) => of(key).length > 0,
  };
}

/** The same for a piece: its latest `save`, and what waits saved when it is taken off the page. */
export function useWaits<T>(
  save: (value: T, key: string) => void,
  ms?: number,
): Waits<T> {
  const last = useRef(save);
  last.current = save;
  const [w] = useState(() => waits<T>((value, key) => last.current(value, key), ms));
  // a layout effect: its end comes before the page's other pieces stop listening (`useEffect`)
  useLayoutEffect(() => () => w.flush(), [w]);
  return w;
}
