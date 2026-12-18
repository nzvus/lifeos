/**
 * scripts/device-migrations.ts — the repo's migrations as one JSON for the device (DT-60, ADR-0070;
 * change 2026-12-18-acqua-local, slice 7): a browser cannot read `drizzle/`, so the worker imports
 * `packages/app/src/device/migrations.json`, the same list Drizzle's migrator reads (`sql`, `hash`,
 * `folderMillis`). Run by `npm run db:generate` after drizzle-kit; `migrate.test.ts` fails when it
 * is out of date. Never edit the JSON by hand.
 */
import { writeFileSync } from "node:fs";
import { readMigrationFiles } from "drizzle-orm/migrator";

const OUT = "packages/app/src/device/migrations.json";
const list = readMigrationFiles({ migrationsFolder: "drizzle" });
writeFileSync(OUT, JSON.stringify(list) + "\n");
console.log(`${OUT}: ${list.length} migrations`);
