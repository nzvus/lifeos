/**
 * A long press (his §241 (e), «yc» 23 Nov: «tengo premuto e il contorno della tile fa una
 * animazione di chiusura»): a tap keeps its job (open, pick), a hold edits. While the finger
 * stays, `holding` is on and the tile fills like a bar in its family's tone (his §251, was an
 * outline closing round; `.k-hold.holding`, kit.css); at HOLD_MS `onHold` runs. A finger that
 * moves (a scroll) cancels it.
 *
 * One long press for the whole app (Q-582 (a), his W-216; as React Aria's `useLongPress`):
 * - **one clock**, ours. A phone's own long press (its `contextmenu`, about 600 ms on his S22,
 *   after ours) is only silenced while a finger is down, never a second trigger; with a mouse or
 *   the keyboard's menu key `contextmenu` still runs the hold.
 * - **once a hold has acted, nothing more acts** until the finger has lifted and touched again:
 *   not the lift's click (it would do the tap's job), not its mouse-down (it would take the focus
 *   off a field the hold opened). This is kept here, outside the piece, on the document: what the
 *   hold opens is often drawn where the finger still is, and a piece drawn anew has no memory.
 */
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** Android's own long-press time (`ViewConfiguration`); his taps end by 151 ms, his holds start
 *  at 350 (160 presses on his S22, Q-584 (a)). The tile's fill in kit.css runs in the same time. */
export const HOLD_MS = 400;
/** How far the finger may drift before it is a scroll, not a hold. */
const SLOP = 8;

/** A finger is (or was last) down on a held piece: the phone's own long press is silenced. */
let touching = false;
/** A hold has acted and the finger has not yet touched again. */
let held = false;
/** The finger of a hold that acted is still down. */
let down = false;
/** Which hold: each one that acts takes the next number. */
let seq = 0;
let wired = false;

const swallow = (e: Event) => {
  e.preventDefault();
  e.stopPropagation();
};

/** The document's listeners, once: they outlive any piece. */
function wire() {
  if (wired) return;
  wired = true;
  const lifted = () => {
    down = false;
  };
  const fresh = () => {
    touching = false;
    held = false;
    down = false;
  };
  // a new touch, or a key, ends the last press: registered first, so a piece's own
  // pointerdown (React's, at the root) marks the new press after this has cleared the old
  document.addEventListener("pointerdown", fresh, true);
  document.addEventListener("keydown", fresh, true);
  document.addEventListener("pointerup", lifted, true);
  document.addEventListener("pointercancel", lifted, true);
  document.addEventListener("click", (e) => held && swallow(e), true);
  document.addEventListener("mousedown", (e) => held && e.preventDefault(), true);
  document.addEventListener("contextmenu", (e) => (touching || held) && swallow(e), true);
}

/** A press lands on a held piece. */
export function holdPress(e: { pointerType?: string }) {
  wire();
  touching = e.pointerType === "touch" || e.pointerType === "pen";
}

/** A hold acts: from now the lift does nothing, wherever it lands. */
export function holdActed() {
  wire();
  held = true;
  down = true;
  seq += 1;
  navigator.vibrate?.(10);
}

/**
 * The finger of a hold that acted is still down. A field the hold opened must not take a lost
 * focus for «leaving» then: just before its own long press a phone moves the focus to what is
 * under the finger (his S22, 6 of 6 on a brand: blur 55 ms after the field opened, no event to
 * stop), and the field would save and shut under a finger that never left.
 */
export const holdDown = () => down;

/**
 * Which hold has its finger still down, 0 when none. A field keeps the number it was opened
 * under: only that hold's field takes a lost focus back. With a field already typed in and
 * another piece held, each took the focus from the other until the lift (his S22, fourth try,
 * #15: ten times in 90 ms).
 */
export const holdOf = () => (down ? seq : 0);

/** For a test: the module as at load. */
export function holdReset() {
  touching = false;
  held = false;
  down = false;
}

export function useHold(onHold: (() => void) | undefined) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    from.current = null;
    setHolding(false);
  };
  useEffect(() => stop, []);
  const fire = () => {
    stop();
    holdActed();
    onHold?.();
  };
  if (!onHold) return { holding: false, handlers: {} };
  return {
    holding,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        holdPress(e);
        from.current = { x: e.clientX, y: e.clientY };
        setHolding(true);
        timer.current = setTimeout(fire, HOLD_MS);
      },
      onPointerMove: (e: PointerEvent) => {
        const f = from.current;
        if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > SLOP) stop();
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      // only a mouse's right click or the keyboard's menu key gets here: a finger's is silenced
      onContextMenu: (e: MouseEvent) => {
        e.preventDefault();
        fire();
      },
    },
  };
}
