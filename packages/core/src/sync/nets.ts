/**
 * core/sync/nets.ts — many changes as one, a row each (`netOf`), and such rows in an order the
 * schema takes (`inOrder`): what a merge (`rebase.ts`; DT-66, ADR-0070) takes back and writes. Pure.
 */
import { getTableConfig } from "drizzle-orm/pg-core";
import { PARENTS_FIRST, type Change } from "../verbs/writer";
import { heldOnce, isCatalog, placeOf } from "./apart";

type Row = Record<string, unknown>;
/** A row as it was and as it is left; null: no row. */
export type Net = { table: string; was: Row | null; left: Row | null };
export type Nets = Map<string, Net>;
const BIN = "deletedAt";
/** How a row lets go what only one may hold: a thing its name, an entry its repeat's day. */
const FREE: Record<string, Row> = {
  catalog_items: { [BIN]: new Date(0) },
  entries: { blockId: null },
};
const holds = (table: string, r: Row | null) =>
  !r || (isCatalog(table) && r[BIN]) ? [] : heldOnce(table, r);

export const same = (a: Row | null, b: Row | null) =>
  JSON.stringify(a) === JSON.stringify(b);
const names = PARENTS_FIRST.map((t) => getTableConfig(t).name);

/** Many changes as one, a row each: as it was before the first, as the last left it. */
export function netOf(list: Change[]): Nets {
  const out: Nets = new Map();
  for (const c of list) {
    const after = new Map(c.after.map((r) => [placeOf(c.table, r), r]));
    const before = new Map(c.before.map((r) => [placeOf(c.table, r), r]));
    for (const p of new Set([...before.keys(), ...after.keys()])) {
      const left = after.get(p) ?? null;
      const had = out.get(p);
      if (had) had.left = left;
      else out.set(p, { table: c.table, was: before.get(p) ?? null, left });
    }
  }
  for (const [p, n] of out) if (same(n.was, n.left)) out.delete(p);
  return out;
}

/**
 * The rows in an order the schema takes: what goes first (a line's place is free again), then what
 * is set or made, parents first; a thing of the catalog goes last, once nothing names it. A name, or
 * a repeat's day, that one leaves and another takes is let go before all (`FREE`): a statement checks
 * them row by row, so in one the order of the rows would decide.
 */
export function inOrder(nets: Iterable<Net>): Change[] {
  const of = new Map<string, Net[]>();
  for (const n of nets) of.set(n.table, [...(of.get(n.table) ?? []), n]);
  const gone = (table: string): Change => ({
    table,
    before: (of.get(table) ?? []).flatMap((n) => (n.left ? [] : [n.was!])),
    after: [],
  });
  const set = (table: string): Change => {
    const some = (of.get(table) ?? []).filter((n) => n.left);
    return {
      table,
      before: some.flatMap((n) => (n.was ? [n.was] : [])),
      after: some.map((n) => n.left!),
    };
  };
  const last = [...names].reverse();
  const freed = Object.entries(FREE).flatMap(([table, free]) => {
    const all = of.get(table) ?? [];
    const by = new Map(all.flatMap((n) => holds(table, n.left).map((k) => [k, n])));
    return all.flatMap((n) => {
      // an entry that goes, goes first
      if (!n.was || (!n.left && !isCatalog(table))) return [];
      if (!holds(table, n.was).some((k) => by.has(k) && by.get(k) !== n)) return [];
      const [was, left] = [n.was, { ...n.was, ...free }];
      n.was = left;
      return [{ table, before: [was], after: [left] }];
    });
  });
  return [
    ...freed,
    ...last.filter((t) => !isCatalog(t)).map(gone),
    ...names.map(set),
    ...last.filter(isCatalog).map(gone),
  ].filter((c) => c.before.length || c.after.length);
}
