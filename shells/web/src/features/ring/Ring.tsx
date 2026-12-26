"use client";
/**
 * The phone's ring at a pausa's end, started on every signed-in page (W-281, DT-67). It does
 * nothing without the phone app's hand; what it needs (`ring.ts`) comes by an import of its own
 * only then, so no page of a browser carries it.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ringHand } from "@lifeos/app/device/ring";

export function RingStart() {
  const path = usePathname();
  useEffect(() => {
    const hand = ringHand();
    if (hand)
      void import("./ring").then(
        (m) => m.look(hand),
        () => {}, // no network: at the next page
      );
  }, [path]);
  return null;
}
