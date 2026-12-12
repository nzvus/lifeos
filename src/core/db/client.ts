/**
 * core/db/client.ts — the two ways v2 opens a database (ADR-0057). Making
 * one is the app's composition root (app/_server/runtime.ts) or a local
 * script; repositories only receive a `Db`.
 *
 *   - `createDb(url)`: Postgres over a pool (Neon's branch `v2`). Never
 *     migrated here: migrations reach a shared database only through the
 *     human-triggered job (ADR-0003/0004).
 *   - `createLocalDb(dir)`: PGlite in a folder on this machine, for running
 *     the app with no database server (`V2_PGLITE_DIR`). It is nobody's but
 *     this machine's, so it applies the committed migrations itself.
 */
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { Pool } from "pg";
import { conditionalReads, type ConditionalOptions, type Wire } from "./conditional";
import type { Db } from "./db";
import * as schema from "./schema";

type PgConfig = {
  text: string;
  rowMode?: string | undefined;
  name?: string | undefined;
} & Record<string, unknown>;

/**
 * max 10: Neon's pooled endpoint multiplexes the small pools of each function (v1).
 * `conditional` (the running app; a script reads plain): an unchanged read sends no rows again
 * (conditional.ts, W-183).
 */
export function createDb(
  connectionString: string,
  opts: { conditional?: boolean } = {},
): Db {
  const pool = new Pool({ connectionString, max: 10 });
  if (opts.conditional) {
    const raw = pool.query.bind(pool) as unknown as (
      c: PgConfig,
      p?: unknown[],
    ) => Promise<Wire>;
    const reads = conditionalReads<PgConfig>((text, params, array, c) =>
      raw({ ...c, name: undefined, text, rowMode: array ? "array" : undefined }, params),
    );
    (pool as unknown as { query: unknown }).query = (
      c: unknown,
      p?: unknown,
      cb?: unknown,
    ) => {
      const config = typeof c === "string" ? { text: c } : (c as PgConfig);
      if (typeof config?.text !== "string" || typeof p === "function" || cb !== undefined)
        return (raw as (...a: unknown[]) => unknown)(c, p, cb);
      return reads(
        config.text,
        (p as unknown[]) ?? [],
        config.rowMode === "array",
        config,
      );
    };
  }
  return drizzlePg(pool, { schema }) as unknown as Db;
}

type PgliteOptions = { rowMode?: string | undefined } & Record<string, unknown>;

/** The same for PGlite (`client.query(text, params, options)`): local runs and every test. */
export function conditionalPglite(
  client: PGlite,
  options: ConditionalOptions = {},
): void {
  const raw = client.query.bind(client) as unknown as (
    t: string,
    p?: unknown[],
    o?: PgliteOptions,
  ) => Promise<Wire>;
  const reads = conditionalReads<PgliteOptions | undefined>(
    (text, params, array, o) =>
      raw(text, params, { ...o, rowMode: array ? "array" : "object" }),
    options,
  );
  (client as unknown as { query: unknown }).query = (
    t: string,
    p?: unknown[],
    o?: PgliteOptions,
  ) => reads(t, p ?? [], o?.rowMode === "array", o);
}

export async function createLocalDb(dir: string): Promise<Db> {
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  conditionalPglite(client);
  return db as unknown as Db;
}
