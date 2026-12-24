/**
 * The entries a transaction wrote (W-237 A1; `reach.ts` T), read from what its own writes answer:
 * the door's `Writer` asks every row it touched back, as it is and as it was
 * (`core/verbs/writer.ts`). A write that does not say each of its rows is not taken, and
 * `memory.ts` then marks its tables whole.
 */
import { COLUMNS, HANGS, type EntryRow } from "./reach";

type Answer = { rows: unknown[]; fields: unknown[] };
type Send = (text: string, params?: unknown[]) => Promise<Answer>;

/** The entries a transaction wrote, as they were and as they are, read from what its writes answer. */
export class Entries {
  readonly rows: EntryRow[] = [];
  /** Made here: all that is under one is made here too. */
  private made = new Set<string>();
  private known = new Set<string>();
  /** Entries told only by a row that hangs from them, and lines by their values. */
  private owners = new Set<string>();
  private lines = new Set<string>();

  /** The one table this write changes, when its answer says each row of it; else null. */
  tableOf(text: string): string | null {
    const m = /^\s*(?:insert into|update|delete from) "(\w+)"/i.exec(text);
    if (!m || !/\breturning\b/i.test(text)) return null;
    const table = m[1]!;
    if (table !== "entries") return table in HANGS ? table : null;
    // a delete takes with it entries it does not answer
    return /^\s*delete/i.test(text) ? null : table;
  }

  /** What a write answered, taken; false when its rows are not all there. */
  take(table: string, text: string, got: Answer): boolean {
    const names = (got.fields as { name: string }[]).map((f) => f.name);
    /** A column's places in the row: as it is, and as it was (`Writer`'s two sides). */
    const places = (c: string) =>
      names.flatMap((n, i) => (n === c || n === `was_${c}` ? [i] : []));
    // a row changed says both sides, as `core/verbs/writer.ts` writes them; one made or gone, one
    const both =
      /^\s*update/i.test(text) || /\bon conflict\b(?!\s+do nothing)/i.test(text);
    if (both && !/"was"/.test(text)) return false;
    const sides = both ? 2 : 1;
    const wanted = table === "entries" ? COLUMNS : [HANGS[table]!.by, "id"];
    const at = wanted.map(places);
    if (
      table === "entries" ? at.some((x) => x.length !== sides) : at[0]!.length !== sides
    )
      return false;
    for (const row of got.rows) {
      const value = (i: number) =>
        Array.isArray(row)
          ? (row as unknown[])[i]
          : // by name, two columns of one name would be one
            names.indexOf(names[i]!) === names.lastIndexOf(names[i]!)
            ? (row as Record<string, unknown>)[names[i]!]
            : undefined;
      for (let side = 0; side < sides; side += 1) {
        const v = at.map((x) => (x[side] === undefined ? null : value(x[side]!)));
        if (v.includes(undefined)) return false;
        if (table !== "entries") {
          if (v[0] === null) continue; // no row before
          if (typeof v[0] !== "string") return false;
          (HANGS[table]!.on === "entries" ? this.owners : this.lines).add(v[0]);
          continue;
        }
        if (v[0] === null) {
          this.made.add(String(value(at[0]![0]!)));
          continue;
        }
        const one = entryOf(v);
        if (!one) return false;
        this.rows.push(one);
        this.known.add(one.id!);
        if (!both) this.made.add(one.id!);
      }
    }
    return true;
  }

  /** The entries not yet read, and all under those written: asked before the commit. */
  async settle(send: Send): Promise<boolean> {
    const list = (ids: string[]) => ids.map((_, i) => `$${i + 1}`).join(", ");
    if (this.lines.size) {
      const ids = [...this.lines];
      const got = await send(
        `select id::text as id, entry_id::text as entry_id from entry_lines where id in (${list(ids)})`,
        ids,
      );
      const rows = got.rows as { id: string; entry_id: string }[];
      if (rows.length !== ids.length) return false;
      for (const r of rows) this.owners.add(r.entry_id);
    }
    const asked = [...new Set([...this.owners, ...this.known])].filter(
      (id) => !this.made.has(id),
    );
    if (!asked.length) return true;
    const got = await send(
      `with recursive under as (
         select id from entries where id in (${list(asked)})
         union select e.id from entries e join under u on e.parent_id = u.id)
       select ${COLUMNS.map((c) => `${c}::text as ${c}`).join(", ")} from entries
         where id in (select id from under)`,
      asked,
    );
    const rows = got.rows as EntryRow[];
    const there = new Set(rows.map((r) => r.id));
    if (asked.some((id) => !there.has(id))) return false;
    this.rows.push(...rows);
    return true;
  }
}

/** An entry's columns as texts, or null when one is not as a condition compares it. */
function entryOf(v: unknown[]): EntryRow | null {
  const out = {} as EntryRow;
  for (const [i, c] of COLUMNS.entries()) {
    const x = v[i];
    if (c === "deleted_at") out[c] = x === null ? null : "gone";
    else if (x === null || typeof x === "string") out[c] = x;
    else return null;
  }
  return out;
}
