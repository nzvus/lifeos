/**
 * core/verbs/tables.ts — the owned tables as the Writer knows them (`writer.ts`): each by its SQL
 * name, its key, the tables whose rows lie under its own, and a change of their rows read back
 * from JSON.
 */
import { and, eq, getTableColumns, inArray, or, type SQL } from "drizzle-orm";
import { getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import { OWNED_TABLES } from "../account/export";
import type { OwnedTable } from "./row-json";

type Row = Record<string, unknown>;
/** The rows one write touched, before and after (an added row has no before, a dropped no after). */
export type Change = { table: string; before: Row[]; after: Row[] };

/** The owned tables by their SQL name (a change names its table so). */
export const TABLES: Map<string, OwnedTable> = new Map(
  Object.values(OWNED_TABLES).map((t) => [getTableConfig(t).name, t as OwnedTable]),
);

/** The table's primary key, as its columns' keys in the row Drizzle answers. */
export function keyOf(table: OwnedTable): string[] {
  const cols = Object.entries(getTableColumns(table));
  const single = cols.filter(([, c]) => c.primary).map(([k]) => k);
  if (single.length) return single;
  const pk = getTableConfig(table).primaryKeys[0];
  if (!pk) throw new Error(`${getTableConfig(table).name}: no primary key`);
  const names = new Set(pk.columns.map((c) => c.name));
  return cols.filter(([, c]) => names.has(c.name)).map(([k]) => k);
}

export const keyText = (keys: string[], row: Row) =>
  JSON.stringify(keys.map((k) => row[k]));

/**
 * A foreign key into a table: the table under it, its columns, and the parent's keys they hold;
 * `goes`: a row under a dropped one goes with it, by the cascade.
 */
type Under = { child: OwnedTable; cols: PgColumn[]; parent: string[]; goes: boolean };

/**
 * Each owned table's foreign keys into it, from the owned tables (every such key is in one: each
 * holds `user_id` beside the parent's id, so a row under one of his is his).
 */
export const UNDER: Map<PgTable, Under[]> = new Map();
for (const child of TABLES.values())
  for (const fk of getTableConfig(child).foreignKeys) {
    const ref = fk.reference();
    const names = Object.entries(getTableColumns(ref.foreignTable));
    const parent = ref.foreignColumns.map(
      (f) => names.find(([, c]) => c.name === f.name)![0],
    );
    const list = UNDER.get(ref.foreignTable) ?? [];
    list.push({ child, cols: ref.columns, parent, goes: fk.onDelete === "cascade" });
    UNDER.set(ref.foreignTable, list);
  }

export function byKey(table: OwnedTable, row: Row): SQL {
  const cols = getTableColumns(table) as Record<string, PgColumn>;
  return and(...keyOf(table).map((k) => eq(cols[k]!, row[k])))!;
}

/** The most values one statement takes: from 32.768 PGlite, the phone's too, answers nothing, then or after (Postgres 65.535). */
export const MOST_VALUES = 32_767;

/** These rows in as few parts as one statement each may write, the owner's id beside them. */
export function parts(table: OwnedTable, rows: Row[]): Row[][] {
  const columns = Object.keys(getTableColumns(table)).length;
  const each = Math.floor((MOST_VALUES - 1) / columns);
  return Array.from({ length: Math.ceil(rows.length / each) }, (_, i) =>
    rows.slice(i * each, (i + 1) * each),
  );
}

/** The rows of these keys, in one condition. */
export function byKeys(table: OwnedTable, rows: Row[]): SQL {
  const [key, more] = keyOf(table);
  if (more) return or(...rows.map((r) => byKey(table, r)))!;
  const col = (getTableColumns(table) as Record<string, PgColumn>)[key!]!;
  return inArray(
    col,
    rows.map((r) => r[key!]),
  );
}

/** A change read back from JSON (a sealed «Annulla», the list of changes): its timestamps as dates again, as the Writer read them. */
export function revive(change: Change): Change {
  const table = TABLES.get(change.table);
  if (!table) throw new Error(`${change.table} is not an owned table`);
  const dates = Object.entries(getTableColumns(table))
    .filter(([, c]) => c.dataType === "date")
    .map(([k]) => k);
  // the keys in the table's order, as Drizzle answers a row: JSON from the database (jsonb) has
  // its own, and `revert` compares a row by its JSON
  const order = Object.keys(getTableColumns(table));
  const row = (r: Row) => {
    const out: Row = {};
    for (const k of order) if (k in r) out[k] = r[k];
    Object.assign(out, r);
    for (const k of dates) if (typeof out[k] === "string") out[k] = new Date(out[k]);
    return out;
  };
  return {
    table: change.table,
    before: change.before.map(row),
    after: change.after.map(row),
  };
}
