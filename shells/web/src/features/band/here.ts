/**
 * The band on this phone: one run at a time (`run.ts`), and what the row of Impostazioni hears of
 * it. Loaded only where the hand is (`Band.tsx`).
 */
import type { BandHand } from "@lifeos/app/device/band";
import type { DayClock } from "@lifeos/core/engines/time";
import { keptFor } from "./kept";
import { lastDay, type LastDay } from "./last-day";
import {
  bandRun,
  look,
  type Deps,
  type Kept,
  type Said,
  type Send,
  type Trouble,
} from "./run";
import { BAND_WRITES } from "./writes";

/** What the server says of the user, for the phone's run (`app/_server/band.ts`). */
export type BandUser = { owner: string; clock: DayClock; send: Send };

export type Shown = {
  owner: string;
  read: number | null;
  trouble: Trouble | null;
  last: LastDay | null;
} & Pick<Kept, "days" | "to" | "mute">;
let shown: Shown | null = null;
const ears = new Set<() => void>();
export const shownNow = () => shown;
export function hear(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

function depsOf(hand: BandHand, { owner, clock, send }: BandUser): Deps {
  const store = keptFor(owner, window.localStorage);
  const tell = (now: Pick<Shown, "trouble" | "last">) => {
    const { read, days, to, mute } = store.get();
    shown = { owner, read, days, to, mute, ...now };
    ears.forEach((ear) => ear());
  };
  const kept: Deps["kept"] = {
    get: store.get,
    set(k) {
      store.set(k);
      if (shown?.owner === owner) tell({ trouble: shown.trouble, last: shown.last });
    },
  };
  const say = ({ trouble, facts }: Said) => {
    const last = facts ? lastDay(facts) : shown?.owner === owner ? shown.last : null;
    tell({ trouble, last });
  };
  return { hand, owner, clock, send, writes: BAND_WRITES, now: Date.now, kept, say };
}

let running: Promise<void> = Promise.resolve();
const inLine = (run: () => Promise<void>) =>
  (running = running.then(run).catch(() => {}));

/** The app opened, or came back to the front. */
export const opened = (hand: BandHand, user: BandUser) =>
  inLine(() => bandRun(depsOf(hand, user)));

/** The row opened: the file as it is, nothing asked and nothing sent. */
export const looked = (hand: BandHand, user: BandUser) => look(depsOf(hand, user));

/** The user's tap: the phone's picker, the file read at once, then a run. */
export async function choose(hand: BandHand, user: BandUser): Promise<void> {
  const d = depsOf(hand, user);
  const got = await hand.choose().catch(() => null);
  if (!got || (!got.ok && got.reason === "cancelled")) return;
  if (!got.ok) return d.say({ trouble: "refused" });
  await look(d, true);
  void inLine(() => bandRun(d, true));
}
