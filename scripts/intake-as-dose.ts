/**
 * His intakes into one shape (FD-64; his «yc» on Q-132 (a) and Q-145 (a)): the moves of
 * `core/food/intake-moves.ts`. An intake that points to a meal saved forgets it; a
 * meal holding only ingredients presa a dosi, with only the app's ruolo, becomes an
 * intake. Nothing is deleted but that auto ruolo. Dry run by default; --write writes,
 * in one transaction. Running it twice writes nothing the second time.
 *
 *   npm run intake:dose -- --export <lifeos-…json>      a dry run on an export, no database
 *   npm run intake:dose -- --email <email> [--write]    on the database (DATABASE_URL)
 */
import { readFileSync } from "node:fs";
import { and, eq, inArray } from "drizzle-orm";
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryValues,
} from "../packages/core/src/db/schema";
import { intakeMoves } from "../packages/core/src/food/intake-moves";
import { ownerByEmailForLocalScript } from "../packages/core/src/identity/local-admin";
import { ownedBy } from "../packages/core/src/identity/owner";

const args = process.argv.slice(2);
const arg = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const exportFile = arg("--export");
const email = arg("--email");
const write = args.includes("--write");

type T = Parameters<typeof intakeMoves>[0];
const show = (t: T, names: Map<string, string>, days: Map<string, string>) => {
  const r = intakeMoves(t);
  const lines = (id: string) =>
    t.lines
      .filter((l) => l.entryId === id)
      .map((l) => names.get(l.itemId ?? "") ?? "?")
      .join(" + ");
  console.log(`${r.unlink.length} assunzioni forget their pasto salvato:`);
  const by = new Map<string, number>();
  for (const id of r.unlink) {
    const e = t.entries.find((x) => x.id === id)!;
    const k = names.get(e.itemId!) ?? "?";
    by.set(k, (by.get(k) ?? 0) + 1);
  }
  for (const [k, n] of by) console.log(`  ${n} × «${k}»`);
  console.log(`${r.toIntake.length} pasti become assunzioni:`);
  for (const id of r.toIntake) console.log(`  ${days.get(id)} · ${lines(id)}`);
  console.log(`${r.kept.length} kept as pasti:`);
  for (const k of r.kept) console.log(`  ${days.get(k.id)} · ${lines(k.id)} — ${k.why}`);
  return r;
};

if (exportFile) {
  const t = JSON.parse(readFileSync(exportFile, "utf8")).tables;
  const names = new Map<string, string>(
    t.catalog_items.map((i: { id: string; name: string }) => [i.id, i.name]),
  );
  const days = new Map<string, string>(
    t.entries.map((e: { id: string; day: string }) => [e.id, e.day]),
  );
  show(
    {
      entries: t.entries,
      lines: t.entry_lines,
      items: t.catalog_items,
      values: t.catalog_values,
      entryValues: t.entry_values,
    },
    names,
    days,
  );
  console.log("dry run on the export: nothing written");
  process.exit(0);
}

if (!email) {
  console.error("usage: intake-as-dose --export <file> | --email <email> [--write]");
  process.exit(2);
}
const db = process.env.DATABASE_URL
  ? createDb(process.env.DATABASE_URL)
  : process.env.PGLITE_DIR
    ? await createLocalDb(process.env.PGLITE_DIR)
    : null;
if (!db) {
  console.error("set DATABASE_URL or PGLITE_DIR (.env.local)");
  process.exit(2);
}
const owner = await ownerByEmailForLocalScript(db, email);
if (!owner) {
  console.error("no account with that email");
  process.exit(1);
}
const items = await db
  .select({ id: catalogItems.id, catalog: catalogItems.catalog, name: catalogItems.name })
  .from(catalogItems)
  .where(ownedBy(catalogItems, owner));
const t: T = {
  entries: await db
    .select({
      id: entries.id,
      kind: entries.kind,
      itemId: entries.itemId,
      deletedAt: entries.deletedAt,
    })
    .from(entries)
    .where(and(ownedBy(entries, owner), inArray(entries.kind, ["meal", "intake"]))),
  lines: await db
    .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
    .from(entryLines)
    .where(ownedBy(entryLines, owner)),
  items,
  values: await db
    .select({
      itemId: catalogValues.itemId,
      field: catalogValues.field,
      num: catalogValues.num,
      bool: catalogValues.bool,
    })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        inArray(catalogValues.field, ["intake", "caffeine", "creatine", "taurine"]),
      ),
    ),
  entryValues: await db
    .select({
      entryId: entryValues.entryId,
      field: entryValues.field,
      text: entryValues.text,
    })
    .from(entryValues)
    .where(ownedBy(entryValues, owner)),
};
const days = new Map(
  (
    await db
      .select({ id: entries.id, day: entries.day })
      .from(entries)
      .where(ownedBy(entries, owner))
  ).map((e) => [e.id, String(e.day)]),
);
const r = show(t, new Map(items.map((i) => [i.id, i.name])), days);
if (!write || r.unlink.length + r.toIntake.length === 0) {
  console.log(
    r.unlink.length + r.toIntake.length
      ? "dry run: nothing written (add --write to write it)"
      : "nothing to do",
  );
  process.exit(0);
}
await db.transaction(async (tx) => {
  if (r.unlink.length)
    await tx
      .update(entries)
      .set({ itemId: null })
      .where(and(ownedBy(entries, owner), inArray(entries.id, r.unlink)));
  if (r.toIntake.length) {
    await tx
      .update(entries)
      .set({ kind: "intake" })
      .where(and(ownedBy(entries, owner), inArray(entries.id, r.toIntake)));
    for (const f of ["role", "roleSource"])
      await tx
        .delete(entryValues)
        .where(
          and(
            ownedBy(entryValues, owner),
            inArray(entryValues.entryId, r.toIntake),
            eq(entryValues.field, f),
          ),
        );
  }
});
console.log(
  `written: ${r.unlink.length} unlinked, ${r.toIntake.length} pasti → assunzioni`,
);
process.exit(0);
