"use client";
/**
 * The band's places on the page (W-233): its run, and the day sent to the band's app, started where the page is (`BandStart`, in
 * the signed-in layout), its row in Impostazioni (`BandRow`), and in Oggi the tile that says why
 * nothing of it is there (`BandDay`). All do nothing without the
 * phone app's hand (DT-67); what they need comes by an import of its own only then, so no page
 * of a browser carries it.
 */
import { useEffect, useState, type ComponentType } from "react";
import { bandHand, type BandHand } from "@lifeos/app/device/band";
import type { BandUser } from "./here";
import type { BandBoxProps } from "./BandBox";

export function BandStart(user: BandUser) {
  const { owner, send } = user;
  const { timeZone, boundaryMin } = user.clock;
  useWrist(owner);
  useEffect(() => {
    const hand = bandHand();
    if (!hand) return;
    const clock = { timeZone, boundaryMin };
    const seen = () => {
      if (document.visibilityState !== "visible") return;
      // after the page is drawn: reading a month of minutes is work on the page's own thread
      window.requestIdleCallback(
        () =>
          void import("./here").then(
            (m) => m.opened(hand, { owner, clock, send }),
            () => {}, // no network: at the next return
          ),
        { timeout: 5000 },
      );
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [owner, timeZone, boundaryMin, send]);
  return null;
}

/**
 * The day to the band's own app as lifeos is left (W-233 (7), `wrist.ts`): only where the app's hand
 * can give a message, and only with the switch on.
 */
function useWrist(owner: string) {
  useEffect(() => {
    const hand = bandHand();
    if (!hand?.show) return;
    // asked for while the page is open: as it is left there may be no network
    const wrist = import("./wrist");
    wrist.catch(() => {});
    const left = () => {
      if (document.visibilityState === "hidden")
        void wrist.then((m) => m.leftHere(hand, owner)).catch(() => {});
    };
    document.addEventListener("visibilitychange", left);
    return () => document.removeEventListener("visibilitychange", left);
  }, [owner]);
}

/** A piece of the band's, its script asked for only where the hand is. */
function withHand<P extends object>(load: () => Promise<ComponentType<P & Hand>>) {
  return function WithHand(props: P) {
    const [Piece, setPiece] = useState<ComponentType<P & Hand> | null>(null);
    const [hand] = useState(bandHand);
    useEffect(() => {
      if (hand)
        void load().then(
          (it) => setPiece(() => it),
          () => {},
        );
    }, [hand]);
    return hand && Piece ? <Piece {...props} hand={hand} /> : null;
  };
}
type Hand = { hand: BandHand };

export const BandRow = withHand<Omit<BandBoxProps, "hand">>(() =>
  import("./BandBox").then((m) => m.BandBox),
);
export const WristRow = withHand<{ owner: string }>(() =>
  import("./WristSwitch").then((m) => m.WristSwitch),
);
export const BandDay = withHand<BandUser>(() =>
  import("./BandAsk").then((m) => m.BandAsk),
);
