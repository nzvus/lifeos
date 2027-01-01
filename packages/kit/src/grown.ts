"use client";
/**
 * A tile that grows where it stands (PAT-13 «One tile, one move»; his 26 Dec: «deve essere
 * semplicemente che tocchi, la stessa si estende, non è che se ne apre un'altra a fianco… queste
 * cose dovrebbero essere comuni per tutti i comportamenti delle tile»). One tap, and the tile keeps
 * its place and its size, its ground running down into a part as wide as its row (`GrownPart`), as
 * a folder's tab does: its neighbours do not move sideways. A tap on it, a tap outside or Esc shuts
 * it. One tile of a row at a time.
 *
 * Here is only which one is grown: this is in every page's first load. How it moves, joins and
 * shuts comes late with its part (`useGrowing`, `inside-late.ts`; W-237).
 */
import {
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type Ref,
  type SetStateAction,
} from "react";
import { loadInside, useInside } from "./inside-late";

/** Which one is grown, kept by the caller: what it lights too. */
export type GrownKept = readonly [
  key: string | null,
  set: Dispatch<SetStateAction<string | null>>,
];

export function useGrown(
  start: string | null = null,
  /** What else a tap showed of the same late pieces (`useInside`). */
  tapped: string | null = null,
  kept?: GrownKept,
  /** Where a tap outside it leaves it open: a shut would move the key under the next tap. */
  spare?: (t: Element) => boolean,
) {
  const inside = useInside(tapped);
  const own = useState(start);
  const [key, set] = kept ?? own;
  /** The tile grown, and how its part goes back up into it (set by the part itself). */
  const at = useRef<HTMLElement | null>(null);
  const leave = useRef<((kept?: Element) => void) | null>(null);
  /** Grown by a hand, not drawn so: it moves, and comes in sight. */
  const byHand = useRef(false);
  /** It took the place of another's part: only what is inside changes, nothing runs down. */
  const swapped = useRef(false);

  const shut = () => leave.current?.();
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    shut();
  };
  return {
    key,
    set,
    /** The pieces its part is made of; null till they are here, and no tile grows. */
    inside,
    at,
    leave,
    byHand,
    swapped,
    spare,
    onKeyDown,
    shut,
    /** The tap that grows it, and shuts it when it is grown. */
    toggle: (of: string) => {
      if (key === of && inside) return shut();
      byHand.current = true;
      swapped.current = key !== null && key !== of;
      // with its pieces here it grows in the tap's own paint: a paint later, what the tap also
      // changes (the measure picked) was drawn alone first, and the box blinked (W-273 (8))
      if (inside) return set(of);
      // tapped before they came: it grows when they are here
      loadInside().then(
        () => set(of),
        () => {},
      );
    },
    /** What the tile's element carries, grown or not. */
    tile: (of: string) => ({
      "data-grow": of,
      ...(key === of ? { ref: at as Ref<never>, onKeyDown } : {}),
    }),
  };
}

export type Grown = ReturnType<typeof useGrown>;
