"use client";
/**
 * The clock under a voce (split from EntryRow): opened from the rail's time (his §244), or from
 * one end of its span on its open box (a sonno's bed or wake, Q-387 (a)); a second tap on the
 * same shuts it. Its grown head's parts get their taps here.
 */
import { useState } from "react";
import type { AndamentoData } from "@lifeos/kit";

export type ClockFor = "time" | "start" | "end";
const ENDS = ["start", "end"] as const;

export function useVoceClock(
  grownIn: AndamentoData | null | undefined,
  time: string | null,
  withEnds: boolean,
) {
  const [clockOf, setClock] = useState<ClockFor | null>(null);
  const toggle = (c: ClockFor) => setClock((x) => (x === c ? null : c));
  const grown =
    grownIn?.parts && withEnds
      ? {
          ...grownIn,
          parts: grownIn.parts.map((p, i) => ({ ...p, onTap: () => toggle(ENDS[i]!) })),
        }
      : grownIn;
  const clockAt =
    clockOf === "time"
      ? time
      : clockOf
        ? (grown?.parts?.[ENDS.indexOf(clockOf)]?.text ?? null)
        : null;
  return { clockOf, setClock, toggle, grown, clockAt };
}
