/**
 * core/db/wake.ts — the database asked for as the server starts, before the page that will read
 * it is loaded. Neon sleeps after minutes with no visit and wakes at the first connection; the
 * first one came only once the page's modules were loaded and the request read, so the two
 * waits followed each other. Here they run together. Only `pg` is loaded: the rest is the page's.
 *
 * One connection, opened once a process: no timer, no statement, nothing that keeps the database
 * up. The pool is the one `createDb` then takes, so the first read finds its connection open or
 * on its way. A failure is nobody's: the first read opens its own and says it.
 */
import { Pool } from "pg";
import { onePerProcess } from "./one";

const woken = onePerProcess("woken", () => new Map<string, Pool>());

/** max 10: Neon's pooled endpoint multiplexes the small pools of each function (v1). */
const newPool = (connectionString: string) => new Pool({ connectionString, max: 10 });

/** Opens the first connection of the pool `poolFor` gives next; never waits, never throws. */
export function wake(connectionString: string): void {
  if (woken.has(connectionString)) return;
  try {
    const pool = newPool(connectionString);
    woken.set(connectionString, pool);
    // an idle connection the server closes leaves the pool by itself; unheard, it would throw
    pool.on("error", () => {});
    pool.connect().then(
      (client) => client.release(),
      () => {},
    );
  } catch {
    // an address that cannot be read: the page's own check names what is wrong
  }
}

/** The pool already woken for this address, once; else a new one. */
export function poolFor(connectionString: string): Pool {
  const pool = woken.get(connectionString);
  woken.delete(connectionString);
  return pool ?? newPool(connectionString);
}
