/**
 * core/verbs/row-json.ts — a row as JSON built by the database, as Drizzle would read it: what a
 * write answers when it goes with its line in the list of changes, or with other writes, in one
 * statement (`writer.ts`, `sync/list.ts`).
 */
import { getTableColumns, is, SQL, sql } from "drizzle-orm";
import { getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";

/** A table that holds the owner's rows. */
export type OwnedTable = PgTable & { userId: PgColumn };

/**
 * A row of `table` named `at` (the table or an alias) as JSON built by the database, the same
 * as `JSON.stringify` of the row Drizzle reads: its keys, a timestamp as `toISOString` (ms), a
 * numeric and a date as their text (Q-591 (a)). A column of another kind is refused here.
 */
export function rowJson(table: OwnedTable, at: string): SQL {
  const cols = Object.entries(getTableColumns(table)) as [string, PgColumn][];
  const parts = cols.map(([k, c]) => {
    if (!/^\w+$/.test(k)) throw new Error(`rowJson: the key ${k}`);
    const x = sql`${sql.identifier(at)}.${sql.identifier(c.name)}`;
    const v =
      c.columnType === "PgTimestamp" &&
      (c as unknown as { withTimezone: boolean }).withTimezone
        ? sql`to_char(${x} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
        : c.columnType === "PgNumeric" || c.columnType === "PgDateString"
          ? sql`${x}::text`
          : JSON_AS_IS.has(c.columnType)
            ? x
            : null;
    if (!v) throw new Error(`rowJson: ${at}.${c.name} is a ${c.columnType}, not built`);
    return sql`${sql.raw(`'${k}'`)}, ${v}`;
  });
  return sql`jsonb_build_object(${sql.join(parts, sql`, `)})`;
}
const JSON_AS_IS = new Set([
  "PgUUID",
  "PgText",
  "PgInteger",
  "PgSmallInt",
  "PgBoolean",
  "PgJsonb",
]);

/**
 * RETURNING's fields for `sync/list.ts` `addWithChange`: `a` the row after (the table's, or none),
 * `b` the row before (an SQL value, the table's, or none).
 */
export function json(after: OwnedTable | null, before: OwnedTable | SQL | null) {
  const of = (t: OwnedTable | SQL | null) =>
    t === null
      ? sql`null::jsonb`
      : is(t, SQL)
        ? t
        : rowJson(t as OwnedTable, getTableConfig(t as OwnedTable).name);
  return { a: of(after).as("a"), b: of(before).as("b") } as never;
}
