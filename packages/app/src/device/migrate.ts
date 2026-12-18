/**
 * The repo's migrations applied on the device's database (DT-60, ADR-0070; change
 * `2026-12-18-acqua-local`, slice 7): the same list and the same ledger
 * (`drizzle.__drizzle_migrations`) as Drizzle's migrator, read from `migrations.json`
 * (`scripts/device-migrations.ts`), since a browser cannot read `drizzle/`. A migration already
 * applied is skipped by its time, as on the server. Node-free: it runs in the worker.
 */
import type { Db } from "@lifeos/core/db/db";
import MIGRATIONS from "./migrations.json";

type Migration = { sql: string[]; bps: boolean; folderMillis: number; hash: string };
type Migrator = {
  dialect: {
    migrate: (m: Migration[], session: unknown, config: object) => Promise<void>;
  };
  session: unknown;
};

export const migrations = MIGRATIONS as Migration[];

export async function migrateDevice(db: Db): Promise<void> {
  const d = db as unknown as Migrator;
  await d.dialect.migrate(migrations, d.session, {});
}
