/**
 * core/read/whole.ts — an entry whole, as one JSON value of the door's statement (`rows.ts`,
 * `columns: ["whole"]`; PAT-114, slice 3d of change 2026-12-19-read-door): every column of the
 * entry and of what hangs from it — its values, its lines with their snapshot, its sets, the links
 * from it, its money — as `readDays` read them table by table (`day/read.ts`). Both the select and
 * the decoder are made from drizzle's own columns (`getTableColumns`), so a column added to a
 * table is read and decoded with no line here: numbers leave as the database's text (exact,
 * DT-10), and each value comes back through its column's own `mapFromDriverValue` (a timestamp
 * a `Date`), as drizzle gives a plain select. The owner's id leaves no row: it is the reader.
 */
import { getTableColumns, sql, type Column, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import {
  entries,
  entryLines,
  entryLineValues,
  entryLinks,
  entryValues,
  moneyMovements,
  trainingSets,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

type Own<T> = Omit<T, "userId">;
export type WholeLine = Own<typeof entryLines.$inferSelect> & {
  values: Own<typeof entryLineValues.$inferSelect>[];
};
export type Whole = {
  entry: Own<typeof entries.$inferSelect>;
  values: Own<typeof entryValues.$inferSelect>[];
  lines: WholeLine[];
  sets: Own<typeof trainingSets.$inferSelect>[];
  links: Own<typeof entryLinks.$inferSelect>[];
  money: Own<typeof moneyMovements.$inferSelect> | null;
};

/** A table's columns but its owner's. */
function ownerless(table: PgTable): [string, Column][] {
  return Object.entries(getTableColumns(table)).filter(([key]) => key !== "userId");
}

/** One row of `table` as a JSON list of its columns in the table's order (no keys: fewer
 * bytes, Neon bills them); a number as its text. */
function row(table: PgTable, more: SQL[] = []): SQL {
  const cells = ownerless(table).map(([, c]) =>
    c.columnType === "PgNumeric" ? sql`${c}::text` : sql`${c}`,
  );
  return sql`json_build_array(${sql.join([...cells, ...more], sql`, `)})`;
}

/** The rows of `table` hanging from `parent` (its key column), as a JSON list in `order`. */
function list(
  table: PgTable,
  key: Column,
  parent: SQL | Column,
  owner: Owner,
  order: SQL,
  more: SQL[] = [],
): SQL {
  return sql`(select coalesce(json_agg(${row(table, more)} order by ${order}), '[]'::json)
    from ${table} where ${key} = ${parent} and ${ownedBy(table as never, owner)})`;
}

/**
 * The entry the select is on (`entry`, its column named whole), whole: a JSON list of the
 * entry, its values, lines (each with its values last), sets, links and money (or null). The
 * lists come in a fixed order (their key's), never the heap's: a value by field, a line and a
 * set by position, a line's value by field, a link by its other end and relation (Q-608 (a)).
 */
export function wholeOf(owner: Owner, entry: (column: string) => SQL): SQL {
  const id = entry("id");
  const lineValues = list(
    entryLineValues,
    entryLineValues.lineId,
    entryLines.id,
    owner,
    sql`${entryLineValues.field}`,
  );
  return sql`json_build_array(
    ${row(entries)},
    ${list(entryValues, entryValues.entryId, id, owner, sql`${entryValues.field}`)},
    ${list(entryLines, entryLines.entryId, id, owner, sql`${entryLines.position}`, [lineValues])},
    ${list(trainingSets, trainingSets.entryId, id, owner, sql`${trainingSets.position}`)},
    ${list(entryLinks, entryLinks.fromId, id, owner, sql`${entryLinks.toId}, ${entryLinks.relation}`)},
    (select ${row(moneyMovements)} from ${moneyMovements}
      where ${moneyMovements.entryId} = ${id} and ${ownedBy(moneyMovements, owner)}))`;
}

/** One JSON list back to drizzle's row, keyed and typed column by column in the table's order
 * (each value through its column's own `mapFromDriverValue`), as a plain select gives it. */
function decode<T>(table: PgTable, cells: unknown[]): T {
  const columns = ownerless(table);
  const out: Record<string, unknown> = {};
  for (const [i, [key, c]] of columns.entries()) {
    const v = cells[i];
    out[key] = v == null ? null : c.mapFromDriverValue(v);
  }
  return out as T;
}

type Cells = unknown[];

/** The JSON value `wholeOf` selects, decoded. */
export function decodeWhole(raw: unknown): Whole {
  const [entry, values, lines, sets, links, money] = raw as [
    Cells,
    Cells[],
    Cells[],
    Cells[],
    Cells[],
    Cells | null,
  ];
  const width = ownerless(entryLines).length;
  return {
    entry: decode(entries, entry),
    values: values.map((v) => decode(entryValues, v)),
    lines: lines.map((l) => ({
      ...decode<Omit<WholeLine, "values">>(entryLines, l),
      values: (l[width] as Cells[]).map((v) => decode(entryLineValues, v)),
    })),
    sets: sets.map((x) => decode(trainingSets, x)),
    links: links.map((x) => decode(entryLinks, x)),
    money: money ? decode(moneyMovements, money) : null,
  };
}
