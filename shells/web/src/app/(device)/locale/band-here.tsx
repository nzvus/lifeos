"use client";
/**
 * The band's run where the device draws Oggi (W-233, W-237): the signed-in layout mounts it with
 * what the server says of the user (`(app)/layout.tsx`); here the device says it, and takes the
 * facts itself, so they are sent with its other writes; so is what Oggi's day says when nothing of
 * the band comes (`BandDay`). Nothing without the phone app's hand.
 */
import { useEffect, useState, type ReactNode } from "react";
import type { Acted } from "@lifeos/app/device/acts";
import { bandHand } from "@lifeos/app/device/band";
import { askAct, dayReady, heard } from "@lifeos/app/device/start";
import { BandDay, BandStart } from "@/features/band/Band";
import type { BandUser } from "@/features/band/here";
import { BAND_SHOWN, BAND_WRITES } from "@/features/band/writes";

const asked = (name: string, args: unknown[]): Promise<Acted> =>
  askAct({ name, args, now: new Date().toISOString() });

/**
 * The run, and the day's own tile. `wrote`: told after facts were given, to draw the day again; the
 * same function each time.
 */
export function useBandHere(wrote: () => void): { start: ReactNode; day: ReactNode } {
  const [user, setUser] = useState<BandUser | null>(null);
  useEffect(() => {
    if (!bandHand() || (!BAND_SHOWN && !BAND_WRITES)) return;
    let ended = false;
    const send: BandUser["send"] = async (facts) => {
      const a = await asked("putBand", [facts]);
      wrote();
      // not taken: nothing is remembered as sent, the next run sends it (`run.ts`)
      return "value" in a ? (a.value as Awaited<ReturnType<typeof send>>) : { is: "off" };
    };
    const look = async () => {
      if (!dayReady()) return;
      const a = await asked("bandUser", []);
      if (ended || !("value" in a)) return;
      stop();
      setUser({ ...(a.value as Omit<BandUser, "send">), send });
    };
    // not loaded yet: at the worker's next word
    const stop = heard(() => void look());
    void look();
    return () => {
      ended = true;
      stop();
    };
  }, [wrote]);
  return {
    start: user && <BandStart {...user} />,
    day: user && <BandDay {...user} />,
  };
}
