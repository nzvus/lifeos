/**
 * core/db/whole.ts — a command run whole, and again when the database stopped it for another's
 * sake (W-287 (3)). Two commands that each hold a row the other waits for: Postgres ends one of them
 * (40P01), nothing of it written, and the other goes on; run again, it finds what that one left. So
 * does one that waited for a row and finds it is not what it had read (`Stale`).
 */
import { is } from "drizzle-orm";
import { PgTransaction } from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { pgError } from "./pg-error";

/** 40P01: two commands waited for each other, and this one was ended. */
const DEADLOCK = "40P01";
/** The one run again may meet the same other command, not yet ended: once more is not always enough. */
const TRIES = 3;
/** Before the next try, up to this long times the tries: two that met start apart, or they meet again. */
const APART_MS = 60;

/** What a command read ahead of a wait is no more so: nothing of it written, it runs again. */
export class Stale extends Error {}

/** `run`, again after a deadlock or a `Stale`; `first`: it is the first try, and another may follow. Inside a transaction once: only the whole of it can run again. */
export async function again<T>(db: Db, run: (first: boolean) => Promise<T>): Promise<T> {
  const tries = is(db, PgTransaction) ? 1 : TRIES;
  for (let n = 1; ; n += 1)
    try {
      return await run(n === 1 && n < tries);
    } catch (e) {
      const ended = pgError(e)?.code === DEADLOCK;
      if (n >= tries || !(ended || e instanceof Stale)) throw e;
      if (ended) await new Promise((go) => setTimeout(go, Math.random() * APART_MS * n));
    }
}

/** `body` in one transaction, all of it run again as `again` does: it keeps nothing outside. */
export const whole = <T>(
  db: Db,
  body: (t: Db, first: boolean) => Promise<T>,
): Promise<T> =>
  again(db, (first) => db.transaction((tx) => body(tx as unknown as Db, first)));
