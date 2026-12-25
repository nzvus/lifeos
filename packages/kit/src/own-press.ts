/**
 * A key that acts only on a press begun on it (PAT-13): a short drag begun beside it that lifts
 * over it is a tap there for the browser — a finger that slid 14 px off «Sera» saved the repeat.
 * `begun` is told each press of what stands around the key, `onPointerDown` the key's own; a click
 * by a finger that landed elsewhere is not its own. A click of the keyboard always is.
 */
import { useRef } from "react";

export function useOwnPress() {
  const other = useRef<number | null>(null);
  return {
    begun: (e: { pointerId: number }) => void (other.current = e.pointerId),
    onPointerDown: () => void (other.current = null),
    own: (e: { nativeEvent: object }) =>
      other.current === null ||
      (e.nativeEvent as { pointerId?: number }).pointerId !== other.current,
  };
}
