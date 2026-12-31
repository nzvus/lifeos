/**
 * core/db/whole.ts — a command run whole, and again when the database stopped it for another's
 * sake (W-287 (3)). Two commands that each hold a row the other waits for: Postgres ends one of them
 * (40P01), nothing of it written, and the other goes on; run again, it finds what that one left.
 */
import { is } from "drizzle-orm";
import { PgTransaction } from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { pgError } from "./pg-error";

/** 40P01: two commands waited for each other, and this one was ended. */
const DEADLOCK = "40P01";
/** The one run again may meet the same other command, not yet ended: once more is not always enough. */
const TRIES = 3;

/** `run`, again after a deadlock. Inside a transaction once: only the whole of it can run again. */
export async function again<T>(db: Db, run: () => Promise<T>): Promise<T> {
  const tries = is(db, PgTransaction) ? 1 : TRIES;
  for (let n = 1; ; n += 1)
    try {
      return await run();
    } catch (e) {
      if (n >= tries || pgError(e)?.code !== DEADLOCK) throw e;
    }
}

/** `body` in one transaction, all of it run again after a deadlock: it keeps nothing outside. */
export const whole = <T>(db: Db, body: (t: Db) => Promise<T>): Promise<T> =>
  again(db, () => db.transaction((tx) => body(tx as unknown as Db)));
