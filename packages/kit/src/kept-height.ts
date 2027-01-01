/**
 * useKeptHeight — a piece that takes the room left on its screen keeps the height it had while
 * `held`: what opens under it would squeeze it, and the key just tapped would jump (PAT-115; the
 * cube on a session's page).
 */
import { useLayoutEffect, useRef } from "react";

export function useKeptHeight(held: boolean) {
  const self = useRef<HTMLDivElement>(null);
  const rest = useRef(0);
  useLayoutEffect(() => {
    const e = self.current;
    if (!e) return;
    e.style.flex = held ? "0 0 " + rest.current + "px" : "";
    if (!held) rest.current = e.offsetHeight;
  });
  return self;
}
