/**
 * «A tap elsewhere shuts it»: one for every piece that opens in place (a choice's list, a fact's
 * row, a step, a held tile's frame; his W-220: one, not a copy a piece). `onAway` runs on a press
 * that lands outside `box`; `keeps` names what, though outside, belongs to it.
 */
import { useEffect, useRef, type RefObject } from "react";

export function useAway(
  box: RefObject<Element | null>,
  onAway: (() => void) | undefined,
  keeps?: (target: Element) => boolean,
) {
  const last = useRef({ onAway, keeps });
  last.current = { onAway, keeps };
  const on = !!onAway;
  useEffect(() => {
    if (!on) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element;
      if (last.current.keeps?.(t)) return;
      if (box.current && !box.current.contains(t)) last.current.onAway?.();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [box, on]);
}
