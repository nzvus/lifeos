/**
 * The page's ask for a whole day (ADR-0070, W-237 A1): what Oggi draws it from, read on the
 * device's database. The reader is the shell's own loader (`oggi/day-load.ts` `loadDay`, the one
 * the server's page calls), handed over once by the worker's entry (`oggi/device-worker.ts`):
 * `packages/app` imports no shell. With no reader (the worker built from `worker.ts` alone) or
 * before the first load the answer is `off` and the page keeps the server's way.
 * Node-free: the worker runs it.
 */
import type { Area } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import { readClock } from "@lifeos/core/day/read";
import { logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";

/**
 * The day asked (null: today), the page's clock (an ISO instant), the area drawn; `openType`: the
 * type whose row the address opens (`apri=<type>`, `band/door`).
 */
export type DayAsk = {
  day: IsoDate | null;
  now: string;
  area: Area;
  openType?: string | undefined;
};

/** What the loader is asked for: the day resolved, the clock row it came from. */
export type DayReader = (
  db: Db,
  owner: Owner,
  at: {
    date: IsoDate;
    now: Date;
    area: Area;
    known: Awaited<ReturnType<typeof readClock>>;
    openType?: string | undefined;
  },
) => Promise<unknown>;

/** `day` is the loader's answer, typed by the shell that gave it; `ms`: its time in the worker. */
export type DayAnswered = { off: true } | { failed: true } | { day: unknown; ms: number };

let reader: DayReader | null = null;
export function setDayReader(read: DayReader | null): void {
  reader = read;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function dayAsked(
  db: Db,
  owner: Owner | null,
  ask: DayAsk,
): Promise<DayAnswered> {
  if (!reader || !owner || (ask.day !== null && !ISO.test(ask.day))) return { off: true };
  const t0 = performance.now();
  const known = await readClock(db, owner);
  const now = new Date(ask.now);
  const date = ask.day ?? logicalDay(now, known.clock);
  const { area, openType } = ask;
  const day = await reader(db, owner, { date, now, area, known, openType });
  return { day, ms: Math.round((performance.now() - t0) * 10) / 10 };
}
