/**
 * A long press (his §241 (e), «yc» 23 Nov: «tengo premuto e il contorno della tile fa una
 * animazione di chiusura»): a tap keeps its job (open, pick), a hold edits. While the finger
 * stays the tile fills like a bar in its family's tone (his §251, was an outline closing round;
 * `press-mark.ts`, the same for every held piece); at HOLD_MS `onHold` runs. A finger that
 * moves (a scroll) cancels it, by how far it went and never by leaving the piece: a mouse that
 * drifts off a small one still holds it (W-251, W-258's «still»).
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
import { useEffect, useRef } from "react";
import { markPress, tileOf, unmark } from "./press-mark";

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
/** The tile whose hold has acted, its finger still down. */
let lit: Element | null = null;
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
    if (lit?.getAttribute("data-press") === "held") unmark(lit);
    lit = null;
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

/** No press in hand, as at load: what a key does is no finger's (`keys.ts`), and for a test. */
export function holdReset() {
  touching = false;
  held = false;
  down = false;
}

/** What a press says of itself, React's event or a test's. */
type Press = {
  button?: number;
  pointerType?: string;
  clientX: number;
  clientY: number;
  currentTarget?: EventTarget | null;
};

/**
 * One press followed to its end, for every held piece: `act` runs once it has been still for
 * HOLD_MS; a drift past SLOP, the lift or a cancel ends it before, wherever the pointer is by
 * then (a mouse sends its moves to what is under it, so they are heard on the document). `over`
 * hears the end, either way. Answers what stops it.
 */
export function followPress(from: Press, act: () => void, over?: () => void) {
  const moved = (e: Event) => {
    const { clientX, clientY } = e as globalThis.PointerEvent;
    if (Math.hypot(clientX - from.clientX, clientY - from.clientY) > SLOP) stop();
  };
  const ends = ["pointerup", "pointercancel"];
  const stop = () => {
    clearTimeout(clock);
    document.removeEventListener("pointermove", moved, true);
    for (const t of ends) document.removeEventListener(t, stop, true);
    over?.();
  };
  const clock = setTimeout(() => {
    stop();
    act();
  }, HOLD_MS);
  document.addEventListener("pointermove", moved, true);
  for (const t of ends) document.addEventListener(t, stop, true);
  return stop;
}

export type HoldHandlers = {
  onPointerDown?: (e: Press) => void;
  onContextMenu?: (e: { preventDefault: () => void }) => void;
};

/** Of a piece with several parts, the one a press is for. */
export type PartOf = (held: Element, x: number) => Element | null;

/** The tile a press marks; one already open is left as it is. */
function markOf(e: Press, part?: PartOf) {
  const el = e.currentTarget;
  if (typeof Element === "undefined" || !(el instanceof Element)) return null;
  const tile = part?.(el, e.clientX) ?? tileOf(el);
  return tile.getAttribute("data-press") === "open" ? null : tile;
}

/**
 * The handlers of a held piece, the same for all: the left button or a finger still for HOLD_MS,
 * a mouse's right click and the keyboard's menu key at once (W-258: both are a hold). `act` null:
 * a hold has nothing to do here, and its lift is no tap (the piece's tap would do another job).
 */
export function holdHandlers(
  act: (() => void) | null,
  stopRef: { current: (() => void) | null },
  part?: PartOf,
): HoldHandlers {
  return {
    onPointerDown: (e: Press) => {
      stopRef.current?.();
      if (e.button) return;
      holdPress(e);
      // nothing to change: nothing lights
      const tile = act && markOf(e, part);
      if (tile) markPress(tile, "down");
      stopRef.current = followPress(
        e,
        () => {
          if (!act) return void (held = true);
          if (tile) markPress((lit = tile), "held");
          holdActed();
          act();
        },
        () => {
          stopRef.current = null;
          if (tile) unmark(tile);
        },
      );
    },
    ...(act
      ? {
          // only a mouse's right click or the keyboard's menu key gets here: a finger's is silenced
          onContextMenu: (e: { preventDefault: () => void }) => {
            e.preventDefault();
            stopRef.current?.();
            holdActed();
            act();
          },
        }
      : {}),
  };
}

/** A piece's hold; none: no handlers; null: its hold does nothing, not even its tap's job. */
export function useHold(
  onHold: (() => void) | null | undefined,
  part?: PartOf,
): HoldHandlers {
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return onHold === undefined ? {} : holdHandlers(onHold, stop, part);
}
