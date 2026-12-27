/**
 * core/sync/apart.ts — which of a device's unsent rows hang together (Q-683 (a); DT-66, ADR-0070),
 * so one change refused goes aside alone and the others are sent: a row's place and what it
 * names, the changes that stand on another (`withLater`), one merge's rows as many changes that
 * share nothing (`apart`). Pure, Node-free: a device runs it.
 */
import { keyOf, keyText, TABLES, type Change } from "../verbs/writer";

type Row = Record<string, unknown>;
/** A change of the outbox, its rows revived. */
export type Unsent = { changeId: string; rows: Change[] };

/** A row's place: its table and key. */
export const placeOf = (table: string, r: Row) =>
  table + keyText(keyOf(TABLES.get(table)!), r);
export const isCatalog = (table: string) => /^(catalog_|price_)/.test(table);

/** The columns that say what a row belongs to: with it, it stays or goes. */
const BELONGS = ["entryId", "lineId", "parentId", "fromId", "toId", "movementId"];
export const idIn = (r: Row, k: string) => (typeof r[k] === "string" ? [r[k]] : []);
export const above = (table: string, r: Row) => [
  ...BELONGS.flatMap((k) => idIn(r, k)),
  ...(isCatalog(table) ? idIn(r, "itemId") : []),
];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Every thing a row names, itself too. */
export const named = (r: Row) =>
  Object.entries(r).flatMap(([k, v]) =>
    k !== "userId" && typeof v === "string" && UUID.test(v) ? [v] : [],
  );

/**
 * The changes of `pending` (oldest first) that cannot be sent once those of `out` are not: they
 * themselves, and each later one that writes a row one of them wrote — it holds that row as they
 * left it — or names a thing one of them made. For each, why.
 */
export function withLater(
  pending: Unsent[],
  out: ReadonlyMap<string, string>,
): Map<string, string> {
  const off = new Map<string, string>();
  /** A place written, or a thing made, by a change left out: whose. */
  const of = new Map<string, string>();
  for (const { changeId, rows } of pending) {
    const keys = rows.flatMap((c) =>
      [...c.before, ...c.after].flatMap((r) => [placeOf(c.table, r), ...named(r)]),
    );
    const on = keys.flatMap((k) => of.get(k) ?? [])[0];
    const why = out.get(changeId) ?? (on && `after ${on}`);
    if (!why) continue;
    off.set(changeId, why);
    for (const c of rows) {
      const had = new Set(c.before.map((r) => placeOf(c.table, r)));
      for (const r of [...c.before, ...c.after]) of.set(placeOf(c.table, r), changeId);
      for (const r of c.after)
        if (!had.has(placeOf(c.table, r)))
          for (const id of idIn(r, "id")) of.set(id, changeId);
    }
  }
  return off;
}

/** What two rows may not both hold but in an order (the schema's unique indexes not on an id). */
export const heldOnce = (table: string, r: Row) => [
  ...(table === "catalog_items"
    ? [["name", r["catalog"], r["parentId"], String(r["name"]).toLowerCase()].join()]
    : []),
  ...(table === "entries" && r["blockId"]
    ? [["block", r["day"], r["blockId"]].join()]
    : []),
];

/**
 * The rows as changes that share nothing, each stored or refused without the others, in any
 * order: rows of one thing, or of two where one names the other and both are written here, or
 * where one takes the name the other leaves, stay together. A thing both only name (one cibo in
 * two pasti) and neither writes does not join them.
 */
export function apart(list: Change[]): Change[][] {
  const written = new Set(
    list.flatMap((c) => [...c.before, ...c.after].flatMap((r) => idIn(r, "id"))),
  );
  const up = new Map<string, string>();
  const top = (k: string): string => {
    const u = up.get(k);
    return u === undefined ? k : top(u);
  };
  for (const c of list)
    for (const r of [...c.before, ...c.after]) {
      const own = placeOf(c.table, r);
      const things =
        c.table === "entries" || c.table === "entry_lines"
          ? [...above(c.table, r), ...named(r).filter((id) => written.has(id))]
          : named(r);
      for (const k of [...things, ...heldOnce(c.table, r)]) {
        const [a, b] = [top(own), top(k)];
        if (a !== b) up.set(a, b);
      }
    }
  const out = new Map<string, Change[]>();
  for (const c of list) {
    const parts = new Map<string, Change>();
    for (const side of ["before", "after"] as const)
      for (const r of c[side]) {
        const at = top(placeOf(c.table, r));
        if (!parts.has(at)) parts.set(at, { table: c.table, before: [], after: [] });
        parts.get(at)![side].push(r);
      }
    for (const [at, part] of parts) out.set(at, [...(out.get(at) ?? []), part]);
  }
  return [...out.values()];
}
