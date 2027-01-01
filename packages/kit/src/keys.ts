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
 *   undoes the one before it; a deletion for good has no key at all. One that did not reach the
 *   server is still there too: spent only when it worked, or was refused.
 */
import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeys } from "react";
import { holdReset } from "./hold";
import { whyNot } from "./saving";
import { WORDS } from "./words";

/** Being typed in: its letters, its arrows and its own Ctrl+Z are the field's. */
export const inField = (t: EventTarget | null) =>
  !!(t as Element | null)?.closest?.("input, textarea, select, [contenteditable]");

/** The page's undos, the newest last. */
const undos: (() => unknown)[] = [];
/** The ones sent and not answered yet: never sent twice. */
const running = new Set<() => unknown>();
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
  const last = undos.findLast((u) => !running.has(u));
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
/** An undo not done, and why, in words; `again`: the same one, still to be asked. */
type Undone = (why: string, again: Undo | undefined) => void;

/** `undos` without this one. */
function drop(undo: Undo) {
  const at = undos.indexOf(undo);
  if (at >= 0) undos.splice(at, 1);
}

/**
 * The act just done: its undo, made to work once; an act with none leaves nothing to undo.
 * `undone` is told when it was not done: lost on the way, it can be asked again; refused (what it
 * puts back changed since), it is spent, or it would be refused for ever.
 */
export function keepUndo(run: Undo | undefined, undone?: Undone): Undo | undefined {
  if (!run) {
    undos.length = 0;
    return undefined;
  }
  const undo = async () => {
    if (running.has(undo) || !undos.includes(undo)) return;
    running.add(undo);
    try {
      const why = whyNot(await run(), WORDS.undone);
      drop(undo);
      if (why !== null) undone?.(why, undefined);
    } catch {
      undone?.(WORDS.form.unanswered, undos.includes(undo) ? undo : undefined);
    } finally {
      running.delete(undo);
    }
  };
  undos.push(undo);
  if (undos.length > KEPT) undos.shift();
  return undo;
}

/**
 * A page's undos: `keep(run)` answers the same undo made to work once, by its «Annulla» or by
 * Ctrl+Z, whichever comes first (`keepUndo`). They go with the page that made them.
 */
export function useUndos() {
  const own = useRef(new Set<Undo>());
  useEffect(() => () => own.current.forEach(drop), []);
  return useCallback((run: Undo | undefined, undone?: Undone) => {
    const undo = keepUndo(run, undone);
    if (undo) own.current.add(undo);
    return undo;
  }, []);
}

/** What a line's keys run: the functions its slide and its «Su» and «Giù» run; none, no key. */
type LineKeys = {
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
