/**
 * core/day/closure.ts — «Chiudi la giornata» (S-T28, flows.md): the person
 * says the day's food log is whole («ho segnato tutto») or not («manca
 * qualcosa»); E4 trusts a closed day's kcal by that (engines/body/filter.ts).
 * One `day_closed` decision per day, its state in the payload as v1's
 * closures were converted; reopening removes it.
 */
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { decisions } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";

export type Closure = "complete" | "partial";

/** A closure's state (v1's «complete»/«partial»; none means complete). */
export const isPartial = (p: unknown) =>
  (p as { state?: unknown } | null)?.state === "partial";

const closedOn = (day: IsoDate) =>
  and(eq(decisions.kind, "day_closed"), eq(decisions.day, day))!;
const thisDay = (owner: Owner, day: IsoDate) =>
  and(ownedBy(decisions, owner), closedOn(day));

/**
 * The day's closure from closures a page already read over a frame holding it (`readEnergyRows`'
 * `closed` and `partial`): as `readClosure` answers, no read of its own (read-door 5e, Q-614 (a)).
 */
export function closureIn(
  read: { closed: readonly IsoDate[]; partial: readonly IsoDate[] },
  day: IsoDate,
): Closure | null {
  return read.partial.includes(day)
    ? "partial"
    : read.closed.includes(day)
      ? "complete"
      : null;
}

export async function readClosure(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<Closure | null> {
  const [row] = await db
    .select({ payload: decisions.payload })
    .from(decisions)
    .where(thisDay(owner, day))
    .limit(1);
  if (!row) return null;
  return isPartial(row.payload) ? "partial" : "complete";
}

/** Closes the day as `state`, or reopens it (null). A verb through the door (PAT-24). */
export const setClosureVerb = defineVerb({
  name: "setClosure",
  once: true, // one row: no transaction (Q-577 (a))
  input: z.object({ day: isoDay, state: z.enum(["complete", "partial"]).nullable() }),
  write: async (w, { day, state }) => {
    if (state === null) await w.drop(decisions, closedOn(day));
    else
      await w.put(
        decisions,
        { kind: "day_closed", day, key: "", payload: { state } },
        { payload: { state } },
      );
  },
});

export async function setClosure(
  db: Db,
  owner: Owner,
  day: IsoDate,
  state: Closure | null,
): Promise<void> {
  await call(db, owner, setClosureVerb, { day, state });
}
