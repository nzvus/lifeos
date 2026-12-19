/**
 * core/sync/digest.ts — two copies of his tables compared without their values (change
 * `2026-12-19-read-door` slice 0, Q-600 (a); DT-66): the phone's (`outbox.ts` `readHeld`) and the
 * server's (`load.ts` `readLoad`), both as their JSON text (dates as strings).
 * - `canon`: a row with its keys sorted in depth, so one row is one text whatever its order.
 * - `digestTables`: each table's count and a hash (sha-256 of its rows' texts, sorted): any order
 *   of rows gives one hash.
 * - `diffTables`: for each table whose hashes differ, the keys only on one side and the rows
 *   changed, each with its field names and its `day` — never a value (nothing of his leaves the
 *   compare but ids, names of fields and days).
 * Pure and Node-free (Web Crypto): a device or a script runs it.
 */
import { keyOf, keyText, TABLES } from "../verbs/writer";

type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;
export type Digest = { count: number; hash: string };
/** A row named by its key (the table's primary key as `keyText`) and its day when it has one. */
export type Named = { key: string; day?: string };
export type TableDiff = {
  table: string;
  phone: Digest;
  server: Digest;
  onlyPhone: Named[];
  onlyServer: Named[];
  changed: (Named & { fields: string[] })[];
};

/** The value with every object's keys sorted, in depth (arrays keep their order; a date its JSON). */
export function canon(v: unknown): unknown {
  if (v instanceof Date) return v.toJSON();
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") {
    const out: Row = {};
    for (const k of Object.keys(v).sort()) out[k] = canon((v as Row)[k]);
    return out;
  }
  return v;
}

const text = (v: unknown) => JSON.stringify(canon(v)) ?? "undefined";

async function sha256(s: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function digestOf(rows: Row[]): Promise<Digest> {
  return { count: rows.length, hash: await sha256(rows.map(text).sort().join("\n")) };
}

/** Each table's count and hash. */
export async function digestTables(tables: Tables): Promise<Record<string, Digest>> {
  const out: Record<string, Digest> = {};
  for (const [name, rows] of Object.entries(tables)) out[name] = await digestOf(rows);
  return out;
}

/** A table's key columns: its primary key when it is an owned table, else the whole row. */
function keysOf(table: string): string[] | null {
  const t = TABLES.get(table);
  return t ? keyOf(t) : null;
}

const named = (key: string, row: Row): Named =>
  typeof row["day"] === "string" ? { key, day: row["day"] } : { key };

/**
 * The tables whose hashes differ, each with its rows only here, only there, and changed (the
 * fields that differ); a table on one side only is all «only». Empty: the two are equal.
 */
export async function diffTables(phone: Tables, server: Tables): Promise<TableDiff[]> {
  const out: TableDiff[] = [];
  const names = [...new Set([...Object.keys(server), ...Object.keys(phone)])];
  for (const table of names) {
    const p = phone[table] ?? [];
    const s = server[table] ?? [];
    const dp = await digestOf(p);
    const ds = await digestOf(s);
    if (dp.hash === ds.hash) continue;
    const cols = keysOf(table);
    const keyOfRow = (r: Row) => (cols ? keyText(cols, r) : text(r));
    const byKey = (rows: Row[]) => new Map(rows.map((r) => [keyOfRow(r), r]));
    const mp = byKey(p);
    const ms = byKey(s);
    const d: TableDiff = {
      table,
      phone: dp,
      server: ds,
      onlyPhone: [],
      onlyServer: [],
      changed: [],
    };
    for (const [k, r] of mp) if (!ms.has(k)) d.onlyPhone.push(named(k, r));
    for (const [k, r] of ms) {
      const q = mp.get(k);
      if (!q) {
        d.onlyServer.push(named(k, r));
        continue;
      }
      const fields = [...new Set([...Object.keys(r), ...Object.keys(q)])]
        .filter((f) => text(r[f]) !== text(q[f]))
        .sort();
      if (fields.length) d.changed.push({ ...named(k, r), fields });
    }
    out.push(d);
  }
  return out;
}
