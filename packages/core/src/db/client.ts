/**
 * core/db/client.ts — the two ways v2 opens a database (ADR-0057). Making
 * one is the app's composition root (app/_server/runtime.ts) or a local
 * script; repositories only receive a `Db`.
 *
 *   - `createDb(url)`: Postgres over a pool (Neon's branch `prod`). Never
 *     migrated here: migrations reach a shared database only through the
 *     human-triggered job (ADR-0003/0004).
 *   - `createLocalDb(dir)`: PGlite in a folder on this machine, for running
 *     the app with no database server (`PGLITE_DIR`). It is nobody's but
 *     this machine's, so it applies the committed migrations itself.
 */
import { createHash } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { types as pgTypes } from "pg";
import {
  conditionalReads,
  opaque,
  seen,
  type ConditionalOptions,
  type Raw,
  type Send,
  type Store,
  type Wire,
} from "./conditional";
import type { Db } from "./db";
import { keepWith } from "./kept";
import { onePerProcess } from "./one";
import * as schema from "./schema";
import { poolFor } from "./wake";

type PgConfig = {
  text: string;
  rowMode?: string | undefined;
  name?: string | undefined;
  types?: { getTypeParser: (oid: number, format?: string) => (v: string) => unknown };
} & Record<string, unknown>;
type Field = { name: string; dataTypeID: number };

/** Every value as the database's own text (conditional.ts keeps and compares that). */
const AS_TEXT = { getTypeParser: () => (v: string) => v };

/** Raw rows to what the caller of a driver expects: each value parsed, objects by column name. */
function parsed(
  rows: Raw[],
  fields: unknown[] | undefined,
  array: boolean,
  parser: (oid: number) => ((v: string, oid: number) => unknown) | undefined,
): { rows: unknown[]; fields: Field[] } {
  const cols = (fields ?? []) as Field[];
  const parse = cols.map((f) => parser(f.dataTypeID));
  const value = (v: string | null, i: number) =>
    v === null ? null : parse[i] ? parse[i](v, cols[i]!.dataTypeID) : v;
  return {
    rows: rows.map((r) =>
      array
        ? r.map(value)
        : Object.fromEntries(r.map((v, i) => [cols[i]!.name, value(v, i)])),
    ),
    fields: cols,
  };
}

/** A database handle whose reads are one request's (conditional.ts, step 4); any bundle's (one.ts). */
const scopes = onePerProcess("scopes", () => new WeakMap<object, () => Db>());

/** What kept.ts needs of a handle's reads: an answer's md5 now, and whose memory it is. */
export type HandleReads = {
  stamp: (text: string, params: unknown[], ctx: unknown) => Promise<string | null>;
  /** The same for a handle and its one-request copies: one process, one database. */
  home: object;
  verify: boolean;
};
const handles = onePerProcess("handles", () => new WeakMap<object, HandleReads>());
/** A PGlite client's reads, until its handle is made (`pgliteDb`). */
const clients = new WeakMap<object, HandleReads>();
/** Null for a handle that reads plain (a script, `DB_READS=plain`). */
export const readsOf = (db: Db): HandleReads | null => handles.get(db) ?? null;
// every database of the server is made here: what `kept` needs of Node is given with it (the
// device's worker makes its own and keeps nothing, kept.ts)
keepWith({
  md5: (text) => createHash("md5").update(text, "utf8").digest("hex"),
  same: isDeepStrictEqual,
  readsOf,
  seen,
});

/**
 * The same database for one request: its reads see the database as of the first one, until it
 * writes. A handle with no conditional reads (a script, `DB_READS=plain`) is returned as it is.
 */
export function requestScope(db: Db): Db {
  return scopes.get(db)?.() ?? db;
}

/** `target` with some members replaced; every other method runs on `target` itself. */
function over<T extends object>(target: T, members: Record<string, unknown>): T {
  return new Proxy(target, {
    get(t, prop) {
      if (typeof prop === "string" && prop in members) return members[prop];
      const v = Reflect.get(t, prop, t) as unknown;
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
}

/**
 * The pool is the one opened as the server started, when there is one (wake.ts).
 * `conditional` (the running app; a script reads plain): the database sends only what this
 * server does not hold (conditional.ts, W-183); `store`: its kept answers outlive it (Q-496).
 */
export function createDb(
  connectionString: string,
  opts: { conditional?: boolean; store?: Store | undefined } = {},
): Db {
  const pool = poolFor(connectionString);
  if (!opts.conditional) return drizzlePg(pool, { schema }) as unknown as Db;
  const raw = pool.query.bind(pool) as unknown as (
    c: PgConfig,
    p?: unknown[],
  ) => Promise<Wire>;
  const reads = conditionalReads<PgConfig>(
    (text, params, array, c, asText) =>
      raw(
        asText
          ? { ...c, name: undefined, text, rowMode: "array", types: AS_TEXT }
          : { ...c, name: undefined, text, rowMode: array ? "array" : undefined },
        params,
      ),
    {
      ...(opts.store ? { store: opts.store } : {}),
      finish: (rows, fields, array, c) => ({
        ...parsed(rows, fields, array, (oid) =>
          (c.types ?? pgTypes).getTypeParser(oid, "text"),
        ),
        command: "SELECT",
        rowCount: rows.length,
      }),
    },
  );
  const query = (send: Send<PgConfig>) => (c: unknown, p?: unknown, cb?: unknown) => {
    const config = typeof c === "string" ? { text: c } : (c as PgConfig);
    if (typeof config?.text !== "string" || typeof p === "function" || cb !== undefined)
      return (raw as (...a: unknown[]) => unknown)(c, p, cb);
    return send(config.text, (p as unknown[]) ?? [], config.rowMode === "array", config);
  };
  const db = drizzlePg(over(pool, { query: query(reads) }), { schema }) as unknown as Db;
  const of = (stamp: HandleReads["stamp"]): HandleReads => ({
    stamp,
    home: reads,
    verify: reads.verify,
  });
  handles.set(db, of(reads.stamp as HandleReads["stamp"]));
  scopes.set(db, () => {
    const mine = reads.scope();
    // A transaction's writes go by its own client: the request reads the position again
    // once it has taken one and once it has given it back.
    const connect = async () => {
      opaque();
      mine.reset();
      const client = await pool.connect();
      const release = client.release.bind(client);
      client.release = (e?: Error | boolean) => {
        mine.reset();
        return release(e);
      };
      return client;
    };
    const scoped = drizzlePg(over(pool, { query: query(mine), connect }), {
      schema,
    }) as unknown as Db;
    handles.set(scoped, of(mine.stamp as HandleReads["stamp"]));
    return scoped;
  });
  return db;
}

type PgliteOptions = {
  rowMode?: string | undefined;
  parsers?: Record<number, (v: string, oid: number) => unknown>;
} & Record<string, unknown>;

/**
 * The same for PGlite (`client.query(text, params, options)`): local runs and every test.
 * Returns a client for one request's reads.
 */
export function conditionalPglite(
  client: PGlite,
  options: Omit<ConditionalOptions, "finish"> = {},
): () => PGlite {
  const raw = client.query.bind(client) as unknown as (
    t: string,
    p?: unknown[],
    o?: PgliteOptions,
  ) => Promise<Wire>;
  // PGlite adds its array parsers, to the same object, once it is ready.
  type Parsers = NonNullable<PgliteOptions["parsers"]>;
  const own = () => (client as unknown as { parsers: Parsers }).parsers;
  let known = -1;
  let asText: Parsers = {};
  const allText = () => {
    const oids = Object.keys(own());
    if (oids.length !== known) {
      known = oids.length;
      asText = Object.fromEntries(oids.map((k) => [k, (v: string) => v]));
    }
    return asText;
  };
  const reads = conditionalReads<PgliteOptions | undefined>(
    (text, params, array, o, text_) =>
      raw(
        text,
        params,
        text_
          ? { ...o, rowMode: "array", parsers: allText() }
          : { ...o, rowMode: array ? "array" : "object" },
      ),
    {
      ...options,
      finish: (rows, fields, array, o) => ({
        ...parsed(rows, fields, array, (oid) => o?.parsers?.[oid] ?? own()[oid]),
        affectedRows: 0,
      }),
    },
  );
  const query =
    (send: Send<PgliteOptions | undefined>) =>
    (t: string, p?: unknown[], o?: PgliteOptions) =>
      send(t, p ?? [], o?.rowMode === "array", o);
  (client as unknown as { query: unknown }).query = query(reads);
  const of = (stamp: HandleReads["stamp"]): HandleReads => ({
    stamp,
    home: reads,
    verify: reads.verify,
  });
  clients.set(client, of(reads.stamp as HandleReads["stamp"]));
  // a transaction reads and writes by its own client: nothing computed around one is kept
  const plainTx = client.transaction.bind(client) as (
    ...b: unknown[]
  ) => Promise<unknown>;
  (client as unknown as { transaction: unknown }).transaction = (...a: unknown[]) => {
    opaque();
    return plainTx(...a);
  };
  return () => {
    const mine = reads.scope();
    const transaction = async (...a: unknown[]) => {
      mine.reset();
      try {
        return await (client.transaction as (...b: unknown[]) => Promise<unknown>)(...a);
      } finally {
        mine.reset();
      }
    };
    const scoped = over(client, { query: query(mine), transaction });
    clients.set(scoped, of(mine.stamp as HandleReads["stamp"]));
    return scoped;
  };
}

/** A PGlite handle and its one-request copies. */
export function pgliteDb<T extends object>(db: T, scope: () => PGlite): T {
  const base = clients.get((db as unknown as { $client: object }).$client);
  if (base) handles.set(db, base);
  scopes.set(db, () => {
    const client = scope();
    const scoped = drizzlePglite(client, { schema }) as unknown as Db;
    const reads = clients.get(client);
    if (reads) handles.set(scoped, reads);
    return scoped;
  });
  return db;
}

export async function createLocalDb(dir: string): Promise<Db> {
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return pgliteDb(db as unknown as Db, conditionalPglite(client));
}
