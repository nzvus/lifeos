/**
 * The device's migrations (DT-60, change `2026-12-18-acqua-local`, slice 7): the JSON the worker
 * reads is the repo's `drizzle/` as Drizzle's migrator reads it — run `npm run db:generate` (or
 * `npx tsx scripts/device-migrations.ts`) when this fails — and applied on an empty PGlite it
 * makes the same tables as the server's migrator.
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { describe, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as schema from "@lifeos/core/db/schema";
import { createTestDb } from "@lifeos/core/db/test-db";
import { migrateDevice, migrations } from "./migrate";

const TABLES = `select table_schema || '.' || table_name as t from information_schema.tables
  where table_schema in ('public', 'drizzle') order by 1`;

describe("the device's migrations (DT-60)", () => {
  it("are the repo's drizzle/ as the migrator reads it", () => {
    expect(migrations).toEqual(readMigrationFiles({ migrationsFolder: "drizzle" }));
  });

  it("make the server's tables on an empty database, and run again change nothing", async () => {
    const client = new PGlite();
    const db = drizzle(client, { schema }) as unknown as Db;
    await migrateDevice(db);
    await migrateDevice(db);
    const ref = await createTestDb();
    const mine = (await client.query<{ t: string }>(TABLES)).rows;
    const theirs = (await ref.client.query<{ t: string }>(TABLES)).rows;
    expect(mine).toEqual(theirs);
    const ledger = await client.query<{ n: number }>(
      "select count(*)::int as n from drizzle.__drizzle_migrations",
    );
    expect(ledger.rows[0]!.n).toBe(migrations.length);
    await client.close();
    await ref.close();
  });
});
