/**
 * core/db/wake.ts — the database asked for as the server starts, before the page that will read
 * it is loaded. Neon sleeps after minutes with no visit and wakes at the first word that names
 * it; that came only once the page's modules were loaded and the request read, so the two waits
 * followed each other. Here they run together. Only `pg` is loaded: the rest is the page's.
 *
 * The one wait here is until that first word has left (`LONGEST` at most): the address, TCP and
 * TLS each need a free turn of the process's loop, and the modules that load next leave none
 * (measured 24 Dec, scripts/floors/cold.mjs: with no wait the word left when they were loaded,
 * and nothing was gained). The database's answer is never waited for.
 *
 * One connection, opened once a process: no timer, no statement, nothing that keeps the database
 * up. The pool is the one `createDb` then takes, so the first read finds its connection open or
 * on its way. A failure is nobody's: the first read opens its own and says it.
 */
import { Client, Pool, type ClientConfig } from "pg";
import { onePerProcess } from "./one";

const woken = onePerProcess("woken", () => new Map<string, Pool>());

/** The most a start waits for its first word to leave, ms: a far or silent address. */
const LONGEST = 200;

/** max 10: Neon's pooled endpoint multiplexes the small pools of each function (v1). */
const newPool = (connectionString: string, more = {}) =>
  new Pool({ connectionString, max: 10, ...more });

/** Opens the first connection of the pool `poolFor` gives next; never throws. */
export async function wake(connectionString: string): Promise<void> {
  if (woken.has(connectionString)) return;
  let late: NodeJS.Timeout | undefined;
  await new Promise<void>((done) => {
    // `pg` writes the first word as the socket opens, or as TLS is agreed: it leaves a turn later
    const left = () => void setImmediate(done);
    class Telling extends Client {
      constructor(config?: ClientConfig) {
        super(config);
        const line = this.connection;
        if (this.ssl)
          line.once("sslconnect", () => line.stream.once("secureConnect", left));
        else line.once("connect", left);
      }
    }
    late = setTimeout(done, LONGEST);
    try {
      const pool = newPool(connectionString, { Client: Telling });
      woken.set(connectionString, pool);
      // an idle connection the server closes leaves the pool by itself; unheard, it would throw
      pool.on("error", () => {});
      pool.connect().then(
        (client) => client.release(),
        () => done(),
      );
    } catch {
      // an address that cannot be read: the page's own check names what is wrong
      done();
    }
  });
  clearTimeout(late);
}

/** The pool already woken for this address, once; else a new one. */
export function poolFor(connectionString: string): Pool {
  const pool = woken.get(connectionString);
  woken.delete(connectionString);
  return pool ?? newPool(connectionString);
}
