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
/** When the sign of a hold starts (`press-mark.ts`): of the user's 140 taps on their S22, 136 have
 *  lifted by then (18 Dec), so a tap never flashes. The fill in kit.css takes what is left. */
export const SIGN_MS = 120;
/**
 * Pixels a finger may drift and still be still: up to it a press is a hold, past it a row's swipe
 * or a scroll (`swipe-axis.ts`). One number for both, so a press never does the two (W-216: a
 * finger at rest drifts up to 12 px; at 8 the hold was dropped and its lift did the tap's job).
 */
export const LOCK_PX = 12;
/** A mouse at rest does not drift as a finger does. */
const MOUSE_PX = 8;
const isFinger = (e: { pointerType?: string }) =>
  e.pointerType === "touch" || e.pointerType === "pen";

/** A finger is (or was last) down on a held piece: the phone's own long press is silenced. */
let touching = false;
/** A hold has acted and the finger has not yet touched again. */
let held = false;
/** The press under way is a finger's or a pen's (`useStillTap`). */
export const byFinger = () => touching;
/**
 * The click under way is a hold's lift, no tap. Whoever listens for clicks on the document asks it:
 * what the hold opened may have scrolled the page, so the lift lands on another tile (W-216).
 */
export const heldLift = () => held;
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

/** The finger of a hold that acted has gone. */
function lifted() {
  down = false;
  if (lit?.getAttribute("data-press") === "held") unmark(lit);
  lit = null;
}

/** The document's listeners, once: they outlive any piece. */
function wire() {
  if (wired) return;
  wired = true;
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
  touching = isFinger(e);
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
export type Press = {
  button?: number;
  pointerType?: string;
  clientX: number;
  clientY: number;
  /** When the finger did it, not when the page had time to hear of it. */
  timeStamp?: number;
  currentTarget?: EventTarget | null;
};

/** Gone too far from where it landed to be a press. */
export const drifted = (from: Press, now: { clientX: number; clientY: number }) =>
  Math.hypot(now.clientX - from.clientX, now.clientY - from.clientY) >
  (isFinger(from) ? LOCK_PX : MOUSE_PX);

/**
 * One press followed to its end, for every held piece: `act` runs once it has been still for
 * HOLD_MS; a drift too far, the lift or a cancel ends it before, wherever the pointer is by
 * then (a mouse sends its moves to what is under it, so they are heard on the document). `over`
 * hears the end, either way. A press that drifted too far and stays down past HOLD_MS does
 * nothing, nor its tap's job (W-216). A busy page hears the lift before our clock has run: the
 * finger's own times say it was a hold, and it acts then, `act` given that lift (W-216: in a
 * browser slowed 4 times 7 of 25 such holds did the tap's job). Answers what stops it.
 */
export function followPress(from: Press, act: (lift?: Event) => void, over?: () => void) {
  let gone = false;
  const moved = (e: Event) => {
    if (gone || !drifted(from, e as globalThis.PointerEvent)) return;
    gone = true;
    over?.();
  };
  const ends = ["pointerup", "pointercancel"];
  const stop = () => {
    clearTimeout(clock);
    document.removeEventListener("pointermove", moved, true);
    for (const t of ends) document.removeEventListener(t, end, true);
    if (!gone) over?.();
  };
  const long = (lift?: Event) => {
    stop();
    if (gone) held = true;
    else act(lift);
  };
  const end = (e: Event) => {
    const late =
      e.type === "pointerup" && e.timeStamp - (from.timeStamp ?? NaN) >= HOLD_MS;
    if (!late) return stop();
    long(e);
    lifted();
  };
  const clock = setTimeout(() => long(), HOLD_MS);
  document.addEventListener("pointermove", moved, true);
  for (const t of ends) document.addEventListener(t, end, true);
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
      // nothing to change: nothing lights; a tap is over before the sign starts
      const tile = act && markOf(e, part);
      const sign = tile && setTimeout(() => markPress(tile, "down"), SIGN_MS);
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
          if (sign) clearTimeout(sign);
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
