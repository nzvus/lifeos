/**
 * Loads a v2 file into a database for an owner (the v2 replace's core,
 * ADR-0052's contract). Tables go in dependency order (`V2_TABLES`); inside a
 * table that points at itself (items, entries, blocks) parents go before
 * their children. Every row gets the owner; ISO strings become timestamps.
 * One transaction: a file that breaks a rule of the schema loads nothing.
 * `replaceFile` first takes out every row the owner has in those tables
 * (never the account and sign-in tables), in the same transaction: if the
 * load fails, what was there stays. A file made before the cicli moved to the catalog
 * (v1's conversion, a v2 export before 0006) gets their catalog rows first (`withCycleItems`).
 * An item's `basedOnId` is provenance only (core/catalog/family.ts) and may close a loop — a
 * meal based on its own variant, his export of 6 Nov — so it is written after the rows are in,
 * and unhooked before they go (DT-40, DT-41). A file made before his varianti became children (his
 * export of 27 Nov 06:01; R-333) gets them converted as `npm run variants:kin` did (`withoutVariants`).
 * The replace also empties the owner's list of changes (DT-66, Q-590 (a)): a device's mark is then
 * gone from it, so the device loads everything again at its next sync (`sync/list.ts`).
 */
import { and, eq, getTableColumns, getTableName, sql, type Column } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT, PgTable } from "drizzle-orm/pg-core";
import type { V2File, V2TableKey, V2Tables } from "./export-file";
import { V2_TABLES, withCycleItems, type Legacy } from "./export-file";
import { changes } from "../db/schema/changes";
import { variantsToKin, type FamilyItem, type Part } from "../catalog/family";

const SELF: Partial<Record<V2TableKey, string[]>> = {
  catalog_items: ["parentId"],
  entries: ["parentId"],
};
/** References that order nothing: written after the table's rows, emptied before they go. */
const LATER: Partial<Record<V2TableKey, string[]>> = {
  catalog_items: ["basedOnId"],
};
const CHUNK = 500;

/** Parents before children, for a table whose rows point at rows of the same table. */
export function parentsFirst<T extends Record<string, unknown>>(
  rows: readonly T[],
  refs: readonly string[],
): T[] {
  const byId = new Map(rows.map((r) => [String(r["id"]), r]));
  const done = new Set<string>();
  const out: T[] = [];
  const visit = (r: T, path: Set<string>) => {
    const id = String(r["id"]);
    if (done.has(id)) return;
    if (path.has(id)) throw new Error(`a loop of references through ${id}`);
    path.add(id);
    for (const k of refs) {
      const p = r[k];
      if (typeof p === "string" && byId.has(p)) visit(byId.get(p)!, path);
    }
    path.delete(id);
    done.add(id);
    out.push(r);
  };
  for (const r of rows) visit(r, new Set());
  return out;
}

type Row = Record<string, unknown>;

/**
 * An old file's variant meals as kin (R-333, `variantsToKin`): each one's lines replaced by the base
 * × 1 and what it adds (or its resolved lines), its parent cleared, its base kept as `basedOnId`.
 * The foods every meal counts stay the same. A file with none comes back as it is. Pure.
 */
export function withoutVariants<
  T extends { catalog_items: unknown[]; catalog_parts: unknown[] },
>(tables: T): T {
  const rows = tables.catalog_items as Row[];
  const meals = new Map<string, FamilyItem>(
    rows
      .filter((r) => r["catalog"] === "recipe")
      .map((r) => [
        String(r["id"]),
        {
          id: String(r["id"]),
          catalog: "recipe",
          parentId: typeof r["parentId"] === "string" ? r["parentId"] : null,
        },
      ]),
  );
  const parts = tables.catalog_parts as Row[];
  const own = new Map<string, Part[]>();
  for (const r of [...parts].sort(
    (a, b) => Number(a["position"]) - Number(b["position"]),
  ))
    own.set(String(r["itemId"]), [
      ...(own.get(String(r["itemId"])) ?? []),
      {
        partItemId: String(r["partItemId"]),
        quantity: (r["quantity"] as string | null) ?? null,
        unit: (r["unit"] as string | null) ?? null,
        defaults: (r["defaults"] as Record<string, unknown>) ?? {},
      },
    ]);
  const plans = variantsToKin(meals, (id) => own.get(id) ?? []);
  if (plans.length === 0) return tables;
  const by = new Map(plans.map((p) => [p.id, p]));
  return {
    ...tables,
    catalog_items: rows.map((r) => {
      const p = by.get(String(r["id"]));
      return p ? { ...r, parentId: null, basedOnId: p.baseId } : r;
    }),
    catalog_parts: [
      ...parts.filter((r) => !by.has(String(r["itemId"]))),
      // every row gets the owner when it goes in (insertAll)
      ...plans.flatMap((p) =>
        p.lines.map((l, position) => ({ itemId: p.id, position, ...l })),
      ),
    ],
  };
}

type AnyDb = PgDatabase<PgQueryResultHKT, Record<string, unknown>>;
type Tx = Parameters<Parameters<AnyDb["transaction"]>[0]>[0];

export async function loadFile(db: AnyDb, file: V2File, userId: string): Promise<void> {
  await db.transaction((tx) => insertAll(tx, file, userId));
}

/** The owner's rows in the v2 tables taken out, then the file loaded: one transaction. */
export async function replaceFile(
  db: AnyDb,
  file: V2File,
  userId: string,
): Promise<void> {
  await replaceTables(db, prepared(file), userId);
}

/**
 * The same with tables already in today's shape (a device's first load, DT-66: the server's rows
 * as they are, no old file's conversion): the owner's rows and list of changes taken out, these
 * loaded, one transaction.
 */
export async function replaceTables(
  db: AnyDb,
  tables: V2Tables,
  userId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(changes).where(eq(changes.userId, userId));
    for (const key of (Object.keys(V2_TABLES) as V2TableKey[]).reverse()) {
      const table = V2_TABLES[key] as PgTable & { userId: Column };
      const refs = SELF[key];
      if (!refs) {
        await tx.delete(table).where(eq(table.userId, userId));
        continue;
      }
      // A table pointing at itself: the rows nothing points at first, until none is left
      // (unhooking the references instead would break the live-name index).
      const name = sql.identifier(getTableName(table));
      const cols = getTableColumns(table);
      for (const l of LATER[key] ?? [])
        await tx.execute(
          sql`update ${name} set ${sql.identifier(cols[l]!.name)} = null
            where user_id = ${userId} and ${sql.identifier(cols[l]!.name)} is not null`,
        );
      const pointed = sql.join(
        refs.map((r) => sql`c.${sql.identifier(cols[r]!.name)} = t.id`),
        sql` or `,
      );
      for (;;) {
        const gone = await tx.execute(
          sql`delete from ${name} t where t.user_id = ${userId} and not exists (
            select 1 from ${name} c where c.user_id = ${userId} and (${pointed}))
            returning t.id`,
        );
        const n = Array.isArray(gone)
          ? gone.length
          : ((gone as { rows?: unknown[] }).rows?.length ?? 0);
        if (n === 0) break;
      }
    }
    await insertTables(tx, tables, userId);
  });
}

/** A file's tables in today's shape: an old file's cicli and varianti converted. */
function prepared(file: V2File): V2Tables {
  // an old file's Piano tables (gone since 0011) only make its cicli; they are not loaded
  return withoutVariants(
    withCycleItems(
      file.tables,
      file.tables as unknown as Legacy,
      file.exportedAt || new Date().toISOString(),
    ),
  );
}

async function insertAll(tx: Tx, file: V2File, userId: string): Promise<void> {
  await insertTables(tx, prepared(file), userId);
}

async function insertTables(tx: Tx, tables: V2Tables, userId: string): Promise<void> {
  {
    for (const key of Object.keys(V2_TABLES) as V2TableKey[]) {
      const table = V2_TABLES[key];
      const columns = getTableColumns(table);
      const dates = Object.entries(columns)
        .filter(([, c]) => c.columnType === "PgTimestamp")
        .map(([k]) => k);
      let rows = tables[key] as Record<string, unknown>[];
      const self = SELF[key];
      if (self) rows = parentsFirst(rows, self);
      const later = LATER[key] ?? [];
      const ready = rows.map((r) => {
        const row: Record<string, unknown> = { ...r, userId };
        for (const l of later) row[l] = null;
        for (const d of dates)
          if (typeof row[d] === "string") row[d] = new Date(row[d] as string);
        return row;
      });
      for (let i = 0; i < ready.length; i += CHUNK)
        await tx
          .insert(table)
          .values(ready.slice(i, i + CHUNK) as (typeof table)["$inferInsert"][]);
      const own = table as PgTable & { id: Column; userId: Column };
      // the row's own `updatedAt` set with it: else Drizzle's `$onUpdate` stamps it now, and the
      // rows loaded are not the rows sent (a device's first load, DT-66; a restore)
      const stamped = "updatedAt" in columns;
      for (const l of later)
        for (const [i, r] of rows.entries())
          if (typeof r[l] === "string")
            await tx
              .update(table)
              .set({
                [l]: r[l],
                ...(stamped && { updatedAt: ready[i]!["updatedAt"] }),
              } as never)
              .where(and(eq(own.id, r["id"]), eq(own.userId, userId)));
    }
  }
}
