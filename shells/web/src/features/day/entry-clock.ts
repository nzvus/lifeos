"use client";
/**
 * The clock under an entry (split from EntryRow): opened from the rail's time (his §244), or from
 * one end of its span on its open box (a sleep's bed or wake, Q-387 (a)); a second tap on the
 * same shuts it. Its grown head's parts get their taps here.
 */
import { useEffect, useRef, useState } from "react";
import type { ProgressData } from "@lifeos/kit";

export type ClockFor = "time" | "start" | "end";
const ENDS = ["start", "end"] as const;

export function useEntryClock(
  grownIn: ProgressData | null | undefined,
  time: string | null,
  withEnds: boolean,
  onBand?: (which: ClockFor) => Promise<number[] | null>,
  /** An end typed where it is, held (W-251): a refusal, or null. */
  onEnd?: (end: "start" | "end", time: string) => Promise<string | null>,
) {
  const [clockOf, setClock] = useState<ClockFor | null>(null);
  // his hours for the time being changed, read when its clock opens, kept while the row lives
  const bands = useRef(new Map<ClockFor, number[] | null>());
  const [band, setBand] = useState<number[] | undefined>(undefined);
  const read = useRef(onBand);
  read.current = onBand;
  useEffect(() => {
    if (!clockOf || !read.current) return;
    const known = bands.current.get(clockOf);
    if (known !== undefined) return setBand(known ?? undefined);
    setBand(undefined);
    let live = true;
    read.current(clockOf).then(
      (b) => {
        bands.current.set(clockOf, b);
        if (live) setBand(b ?? undefined);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [clockOf]);
  const toggle = (c: ClockFor) => setClock((x) => (x === c ? null : c));
  const grown =
    grownIn?.parts && withEnds
      ? {
          ...grownIn,
          parts: grownIn.parts.map((p, i) => ({
            ...p,
            onTap: () => toggle(ENDS[i]!),
            open: clockOf === ENDS[i],
            ...(onEnd ? { save: (t: string) => onEnd(ENDS[i]!, t) } : {}),
          })),
        }
      : grownIn;
  const clockAt =
    clockOf === "time"
      ? time
      : clockOf
        ? (grown?.parts?.[ENDS.indexOf(clockOf)]?.text ?? null)
        : null;
  return { clockOf, setClock, toggle, grown, clockAt, band };
}
