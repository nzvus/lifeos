/**
 * The days of a thing as its box asks them of the server and draws them (W-219, PAT-13): what goes
 * and comes, the marks of kit `Time`, and which use the box's own panel draws of an opened day. The
 * keys of a day are core's (`plans/day-keys.ts`), one answer for the screen and the server.
 */
import type { TimeDay } from "@lifeos/kit";
import type { DayKey, DayRead, PartState } from "@lifeos/core/plans/day-keys";
import type { RepeatWhen } from "@lifeos/core/plans/repeat";
import type { ThingDay, ThingDays, ThingPage } from "@lifeos/core/plans/thing-days";
import type { Asked } from "@lifeos/core/sync/asked";

/** `before`, `after`: how many more «+N» brings at each end; 0: there is no more. */
export type DaysRead = ThingDays & {
  catalog: string;
  today: string;
  /** The minute of today it is. */
  now: number;
  /** Where its days begin, minutes after midnight. */
  boundary: number;
  before: number;
  after: number;
};

/** What a key does; the part it is of, in the state the screen showed, goes with it. */
export type DayAct =
  /** One more on the day, at a minute of it; null: with no hour. */
  | { do: "put"; minute: number | null }
  /** Its hour, a wall minute. */
  | { do: "hour"; minute: number }
  | { do: "start" }
  | { do: "done" }
  | { do: "out" }
  /** How it comes back: the repeat it changes, or none, a new one. */
  | { do: "repeat"; blockId: string | null; when: RepeatWhen }
  | { do: "stop"; blockId: string };

/** The key each act is of: what the day must still offer. */
export const KEY: Record<DayAct["do"], DayKey> = {
  ...{ put: "put", hour: "hour", start: "start", done: "done", out: "out" },
  ...{ repeat: "repeat", stop: "repeat" },
};

export type DayAsk = {
  day: string;
  /** The part acted on; null: the day itself. */
  part: { key: string; state: PartState } | null;
  act: DayAct;
  /** What is put or made to repeat: one of its ricette, by its id; none: the thing. */
  as?: string;
  by: Asked;
};

/** Why nothing was written: the day is not as the screen showed it, or it cannot be. */
export type DayRefusal = "changed" | "gone" | "running" | "repeats" | "cannot";

export type DayDid =
  | {
      ok: true;
      undo: string | null;
      /** Started: the session the gym opens on. */
      started?: string;
      /** A repeat made or changed: its weekdays, and the first day it falls on. */
      repeat?: { did: "made" | "changed"; days: number[]; first: string | null };
      /** A repeat stopped: the first day still planned by hand. */
      stays?: string;
    }
  | { ok: false; refused: DayRefusal };

/** The server's side of a thing's days: one read, one write, both by the thing's id. */
export type DaysServer = {
  read: (id: string, page: ThingPage) => Promise<DaysRead | null>;
  act: (id: string, ask: DayAsk) => Promise<DayDid>;
};

/** What a day is marked with. */
export function markOf(d: ThingDay): TimeDay {
  const times = d.uses.filter((u) => u.status === "done").length;
  const planned = d.fills.length > 0 || d.uses.length > times;
  return { ...(times ? { times } : {}), ...(planned ? { planned } : {}) };
}

/**
 * Which of an opened day's the box's own panel draws: the use there (the last one done, or the one
 * that runs), «next», what it will be where it is still to come, or null, as with no day opened.
 */
export function drawnOf(
  read: DayRead,
  { day, today }: { day: string; today: string },
): { use: string } | "next" | null {
  const there =
    read.parts.find((p) => p.state === "running") ??
    read.parts.findLast((p) => p.state === "done");
  // an esercizio's is its session
  if (there) return { use: there.inside?.id ?? there.key };
  return read.parts.length || day > today ? "next" : null;
}
