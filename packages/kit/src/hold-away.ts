"use client";
/**
 * The long press of a row of keyed things (the cube's legend, the live chips; PAT-63): the same
 * press as `useHold` (`hold.ts`: one clock, one drift, a right click too), with the key of the
 * thing held handed to the caller's `onHold`.
 */
import { useEffect, useRef } from "react";
import { holdHandlers } from "./hold";

export function useHoldAway(onHold: ((key: string) => void) | undefined) {
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  /** The handlers a held thing carries. */
  const on = (k: string) => (onHold ? holdHandlers(() => onHold(k), stop) : {});
  return { on };
}
