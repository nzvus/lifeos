/**
 * A long press (his §241 (e), «yc» 23 Nov: «tengo premuto e il contorno della tile fa una
 * animazione di chiusura»): a tap keeps its job (open, pick), a hold edits. While the finger
 * stays, `holding` is on and the tile fills like a bar in its family's tone (his §251, was an
 * outline closing round; `.k-hold.holding`, kit.css); at
 * HOLD_MS `onHold` runs and the click that follows is swallowed. A finger that moves (a scroll)
 * cancels it. `contextmenu` runs it too: a right click, the keyboard's menu key, and Android's
 * own long press, whose menu it stops.
 */
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

export const HOLD_MS = 500;
/** How far the finger may drift before it is a scroll, not a hold. */
const SLOP = 8;

export function useHold(onHold: (() => void) | undefined) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    from.current = null;
    setHolding(false);
  };
  useEffect(() => stop, []);
  const fire = () => {
    stop();
    held.current = true;
    navigator.vibrate?.(10);
    onHold?.();
  };
  if (!onHold) return { holding: false, handlers: {} };
  return {
    holding,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        held.current = false;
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
      onContextMenu: (e: MouseEvent) => {
        e.preventDefault();
        if (!held.current) fire();
      },
      onClickCapture: (e: MouseEvent) => {
        if (!held.current) return;
        held.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}
