/**
 * core/db/test-db.ts — a real, throwaway Postgres for v2's tests (as v1's
 * core/testing/test-db.ts). PGlite runs Postgres inside the test process;
 * every database gets the committed migrations (drizzle/*.sql) from
 * zero, so every `npm test` proves they apply. Migrated once per run (the
 * run's folder: test-setup.ts), then copied (W-215).
 */
import { createHash, randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { PGlite, types } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { inject } from "vitest";
import { conditionalPglite, pgliteDb } from "./client";
import type { ConditionalOptions } from "./conditional";
import * as schema from "./schema";
import { packedStore } from "./store";

/**
 * Node's own collector, asked at each close. A closed database keeps its memory until Node collects it,
 * and Node sees a small object, not the WebAssembly memory behind it: files with a database for each
 * test held several gigabytes of closed ones.
 */
setFlagsFromString("--expose-gc");
const collect = runInNewContext("gc") as (() => void) | undefined;

export type TestDb = PgliteDatabase<typeof schema>;

const templates = new Map<string, Promise<Blob>>();

/** The migrations folder as it was before `before` ("0011"): a copy whose journal stops there. */
function folderBefore(before: string): string {
  const dir = mkdtempSync(join(tmpdir(), "lifeos-migrations-"));
  cpSync("drizzle", dir, { recursive: true });
  const path = join(dir, "meta/_journal.json");
  const journal = JSON.parse(readFileSync(path, "utf8")) as {
    entries: { tag: string }[];
  };
  journal.entries = journal.entries.filter((e) => e.tag < before);
  writeFileSync(path, JSON.stringify(journal));
  return dir;
}

/** Names the committed migrations by their text: one edited while vitest watches is applied. */
function migrationsKey(): string {
  const hash = createHash("sha256");
  for (const f of readdirSync("drizzle", { recursive: true, encoding: "utf8" }).sort())
    if (/\.(sql|json)$/.test(f)) hash.update(f).update(readFileSync(join("drizzle", f)));
  return hash.digest("hex").slice(0, 16);
}

/**
 * The migrated database, from the run's folder; the first process that needs it makes it. Two
 * at once both make it and the second rename wins: no lock, so none waits on one that died.
 */
async function migrated(before?: string): Promise<Blob> {
  const path = join(inject("templates"), `${migrationsKey()}-${before ?? "all"}.tar`);
  if (!existsSync(path)) {
    const mine = `${path}.${randomUUID()}`;
    writeFileSync(mine, Buffer.from(await (await migrateFromZero(before)).arrayBuffer()));
    renameSync(mine, path);
  }
  return new Blob([readFileSync(path)]);
}

async function migrateFromZero(before?: string): Promise<Blob> {
  const client = new PGlite();
  await migrate(drizzle(client, { schema }), {
    migrationsFolder: before ? folderBefore(before) : "drizzle",
  });
  const dump = await client.dumpDataDir("none");
  await client.close();
  return dump;
}

/** The array types an answer may hold: `text[]`, `int4[]`, `uuid[]` and the other plain ones. */
const ARRAYS = new Set([
  199, 1000, 1003, 1005, 1007, 1009, 1015, 1016, 1021, 1022, 1115, 1182, 1185, 1231, 2951,
  3807,
]);

/**
 * PGlite copies its whole table of parsers on every statement: 347, all but about 20 for the
 * array of each type and table there is, a quarter of the property tests' time (W-215). The
 * ones no answer uses move to the table's prototype: found when asked for, never copied nor
 * walked (hidden in place, each copy still walked them). Such an array read here would come
 * as text on the plain side only, and `verify` throws.
 */
function lean(client: PGlite): void {
  const rare: typeof client.parsers = {};
  for (const oid of Object.keys(client.parsers).map(Number))
    if (!(oid in types.parsers) && !ARRAYS.has(oid)) {
      rare[oid] = client.parsers[oid]!;
      delete client.parsers[oid];
    }
  Object.setPrototypeOf(client.parsers, rare);
}

/**
 * `before`: the database as the migrations left it before that one ("0011"), for a repair test
 * on tables a later migration dropped (their definitions: schema/legacy-plans.ts).
 */
const items = new Map<string, unknown>();
/** READS_STORE=1: every test database of a file shares one store of kept answers (Q-496). */
const shared = packedStore({
  get: (k) => Promise.resolve(items.get(k) ?? null),
  set: (k, v) => Promise.resolve(void items.set(k, v)),
});

export async function createTestDb({
  before,
  reads = { verify: true, each: true },
}: {
  before?: string;
  reads?: Omit<ConditionalOptions, "finish"> | "plain";
} = {}): Promise<{
  db: TestDb;
  client: PGlite;
  close: () => Promise<void>;
}> {
  const key = before ?? "";
  if (!templates.has(key)) templates.set(key, migrated(before));
  const client = await PGlite.create({ loadDataDir: await templates.get(key)! });
  lean(client);
  // Every test reads through the conditional layer, each read a request of its own (`each`)
  // and checked against the plain one.
  const db = drizzle(client, { schema });
  if (reads !== "plain")
    pgliteDb(
      db,
      conditionalPglite(
        client,
        process.env.READS_STORE ? { store: shared, ...reads } : reads,
      ),
    );
  return {
    db,
    client,
    close: async () => {
      await client.close();
      collect?.();
    },
  };
}

/** A migration's SQL as migrate applies it: statements split on drizzle's breakpoint. */
export const repair = (name: string) =>
  readFileSync(join("drizzle", name + ".sql"), "utf8")
    .split("--> statement-breakpoint")
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * The statements sent to this client from now on: how many, and the last one's text. A transaction's
 * too: PGlite sends those from the transaction's own object, so a wrapped `client.query` alone never
 * sees them.
 */
export function counting(client: PGlite) {
  const sent = { n: 0, text: "" };
  const told = <T extends Pick<PGlite, "query">>(of: T): T => {
    const query = of.query.bind(of);
    of.query = ((...args: Parameters<typeof query>) => {
      sent.n += 1;
      sent.text = args[0];
      return query(...args);
    }) as typeof of.query;
    return of;
  };
  const transaction = client.transaction.bind(client);
  client.transaction = (run) => transaction((tx) => run(told(tx)));
  told(client);
  return sent;
}

/** A user row, inserted directly (no login in data tests); returns its id. */
export async function createTestUser(db: TestDb, email: string): Promise<string> {
  const [row] = await db
    .insert(schema.user)
    .values({ name: email.split("@")[0]!, email })
    .returning({ id: schema.user.id });
  return row!.id;
}
