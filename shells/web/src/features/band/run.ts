/**
 * One run of the band on the phone (W-233, BD-44, DT-67), at each opening and return: a file
 * written since the last run is read, and what is new of it goes in one request; with nothing new
 * there is none. Once an hour Gadgetbridge is asked too, last, to fetch from the band and write the
 * file again: its silence is 40 s, longer than the app is often open, so nothing waits for it. A
 * run left undone (no file, no network, the app shut) is taken up at the next opening. The hand,
 * the clock, the store and the request are handed in, so it is tried with made-up ones.
 *
 * What the phone remembers is the owner's own (`kept.ts`): when it ran, and a print of each fact
 * the server took, never the fact. One left out of a row in the bin that has less is not taken: it
 * goes with each run, for the row to be whole if the user restores it. Off (`writes.ts`) or
 * refused, nothing is remembered as taken.
 */
import { BAND_FACTS_MAX, sealOf, type Fact } from "@lifeos/core/band";
import { printOf } from "@lifeos/core/band/id";
import type { DayClock } from "@lifeos/core/engines/time";
import type { BandHand, NoRows } from "@lifeos/app/device/band";
import { factsOfFile, fileIsNew, type Read } from "./read";

/** Between two askings of Gadgetbridge. */
export const RUN_EVERY_MS = 60 * 60_000;
/** The requests of one send: each refusal takes one more, without the facts it names. */
export const SEND_TRIES = 8;

/** Who gave no answer when asked: Gadgetbridge, its export, the band. */
export type Mute = "gadgetbridge" | "export" | "band";

export type Kept = {
  /** When Gadgetbridge was last asked, and when the file was last read whole; ms. */
  ran: number | null;
  read: number | null;
  /** The last run did not get to its end: the file not read, or its news not taken. */
  undone: boolean;
  /** Gadgetbridge was not on the phone. */
  absent: boolean;
  /** By fact: the print of what the server took last. */
  seals: Record<string, string>;
  /**
   * Refused facts, each as it was refused, left out while others are new: one refused refuses
   * them all. One that has changed since is another.
   */
  aside: string[];
  /** The writing of the file (`Read`) whose news were taken. */
  mark: string | null;
  /** The days the server has something of, and up to when what it took last knows; ms. */
  days: string[];
  to: number | null;
  mute: Mute | null;
};
export const NOTHING_KEPT: Kept = {
  ran: null,
  read: null,
  undone: false,
  absent: false,
  seals: {},
  aside: [],
  mark: null,
  days: [],
  to: null,
  mute: null,
};

/**
 * The server's answer. `behind`: facts not taken, their row in the bin; `ids`: every refused one,
 * when it names them all.
 */
export type Sent =
  | { is: "off" }
  | { is: "ok"; behind?: string[] }
  | { is: "refused"; id: string; ids?: string[] };
export type Send = (facts: Fact[]) => Promise<Sent>;

/**
 * What a screen says of it. Silence is not said, nor a file `cut` once, which is one being
 * written: the next run tries again. Cut twice, or just chosen, it is no file of Gadgetbridge's.
 */
export type Trouble = NoRows | "absent";
export type Said = { trouble: Trouble | null; facts?: Fact[] };

export type Deps = {
  hand: BandHand;
  owner: string;
  clock: DayClock;
  writes: boolean;
  send: Send;
  now: () => number;
  kept: { get: () => Kept; set: (k: Kept) => void };
  say: (s: Said) => void;
};

/** The file read and said; its hour kept when it was read whole. `sure`: a file cut is said too. */
export async function look(d: Omit<Deps, "send" | "writes">, sure = d.kept.get().undone) {
  const at = d.now();
  const read = await factsOfFile(d.hand, d, new Date(at));
  if (read.ok) d.kept.set({ ...withTaken(d.kept.get(), read.facts), read: at });
  const { absent } = d.kept.get();
  if (read.ok) d.say({ trouble: absent ? "absent" : null, facts: read.facts });
  else d.say({ trouble: read.reason === "cut" && !sure ? null : read.reason });
  return read;
}

/** The days and the moment the server has, by the prints it took. */
function withTaken(k: Kept, facts: readonly Fact[]): Kept {
  const has = facts.filter((f) => k.seals[f.id]);
  const to = has
    .filter((f) => k.seals[f.id] === printOf(sealOf(f)))
    .map((f) => ("to" in f.more ? f.more.to * 1000 : (f.endAt?.getTime() ?? 0)));
  return {
    ...k,
    days: [...new Set([...k.days, ...has.map((f) => f.day)])].sort(),
    to: to.length ? Math.max(k.to ?? 0, ...to) : k.to,
  };
}

/** `chosen`: the user has just chosen the file, so nothing is waited for. */
export async function bandRun(d: Deps, chosen = false): Promise<void> {
  const [began, { ran, undone, mark }] = [d.now(), d.kept.get()];
  // a clock put back does not stop the asking
  const ask = chosen || ran === null || began < ran || began - ran >= RUN_EVERY_MS;
  if (!ask && !undone && !(await fileIsNew(d.hand, mark))) return;
  d.kept.set({ ...d.kept.get(), ran: ask ? began : ran, undone: true });

  const read = await look(d, chosen || undone);
  const off = (await sendNew(d, read)) === "off";
  // no file to read, whatever Gadgetbridge writes: only the user's choice helps
  if (!ask || (!read.ok && (read.reason === "none" || read.reason === "refused"))) return;
  const asked = await d.hand.ask().catch(() => null);
  const absent = asked?.ok === false;
  const was = d.kept.get().absent;
  d.kept.set({ ...d.kept.get(), absent, mute: asked?.ok ? muteOf(asked) : null });
  if (absent !== was && read.ok) d.say({ trouble: absent ? "absent" : null });
  if (!asked?.ok || asked.wrote !== "yes") return;
  const later = await look(d, !read.ok);
  if (!off) await sendNew(d, later);
}

type Asked = Extract<Awaited<ReturnType<BandHand["ask"]>>, { ok: true }>;
const muteOf = ({ wrote, synced }: Asked): Mute | null =>
  wrote === "silent"
    ? "gadgetbridge"
    : wrote === "failed"
      ? "export"
      : synced === "silent"
        ? "band"
        : null;

/** What is new of a reading sent; the run is no longer undone once the server has answered. */
async function sendNew(d: Deps, read: Read): Promise<"off" | void> {
  if (!read.ok) return;
  const { facts, mark } = read;
  const done = () => d.kept.set({ ...d.kept.get(), undone: false, mark });
  if (!d.writes) return done();
  const prints = new Map(facts.map((f) => [f.id, printOf(sealOf(f))]));
  const asRefused = (id: string) => id + ":" + prints.get(id);
  for (let n = 0; n < SEND_TRIES; n++) {
    const { seals, aside } = d.kept.get();
    const fresh = facts.filter((f) => seals[f.id] !== prints.get(f.id));
    const sent = fresh
      .filter((f) => !aside.includes(asRefused(f.id)))
      .slice(-BAND_FACTS_MAX);
    if (sent.length === 0) {
      // nothing else is new: the refused ones are tried again at the next run
      if (n === 0 && aside.length) d.kept.set({ ...d.kept.get(), aside: [] });
      return done();
    }
    // no network, or signed out: nothing is remembered, the next opening sends them
    const answer = await d.send(sent).catch(() => null);
    if (!answer) return;
    if (answer.is === "off") {
      done();
      return "off";
    }
    if (answer.is === "refused") {
      const out = (answer.ids ?? [answer.id]).map(asRefused);
      d.kept.set({ ...d.kept.get(), aside: [...aside, ...out] });
      continue;
    }
    const took = new Set(sent.map((f) => f.id));
    const now = facts.flatMap(({ id }): [string, string][] => {
      const print = took.has(id) ? prints.get(id) : seals[id];
      return print ? [[id, print]] : [];
    });
    const still = aside.filter((a) => fresh.some((f) => asRefused(f.id) === a));
    const next = { ...d.kept.get(), seals: Object.fromEntries(now), aside: still };
    const taken = withTaken(next, facts);
    const whole = now.filter(([id]) => !answer.behind?.includes(id));
    d.kept.set({ ...taken, seals: Object.fromEntries(whole) });
    return done();
  }
}
