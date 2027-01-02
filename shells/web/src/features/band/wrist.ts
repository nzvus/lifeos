/**
 * The day sent to lifeos's own app on the band (W-233 (7), DT-67; research R-62): one message is the
 * whole day, and the last one wins. Each message opens the app on the wrist, so few go: as lifeos is
 * left, when something of the day changed, never at night. Off until the user turns it on; the
 * switch is read again right before the message, so off stops all of it at once.
 *
 * The phone remembers whose band, a print of the last message and its hour: no fact of the day
 * (DT-60). Nobody answers that a message arrived: the band shows the hour of its numbers.
 */
import * as z from "zod";
import { printOf } from "@lifeos/core/band/id";
import type { BandHand } from "@lifeos/app/device/band";
import { askAct, dayReady, localLevel } from "@lifeos/app/device/start";

/** Minute of the day or −1, family, name, detail; 1: skipped. */
export type WristThing = [number, string, string, string, 1?];
/** Grams or null (not known), its goal from and to or null (none), 1: at least. */
export type WristMacro = [number | null, number | null, number | null, 1?];
/**
 * The contract with the band's app, version 1: the head of its `src/common/day.js` (research,
 * `studies/2027-01-02-band-for-real/trial/oggi`). Every number is the phone's own.
 */
export type WristDay = {
  t: "day";
  v: 1;
  d: string;
  /** The minute the day turns, and the minute of these numbers. */
  q: number;
  at: number;
  p: WristThing[];
  x: WristThing[];
  /** Water had and needed, ml. */
  w?: [number, number];
  /** The day's gap; eaten with the planned, burnt, the planned of it; kcal. */
  g?: number;
  k?: [number, number, number];
  /** The gap's zones: good from, to; red over the third. */
  z?: [number, number, number];
  r?: 1;
  m?: WristMacro[];
};

/** The app on the band, by its package. */
const APP = "dev.lifeos.app";
/** Never sent from 23:00 to 07:00, by the phone's clock. */
const NIGHT = { from: 23, to: 7 };
const APART_MS = 10 * 60_000;
export const MOST_A_DAY = 12;

export type WristKept = {
  /** The band's address; null: off. */
  to: string | null;
  print: string | null;
  sent: number | null;
  /** The phone's day of `n`, the messages sent in it. */
  on: string | null;
  n: number;
};
const OFF: WristKept = { to: null, print: null, sent: null, on: null, n: 0 };
const shape = z.object({
  to: z.string().nullable(),
  print: z.string().nullable(),
  sent: z.number().nullable(),
  on: z.string().nullable(),
  n: z.number(),
});
type Store = { get: () => WristKept; set: (k: WristKept) => void };

/** Where the store cannot be read it is off. */
export function wristKept(
  owner: string,
  store: Pick<Storage, "getItem" | "setItem">,
): Store {
  const key = "lifeos.band.wrist." + owner;
  return {
    get() {
      try {
        return shape.parse(JSON.parse(store.getItem(key)!));
      } catch {
        return OFF;
      }
    },
    set: (k) => store.setItem(key, JSON.stringify(k)),
  };
}

/**
 * What changed by the user's doing: not the hour, nor the use and the gap, which move by themselves
 * as the day goes and would make each leaving a new message.
 */
export const printOfDay = ({ at: _at, g: _g, k, ...day }: WristDay) =>
  printOf(JSON.stringify([day, k && [k[0], k[2]]]));

const dayOf = (now: Date) => now.toDateString();
function may(k: WristKept, now: Date): k is WristKept & { to: string } {
  const h = now.getHours();
  if (k.to === null || h >= NIGHT.from || h < NIGHT.to) return false;
  if (k.on === dayOf(now) && k.n >= MOST_A_DAY) return false;
  // a clock put back does not stop it
  const since = k.sent === null ? Infinity : now.getTime() - k.sent;
  return since >= APART_MS || since < 0;
}

/** lifeos is left: the day read, and sent if it is another. */
export async function left(d: {
  show: NonNullable<BandHand["show"]>;
  read: () => Promise<WristDay | null>;
  kept: Store;
  now: () => Date;
}): Promise<void> {
  if (!may(d.kept.get(), d.now())) return;
  const day = await d.read();
  const now = d.now();
  // read again: turned off meanwhile, or sent by another leaving
  const was = d.kept.get();
  if (!day || !may(was, now)) return;
  const print = printOfDay(day);
  if (print === was.print) return;
  const on = dayOf(now);
  // noted first: what cannot be noted is not sent, or each leaving would send it
  d.kept.set({
    ...was,
    print,
    sent: now.getTime(),
    on,
    n: was.on === on ? was.n + 1 : 1,
  });
  const payload = JSON.stringify(day);
  const got = await d
    .show({ device: was.to, appId: APP, payload })
    .catch(() => ({ ok: false }));
  if (got.ok) return;
  // not given: the next leaving tries again; the switch stays as it is by now
  d.kept.set({ ...was, to: d.kept.get().to });
}

/** Only where the phone holds the day (the level «oggi»): elsewhere nothing is sent. */
export async function leftHere(hand: BandHand, owner: string): Promise<void> {
  if (!hand.show) return;
  await left({
    show: (o) => hand.show!(o),
    async read() {
      if (localLevel() !== "oggi" || !dayReady()) return null;
      const now = new Date().toISOString();
      const a = await askAct({ name: "wristDay", args: [], now });
      return "value" in a ? (a.value as WristDay | null) : null;
    },
    kept: wristKept(owner, window.localStorage),
    now: () => new Date(),
  });
}

/** Why it cannot be turned on: the file not read, no Band 10 in it, or more than one. */
export type NoBand = "file" | "none" | "many";

/** The user's Band 10 by Gadgetbridge's file: its address, asked for in this form by Gadgetbridge. */
export async function bandIn(hand: BandHand): Promise<{ to: string } | { no: NoBand }> {
  const bands = `select "IDENTIFIER", "TYPE_NAME" from "DEVICE"`;
  const got = await hand.rows({ queries: { bands } }).catch(() => null);
  const list = got?.ok ? got.lists["bands"] : undefined;
  if (!list || "error" in list) return { no: "file" };
  const all = list.rows
    .filter(([, type]) => type === "MIBAND10")
    .map(([at]) => String(at).toUpperCase())
    .filter((at) => /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(at));
  if (all.length !== 1) return { no: all.length ? "many" : "none" };
  return { to: all[0]! };
}

/** On: the next leaving sends, whatever was sent before; the day's count stays. Off: at once. */
export function turnWrist(kept: Store, to: string | null): void {
  kept.set({ ...kept.get(), to, print: null, sent: null });
}
