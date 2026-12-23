/**
 * One run of the band on the phone (W-233, BD-44, DT-67): what the file already holds, then
 * Gadgetbridge asked to write it again, then the file read again if it did; what is new goes in
 * one request, and with nothing new there is none. At most one run an hour. The hand, the clock,
 * the store and the request are handed in, so it is tried with made-up ones.
 *
 * What the phone remembers is the owner's own (`kept.ts`): when it ran, and a print of each fact
 * the server took, never the fact. Off (`writes.ts`) or refused, nothing is remembered as taken.
 */
import { BAND_FACTS_MAX, sealOf, type Fact } from "@lifeos/core/band";
import { printOf } from "@lifeos/core/band/id";
import type { DayClock } from "@lifeos/core/engines/time";
import type { BandHand, NoRows } from "@lifeos/app/device/band";
import { factsOfFile } from "./read";

export const RUN_EVERY_MS = 60 * 60_000;

export type Kept = {
  /** When the last run began, and when the file was last read whole; ms. */
  ran: number | null;
  read: number | null;
  /** Gadgetbridge was not on the phone. */
  absent: boolean;
  /** By fact: the print of what the server took last. */
  seals: Record<string, string>;
  /** Refused facts, left out until the others are in: one refused refuses them all. */
  aside: string[];
};
export const NOTHING_KEPT: Kept = {
  ran: null,
  read: null,
  absent: false,
  seals: {},
  aside: [],
};

/** The server's answer. */
export type Sent = { is: "off" } | { is: "ok" } | { is: "refused"; id: string };
export type Send = (facts: Fact[]) => Promise<Sent>;

/** What a screen says of it. `cut` and silence are not said: the next run tries again. */
export type Trouble = Exclude<NoRows, "cut"> | "absent";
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

/** The file read and said; its hour kept when it was read whole. */
export async function look(d: Omit<Deps, "send" | "writes">) {
  const at = d.now();
  const read = await factsOfFile(d.hand, d, new Date(at));
  if (read.ok) d.kept.set({ ...d.kept.get(), read: at });
  const { absent } = d.kept.get();
  if (read.ok) d.say({ trouble: absent ? "absent" : null, facts: read.facts });
  else d.say({ trouble: read.reason === "cut" ? null : read.reason });
  return read;
}

/** `chosen`: the user has just chosen the file, so the hour is not waited for. */
export async function bandRun(d: Deps, chosen = false): Promise<void> {
  const [began, { ran }] = [d.now(), d.kept.get()];
  // a clock put back does not stop the runs
  if (!chosen && ran !== null && began >= ran && began - ran < RUN_EVERY_MS) return;
  d.kept.set({ ...d.kept.get(), ran: began });

  let read = await look(d);
  // no file to read, whatever Gadgetbridge writes: only the user's choice helps
  if (!read.ok && (read.reason === "none" || read.reason === "refused")) return;
  const asked = await d.hand.ask().catch(() => null);
  const absent = asked?.ok === false;
  if (absent !== d.kept.get().absent) {
    d.kept.set({ ...d.kept.get(), absent });
    if (read.ok) d.say({ trouble: absent ? "absent" : null });
  }
  if (asked?.ok && asked.wrote === "yes") {
    const again = await look(d);
    if (again.ok || !read.ok) read = again;
  }
  if (read.ok && d.writes) await sendNew(d, read.facts);
}

async function sendNew(d: Deps, facts: readonly Fact[]) {
  const { seals, aside } = d.kept.get();
  const prints = new Map(facts.map((f) => [f.id, printOf(sealOf(f))]));
  const fresh = facts.filter((f) => seals[f.id] !== prints.get(f.id));
  const sent = fresh.filter((f) => !aside.includes(f.id)).slice(-BAND_FACTS_MAX);
  if (sent.length === 0) {
    if (aside.length) d.kept.set({ ...d.kept.get(), aside: [] });
    return;
  }
  // no network, or signed out: nothing is remembered, the next run sends them
  const answer = await d.send(sent).catch(() => null);
  if (!answer || answer.is === "off") return;
  if (answer.is === "refused")
    return d.kept.set({ ...d.kept.get(), aside: [...aside, answer.id] });
  const took = new Set(sent.map((f) => f.id));
  const now = facts.flatMap(({ id }): [string, string][] => {
    const print = took.has(id) ? prints.get(id) : seals[id];
    return print ? [[id, print]] : [];
  });
  d.kept.set({ ...d.kept.get(), seals: Object.fromEntries(now), aside: [] });
}
