"use client";
/**
 * The lists the phone holds (ADR-0066, DT-62; his W-185): a page hands a big list (the add's
 * things) as its mark and, only when this phone lacks them, its pieces. What came once stays in
 * this page's memory — never stored on the device (DT-60) — and a cookie of marks tells the
 * server what is held, so a tap's answer brings a list's mark alone. A mark this phone does not
 * hold (another tab changed the cookie, a list that left the memory) loads the page again: a page
 * load is always answered whole.
 */
import { useEffect } from "react";
import { HELD_COOKIE } from "./held-name";

/** A list as it travels: `m` alone when the phone holds it; else its pieces' marks and the new ones. */
export type Held<T> = { m: string; ms?: string[]; add?: Record<string, T> };

/** Lists kept in memory; the cookie names the newest. */
const KEEP = 64;
const TOLD = 16;

export type HeldStore = {
  /** The list, from what came and what is held; null: this phone lacks a piece of it. */
  take: <T>(h: Held<T>) => readonly T[] | null;
  /** The newest lists' marks, as the cookie's text. */
  told: () => string;
};

export function heldStore(keep = KEEP, told = TOLD): HeldStore {
  const lists = new Map<string, readonly unknown[]>();
  const pieces = new Map<string, unknown>();
  const marks = new Map<string, readonly string[]>();
  const trim = () => {
    if (lists.size <= keep) return;
    for (const k of lists.keys()) {
      if (lists.size <= keep) break;
      lists.delete(k);
      marks.delete(k);
    }
    const used = new Set<string>();
    for (const ms of marks.values()) for (const k of ms) used.add(k);
    for (const k of pieces.keys()) if (!used.has(k)) pieces.delete(k);
  };
  return {
    take<T>(h: Held<T>) {
      const had = lists.get(h.m);
      if (had) return had as readonly T[];
      if (!h.ms) return null;
      for (const [k, v] of Object.entries(h.add ?? {}))
        if (!pieces.has(k)) pieces.set(k, v);
      const out: T[] = [];
      for (const k of h.ms) {
        if (!pieces.has(k)) return null;
        out.push(pieces.get(k) as T);
      }
      lists.set(h.m, out);
      marks.set(h.m, h.ms);
      trim();
      return out;
    },
    told: () => [...lists.keys()].slice(-told).join("."),
  };
}

const NONE: readonly never[] = [];
/** No list at all: a piece drawn without one. */
export const NO_HELD: Held<never> = { m: "" };
let store: HeldStore | null = null;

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

/** A held list as its pieces. On the server (a page load) it is always whole. */
export function useHeld<T>(h: Held<T>): readonly T[] {
  const onPhone = typeof document !== "undefined";
  let list: readonly T[] | null;
  if (h.m === "") list = NONE;
  else if (onPhone) {
    store ??= heldStore();
    list = store.take(h);
  } else list = h.ms && h.add ? h.ms.map((k) => h.add![k] as T) : null;
  // after every draw, not only a new list: another tab may have rewritten or cleared the cookie
  useEffect(() => {
    if (list === null) {
      // not held: the cookie no longer says so, and a page load brings everything
      tell("");
      location.reload();
      return;
    }
    const now = (store ??= heldStore()).told();
    if (told() !== now) tell(now);
  });
  return list ?? NONE;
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

/**
 * Mounted once for every page, also those with no held list: he leaves Oggi by a move, then
 * reloads a page that holds none, and only this clears the cookie (DT-62).
 */
export function HeldKeep(): null {
  useEffect(watchHeld, []);
  return null;
}
