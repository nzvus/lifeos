/**
 * core/verbs/net.ts — the changes an undo takes back, folded into one a row for `revertAtOnce`
 * (`writer.ts`, W-250), or its word that they are for the way by row. Pure.
 */
import type { Owner } from "../identity/owner";
import type { OwnedTable } from "./row-json";
import { keyOf, keyText, MOST_VALUES, TABLES, UNDER, type Change } from "./tables";

type Row = Record<string, unknown>;

/** `revertAtOnce` does not take these changes: nothing written, `revertByRow` answers. */
export class OneByOne extends Error {}

/** A row as it was before its change, and as the change left it (null: no row). */
export type Net = { was: Row | null; left: Row | null };

/**
 * The changes as one, by table and key. Only a list that touches each row once: a row touched
 * twice had a version in between, which the way by row writes again and may be refused on (its
 * parent lost by a cascade, its name taken since) — folded away here, the undo would say done
 * with that row's child still lost. With one change a row, both ways write the same versions.
 * One dropped and then added again, where nothing lies under it (a line's values written anew), had
 * no version in between: it is one change.
 */
export function netOf(
  owner: Owner,
  changes: Change[],
): Map<OwnedTable, Map<string, Net>> {
  const out = new Map<OwnedTable, Map<string, Net>>();
  for (const c of changes) {
    const table = TABLES.get(c.table);
    if (!table) throw new OneByOne();
    const keys = keyOf(table);
    const before = new Map(c.before.map((r) => [keyText(keys, r), r]));
    const after = new Map(c.after.map((r) => [keyText(keys, r), r]));
    if (before.size !== c.before.length || after.size !== c.after.length)
      throw new OneByOne();
    const rows = out.get(table) ?? new Map<string, Net>();
    out.set(table, rows);
    for (const k of new Set([...before.keys(), ...after.keys()])) {
      const from = before.get(k) ?? null;
      if (from && from["userId"] !== owner.id) throw new OneByOne();
      const had = rows.get(k);
      const anew = had && !had.left && !from && !UNDER.get(table)?.length;
      if (had && !anew) throw new OneByOne();
      rows.set(k, { was: had ? had.was : from, left: after.get(k) ?? null });
    }
    // read by their keys in one statement, the owner's id with them
    if (rows.size * keys.length >= MOST_VALUES) throw new OneByOne();
  }
  return out;
}
