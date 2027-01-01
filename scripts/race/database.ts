/**
 * scripts/race/database.ts — the Postgres of `pairs.ts`, its own, started as this file is read; and a
 * connection that stops before one of its statements, so that another command runs there.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { Db } from "../../packages/core/src/db/db";

/** How soon this Postgres looks for two that wait for each other: over `HELD_MS` of `pairs.ts`. */
const DEADLOCK_MS = 90;
const home = mkdtempSync(path.join(os.tmpdir(), "race-"));
const quiet = { stdio: "ignore" } as const;
const data = path.join(home, "data");
execFileSync("initdb", ["-D", data, "-U", "race", "-A", "trust", "--no-sync"], quiet);
const set = [
  `-k ${home} -c listen_addresses= -c fsync=off -c max_connections=200`,
  `-c deadlock_timeout=${DEADLOCK_MS}ms`,
].join(" ");
execFileSync(
  "pg_ctl",
  ["-D", data, "-w", "-l", path.join(home, "log"), "-o", set, "start"],
  quiet,
);

/** The first command's connection: stopped before its `at`-th statement, where `meet` runs. */
export type Stop = {
  at: number;
  seen: number;
  meet: () => Promise<unknown>;
  /** Its statements outside a transaction too. */
  bare?: true;
  /** Before its `at`-th transaction, not a statement. */
  whole?: true;
};
export function open(stop?: Stop, max = 3) {
  class Client extends pg.Client {}
  const ask = pg.Client.prototype.query as (...a: unknown[]) => unknown;
  const query = function (this: pg.Client, ...q: unknown[]) {
    const go = () => ask.apply(this, q);
    const text = typeof q[0] === "string" ? q[0] : (q[0] as { text?: string })?.text;
    const bare = typeof q.at(-1) === "function" && !stop?.bare;
    if (
      !stop ||
      !text ||
      /^\s*begin/i.test(text) !== !!stop.whole ||
      (bare && !stop.whole)
    )
      return go();
    stop.seen += 1;
    return stop.seen === stop.at ? stop.meet().then(go) : go();
  };
  Object.assign(Client.prototype, { query });
  const pool = new pg.Pool({
    host: home,
    user: "race",
    database: "postgres",
    max,
    Client,
  });
  return { pool, db: drizzle(pool) as unknown as Db };
}

/** Stopped, its folder gone. */
export function shut() {
  execFileSync("pg_ctl", ["-D", data, "-m", "immediate", "stop"], quiet);
  rmSync(home, { recursive: true, force: true });
}
