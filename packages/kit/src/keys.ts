"use client";
/**
 * The keyboard's twins of the gestures (W-258 step 7, PAT-13), the kit's one place for them. They
 * act on what has the focus, never while a field is typed in, and each one runs what its gesture
 * runs, so the verb and its «Annulla» are the same:
 *
 * - **F2** is the hold: the piece gets the event a right click gives it (`hold.ts`).
 * - **Del** is a line's slide to the left, its «Togli»; **Alt ↑ ↓** its «Su» and «Giù» (`lineKeys`).
 * - **Ctrl+Z** is the last «Annulla» of the page (`useUndos`): once each, the newest first, and
 *   still there when its toast has gone. An act that has none empties the list, so the key never
 *   undoes the one before it; a deletion for good has no key at all.
 */
import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeys } from "react";
import { holdReset } from "./hold";

/** Being typed in: its letters, its arrows and its own Ctrl+Z are the field's. */
const inField = (t: EventTarget | null) =>
  !!(t as Element | null)?.closest?.("input, textarea, select, [contenteditable]");

/** The page's undos, the newest last. */
const undos: (() => unknown)[] = [];
/** How many are kept: more than a hand remembers. */
const KEPT = 20;

function pressed(e: KeyboardEvent) {
  if (e.defaultPrevented || e.repeat || inField(e.target)) return;
  const plain = !e.shiftKey && !e.altKey;
  if (e.key === "F2" && plain && !e.ctrlKey && !e.metaKey) {
    // no finger is down: the field it opens is left as any field is
    holdReset();
    const ask = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    if (!e.target?.dispatchEvent(ask)) e.preventDefault();
    holdReset();
  }
  if (e.key.toLowerCase() === "z" && plain && (e.ctrlKey || e.metaKey)) {
    if (undoLast()) e.preventDefault();
  }
}

/** The newest undo run; false: there is none. */
export function undoLast(): boolean {
  const last = undos.at(-1);
  void last?.();
  return !!last;
}

/** F2 and Ctrl+Z, heard once for every page: mounted by the page shell (like `SidewaysWheel`). */
export function Keys() {
  useEffect(() => {
    document.addEventListener("keydown", pressed);
    return () => document.removeEventListener("keydown", pressed);
  }, []);
  return null;
}

type Undo = () => unknown;

/** `undos` without this one; false: it had gone already. */
function drop(undo: Undo) {
  const at = undos.indexOf(undo);
  if (at >= 0) undos.splice(at, 1);
  return at >= 0;
}

/** The act just done: its undo, made to run once; an act with none leaves nothing to undo. */
export function keepUndo(run: Undo | undefined): Undo | undefined {
  if (!run) {
    undos.length = 0;
    return undefined;
  }
  const undo = () => (drop(undo) ? run() : undefined);
  undos.push(undo);
  if (undos.length > KEPT) undos.shift();
  return undo;
}

/**
 * A page's undos: `keep(run)` answers the same undo made to run once, by its «Annulla» or by
 * Ctrl+Z, whichever comes first. They go with the page that made them.
 */
export function useUndos() {
  const own = useRef(new Set<Undo>());
  useEffect(() => () => own.current.forEach(drop), []);
  return useCallback((run: Undo | undefined) => {
    const undo = keepUndo(run);
    if (undo) own.current.add(undo);
    return undo;
  }, []);
}

/** What a line's keys run: the functions its slide and its «Su» and «Giù» run; none, no key. */
export type LineKeys = {
  off?: (() => void) | undefined;
  up?: (() => void) | undefined;
  down?: (() => void) | undefined;
};

/**
 * A line's `onKeyDown`: the focus is on it or on a key of it. Moved, it keeps the focus even when
 * the key that had it is gone (no «Su» on the first line).
 */
export const lineKeys =
  ({ off, up, down }: LineKeys) =>
  (e: ReactKeys<HTMLElement>) => {
    if (e.defaultPrevented || inField(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!e.altKey) {
      if (e.key !== "Delete" || e.repeat || !off) return;
      e.preventDefault();
      return off();
    }
    const move = e.key === "ArrowUp" ? up : e.key === "ArrowDown" ? down : undefined;
    if (!move) return;
    e.preventDefault();
    const line = e.currentTarget;
    move();
    requestAnimationFrame(() => {
      if (line.isConnected && document.activeElement === document.body)
        line.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    });
  };
