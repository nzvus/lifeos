/**
 * Toast (PAT-74, PAT-21): one at a time above the NavBar, 5 s, its only action «Annulla».
 * Pure state: each toast has its own number, so the timer of an old toast never closes a new
 * one (the copies of 6 Nov shared one timer ref), and «Annulla» runs at most once.
 */
export const TOAST_MS = 5000;

export type ToastData = { n: number; text: string; undoable: boolean };
type ToastState = { current: ToastData | null };
type ToastEvent =
  | { type: "show"; n: number; text: string; undoable: boolean }
  | { type: "expire"; n: number }
  | { type: "undo"; n: number };

export const TOAST_START: ToastState = { current: null };

export function toastReducer(s: ToastState, e: ToastEvent): ToastState {
  if (e.type === "show")
    return { current: { n: e.n, text: e.text, undoable: e.undoable } };
  // A stale timer or a second tap on «Annulla» changes nothing.
  if (s.current?.n !== e.n) return s;
  return { current: null };
}

type Span = { top: number; bottom: number };

/**
 * How far a toast rises from its place so that it covers none of `pieces` (W-266), px: `gap` over
 * the one it would stand on, over the next too when that one is in the way there. 0 when nothing
 * is under it, and when there is no room above: it is never off the screen.
 */
export function liftOver(toast: Span, pieces: readonly Span[], gap: number): number {
  let up = 0;
  // from the foot up: over one, only a higher one can be in the way
  for (const p of [...pieces].sort((a, b) => b.bottom - a.bottom))
    if (p.top < toast.bottom - up && p.bottom > toast.top - up)
      up = toast.bottom - p.top + gap;
  return toast.top - up < 0 ? 0 : up;
}
