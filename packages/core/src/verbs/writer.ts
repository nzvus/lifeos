/**
 * core/verbs/writer.ts — the one place of `core` that writes rows (PAT-24, the path's step 4):
 * a verb run by the door (`door.ts`) gets a Writer and writes through it only.
 *
 * Every method is scoped by the owner (`ownedBy`: isolation at the data boundary, ADR-0057) and
 * reads the rows it touches as they were in the same statement as its write (Q-574 (a)), so the
 * door knows each change it made — its rows before and after, keyed by the table's primary key. `revert` puts them back as they were, and
 * refuses when one has changed since, or when a row it would delete has a later row under it
 * (how «Annulla» uses it: Q-544, Q-572 (a)).
 *
 * `addLater`, `changeLater`, `dropLater` (W-280 (5)): a write whose rows the verb does not need
 * back waits, and goes with the next ones in one statement; the door sends the last ones, with the
 * verb's line in the list when no lock is taken out of turn (`send`). Nothing is read past a write that waits: `db` refuses.
 */
import {
  and,
  eq,
  getTableColumns,
  inArray,
  or,
  SQL,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { alias, getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import { whole } from "../db/whole";
import { OWNED_TABLES } from "../account/export";
import { ownedBy, type Owner } from "../identity/owner";
import { addChange, addTogether, addWithChange, sideOf, writeName } from "../sync/list";
import { json, names, rowJson, side, sides, type OwnedTable } from "./row-json";
import { pastOf } from "./past-of";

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
const UNDER: Map<PgTable, Under[]> = new Map();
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

/** The rows of these keys, in one condition. */
function byKeys(table: OwnedTable, rows: Row[]): SQL {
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

/**
 * A write that waits; `adds`: it frees no key; `checked`: the database looks at another table's rows
 * when its statement ends, and waits for one another command holds.
 */
type Waiting = { table: OwnedTable; write: SQLWrapper; adds: boolean; checked: boolean };

/**
 * A changed row is held as it is read: when another command had it, `where` is judged again on the
 * row that one left, so an entry ticked «done» meanwhile is no more one «still planned» (W-287).
 * Without it the update waits, then writes on what it had read before the wait.
 */
const HELD = "no key update";

export class Writer {
  readonly changes: Change[] = [];
  private writes = 0;
  /** The writes that wait, in their order (`addLater`). */
  private waiting: Waiting[] = [];
  constructor(
    private readonly on: Db,
    readonly owner: Owner,
    /**
     * `once`: run with no transaction, so a second write is refused before it runs (Q-577 (a));
     * `listAs`: its write and its line in the list of changes, under this name, are one
     * statement (Q-591 (a); `once` only: a line is a verb's whole change).
     */
    private readonly opts: { once?: boolean; listAs?: string | undefined } = {},
  ) {
    if (opts.listAs !== undefined && !opts.once)
      throw new Error("a Writer lists its writes only for a verb that writes once");
  }

  /**
   * The door's transaction: reads go through it too, so they see the verb's own writes. Refused
   * while a write waits, which a read would not see: `send` first.
   */
  get db(): Db {
    if (this.waiting.length)
      throw new Error("a read after a write that waits: send it first (W-280 (5))");
    return this.on;
  }

  /**
   * The writes that wait, sent in one statement; `line`: the verb's line in the list too, every
   * change it made (the door's, at the verb's end), in the same statement when it may.
   */
  async send(line?: { device: string; changeId?: string }) {
    const waiting = this.waiting.splice(0);
    // the line holds the owner's lock: it comes after every row another command may hold
    const apart = !waiting.length || waiting.some((w) => w.checked);
    if (waiting.length) {
      const writes = waiting.map(({ table, write }) => ({
        table: getTableConfig(table).name,
        write,
      }));
      const all = line && !apart ? { ...line, earlier: this.changes } : undefined;
      const got = await addTogether(this.on, this.owner, writes, all);
      this.changes.push(...got.map(revive));
    }
    if (line && apart) await addChange(this.on, this.owner, this.changes, line);
  }

  private wait(it: Waiting) {
    if (this.opts.once)
      throw new Error("a verb that writes once has no write to wait for (W-280 (5))");
    this.waiting.push(it);
  }

  /**
   * `add`, sent with the next writes: its rows are not answered, so a row other rows name is given
   * its id. It goes after the writes of its table that wait: a key one of them frees is free.
   */
  async addLater<T extends OwnedTable>(
    table: T,
    rows: Omit<T["$inferInsert"], "userId">[],
  ) {
    if (!rows.length) return;
    const before = this.waiting.flatMap((w, i) =>
      w.table === table && !w.adds
        ? [sql`(select count(*) from ${writeName(i)}) >= 0`]
        : [],
    );
    const { id } = this.owner;
    // the database runs a statement's writes in no said order: the first row's owner is known
    // only once those have run
    const last = sql`case when ${sql.join(before, sql` and `)} then ${id}::uuid end`;
    const own = rows.map((r, i) => ({
      ...r,
      userId: before.length && i === 0 ? last : id,
    }));
    const insert = this.on.insert(table).values(own as T["$inferInsert"][]);
    const write = insert.returning(json(table, null));
    this.wait({ table, write, adds: true, checked: true });
  }

  /**
   * `change`, sent with the next writes. One statement cannot write a row twice: a table with a
   * write that waits is sent first. `where` reads the rows as they are before the writes that wait.
   */
  async changeLater<T extends OwnedTable>(
    table: T,
    where: SQL,
    set: Partial<T["$inferInsert"]>,
  ) {
    await this.apart(table);
    const own = getTableColumns(table) as Record<string, PgColumn>;
    const keys = keyOf(table);
    const name = getTableConfig(table).name;
    // the row before, whole, as it is once held (`change`)
    const was = this.on
      .select({
        ...Object.fromEntries(keys.map((k) => [k, sql`${own[k]}`.as(`was_${k}`)])),
        row: rowJson(table, name).as("was_row"),
      })
      .from(table as PgTable)
      .where(this.where(table, where))
      .for(HELD)
      .as("was");
    const old = was as unknown as Record<string, SQL>;
    const q = this.on
      .update(table)
      .set(set as never)
      .from(was)
      .where(and(ownedBy(table, this.owner), ...keys.map((k) => eq(own[k]!, old[k]!))));
    const write = q.returning(json(table, sql`${old["row"]}`));
    this.wait({ table, write, adds: false, checked: names(table, set) });
  }

  /** `drop`, sent with the next writes; a table with a write that waits is sent first. */
  async dropLater(table: OwnedTable, where: SQL) {
    await this.apart(table);
    const q = this.on.delete(table).where(this.where(table, where));
    const write = q.returning(json(null, table));
    this.wait({ table, write, adds: false, checked: UNDER.has(table) });
  }

  private async apart(table: OwnedTable) {
    if (this.waiting.some((w) => w.table === table)) await this.send();
  }

  /** The write with its line in the list, one statement; its rows noted as read back. */
  private async listed(table: OwnedTable, write: SQLWrapper): Promise<Change | null> {
    const name = getTableConfig(table).name;
    const got = await addWithChange(this.db, this.owner, this.opts.listAs!, name, write);
    if (!got) return null;
    const c = revive(got);
    this.note(table, c.before, c.after);
    return c;
  }

  /** Before a write sent now: those that wait go first, in their order. */
  private async write() {
    if (this.waiting.length) await this.send();
    if (this.opts.once && this.writes++ > 0)
      throw new Error("a verb that writes once wrote twice: drop its `once` (Q-577 (a))");
  }

  private where(table: OwnedTable, where?: SQL): SQL {
    return where ? and(ownedBy(table, this.owner), where)! : ownedBy(table, this.owner);
  }

  private note(table: OwnedTable, before: Row[], after: Row[]) {
    if (before.length || after.length)
      this.changes.push({ table: getTableConfig(table).name, before, after });
  }

  /**
   * Inserts the rows as the owner's; answers them as stored. `orNothing`: a row whose key is
   * already there is left as it is and not answered (two pages making the same row at once).
   */
  async add<T extends OwnedTable>(
    table: T,
    rows: Omit<T["$inferInsert"], "userId">[],
    opts: { orNothing?: boolean } = {},
  ) {
    if (!rows.length) return [] as T["$inferSelect"][];
    await this.write();
    const own = rows.map((r) => ({ ...r, userId: this.owner.id }));
    const insert = this.db.insert(table).values(own as T["$inferInsert"][]);
    if (this.opts.listAs !== undefined) {
      const q = opts.orNothing ? insert.onConflictDoNothing() : insert;
      const c = await this.listed(table, q.returning(json(table, null)));
      return (c?.after ?? []) as T["$inferSelect"][];
    }
    const after = (await (
      opts.orNothing ? insert.onConflictDoNothing() : insert
    ).returning()) as T["$inferSelect"][];
    this.note(table, [], after as Row[]);
    return after;
  }

  /**
   * Adds the row its screen made the id of (`made`) once (ADR-0070): there already, asked again
   * after a lost answer, it takes what `row` says now. `live`: which of them still
   * stand; one deleted since is not brought back, a new row is added.
   */
  async addMade<T extends OwnedTable & { id: PgColumn }>(
    table: T,
    made: string | null,
    row: Omit<T["$inferInsert"], "userId" | "id">,
    live?: SQL,
  ): Promise<T["$inferSelect"]> {
    type New = Omit<T["$inferInsert"], "userId">;
    if (made) {
      const [first] = await this.add(table, [{ ...row, id: made } as unknown as New], {
        orNothing: true,
      });
      if (first) return first;
      const [had] = await this.change(
        table,
        and(eq(table.id, made), live)!,
        row as unknown as Partial<T["$inferInsert"]>,
      );
      if (had) return had;
    }
    const [one] = await this.add(table, [row as unknown as New]);
    return one!;
  }

  /** Updates the owner's rows that match; answers them as stored. */
  async change<T extends OwnedTable>(
    table: T,
    where: SQL,
    set: Partial<T["$inferInsert"]>,
  ) {
    await this.write();
    if (this.opts.listAs !== undefined)
      throw new Error(
        "change: not built for a verb that writes once and lists (Q-591 (a))",
      );
    // one statement (Q-574 (a)): the rows as they were come from the update's own FROM, read
    // and held before its write; named `was_…`, so a column a `set` names still means the row
    // being set
    const cols = Object.entries(getTableColumns(table)) as [string, PgColumn][];
    const was = this.db
      .select(
        Object.fromEntries(
          cols.map(([k, c]) => [k, sql`${c}`.mapWith(c).as(`was_${c.name}`)]),
        ),
      )
      .from(table as PgTable)
      .where(this.where(table, where))
      .for(HELD)
      .as("was");
    const own = getTableColumns(table) as Record<string, PgColumn>;
    const old = was as unknown as Record<string, PgColumn>;
    const both = (await this.db
      .update(table)
      .set(set as never)
      .from(was)
      .where(
        and(ownedBy(table, this.owner), ...keyOf(table).map((k) => eq(own[k]!, old[k]!))),
      )
      .returning(sides(table, (k) => old[k]))) as Row[];
    const after = both.map((r) => side(table, r, "a.")) as T["$inferSelect"][];
    this.note(
      table,
      both.map((r) => side(table, r, "b.")),
      after as Row[],
    );
    return after;
  }

  /** Deletes the owner's rows that match; answers how many went. */
  async drop(table: OwnedTable, where: SQL): Promise<number> {
    await this.write();
    // one statement: the delete answers the rows it took (Q-574 (a))
    if (this.opts.listAs !== undefined) {
      const q = this.db.delete(table).where(this.where(table, where));
      const c = await this.listed(table, q.returning(json(null, table)));
      return c?.before.length ?? 0;
    }
    const before = (await this.db
      .delete(table)
      .where(this.where(table, where))
      .returning()) as Row[];
    this.note(table, before, []);
    return before.length;
  }

  /**
   * Inserts the row, or on a conflict of `target` (the primary key unless named: a unique
   * index) sets `set` — an SQL value may read the row. Only the owner's row is set: a key held
   * by another owner's row throws, and the door's transaction leaves nothing.
   */
  async put<T extends OwnedTable>(
    table: T,
    row: Omit<T["$inferInsert"], "userId">,
    set: Partial<Record<keyof T["$inferInsert"], unknown>>,
    target?: (keyof T["$inferInsert"] & string)[],
  ) {
    await this.write();
    const own = { ...row, userId: this.owner.id } as Row;
    const cols = getTableColumns(table) as Record<string, PgColumn>;
    const keys = target ?? keyOf(table);
    // one statement (Q-574 (a)): the owner's row as it was, read by a sub-select per column in
    // RETURNING — it sees the statement's snapshot, before the statement's own write
    const old = getTableColumns(alias(table, "was")) as Record<string, PgColumn>;
    const at = and(
      eq(old["userId"]!, this.owner.id),
      ...keys.map((k) => eq(old[k]!, own[k])),
    );
    const from = sql`${sql.identifier(getTableConfig(table).name)} as "was"`;
    const q = this.db
      .insert(table)
      .values(own as T["$inferInsert"])
      .onConflictDoUpdate({
        target: keys.map((k) => cols[k]!),
        set: set as never,
        setWhere: ownedBy(table, this.owner),
      });
    if (this.opts.listAs !== undefined) {
      const was = sql`(select ${rowJson(table, "was")} from ${from} where ${at})`;
      const c = await this.listed(table, q.returning(json(table, was)));
      if (!c)
        throw new Error(`put: ${getTableConfig(table).name}, a row of another owner`);
      return c.after[0] as T["$inferSelect"];
    }
    const [both] = (await q.returning(
      sides(table, (k, c) =>
        sql`(select "was".${sql.identifier(c.name)} from ${from} where ${at})`.mapWith(c),
      ),
    )) as Row[];
    // the key is taken by a row that is not the owner's: nothing was set, the verb stops
    if (!both)
      throw new Error(`put: ${getTableConfig(table).name}, a row of another owner`);
    const after = side(table, both, "a.") as T["$inferSelect"];
    const prior = side(table, both, "b.");
    const before = keyOf(table).every((k) => prior[k] != null) ? [prior] : [];
    this.note(table, before, [after as Row]);
    return after;
  }

  /**
   * Whole rows of the owner as they were, one statement (`revert`): set where the key is there,
   * inserted where it is not. `before`: those there now, as the caller read and locked them in
   * this transaction. Answers how many it wrote: a key held by another owner's row is not set.
   */
  async putBack(table: OwnedTable, rows: Row[], before: Row[]): Promise<number> {
    await this.write();
    const cols = getTableColumns(table) as Record<string, PgColumn>;
    const keys = keyOf(table);
    const set = Object.entries(cols)
      .filter(([k]) => !keys.includes(k))
      .map(([k, c]) => [k, sql`excluded.${sql.identifier(c.name)}`]);
    const after = (await this.db
      .insert(table)
      .values(rows as never)
      .onConflictDoUpdate({
        target: keys.map((k) => cols[k]!),
        set: Object.fromEntries(set) as never,
        setWhere: ownedBy(table, this.owner),
      })
      .returning()) as Row[];
    this.note(table, before, after);
    return after.length;
  }
}

export type Reverted = { ok: true } | { ok: false; refused: "changed" };

/**
 * Puts every row the changes touched back as it was, last change first, in one transaction:
 * an added row is deleted, a changed one set back, a dropped one inserted again. Refused when a
 * row is no longer as the change left it, or when an added row has a row under it (by a foreign
 * key) that the changes do not name — a later write, which the delete would take with it by the
 * cascade (Q-572 (a)).
 *
 * It writes through a Writer, so its own rows are recorded as any verb's: `into` gets them
 * once it commits — a device's «Annulla» reaches the server as any write (PAT-24, ADR-0070
 * amended 18 Dec), and reverting them puts the change back. They go to the list of changes
 * in the same transaction, as the door's (DT-66, `sync/list.ts`). What was eaten before the changes
 * still says what it said, whatever came after them (`keepUndone`).
 *
 * Two ways to one answer (W-250): `revertAtOnce` writes a statement a table; what it does not
 * take — a refusal, an order it cannot keep — it leaves whole to `revertByRow`, which answers it.
 * `way`: the test asks for the second alone.
 */
export async function revert(
  db: Db,
  owner: Owner,
  changes: Change[],
  into?: Change[],
  way: "at once" | "by row" = "at once",
): Promise<Reverted> {
  try {
    // the revert first: `into?.push(…)` would skip its argument when no list is given
    const byRow = () => revertByRow(db, owner, changes);
    const wrote =
      way === "by row"
        ? await byRow()
        : await revertAtOnce(db, owner, changes).catch((e: unknown) => {
            if (e instanceof OneByOne || pgError(e)?.code.startsWith("23"))
              return byRow();
            throw e;
          });
    into?.push(...wrote);
    return { ok: true };
  } catch (e) {
    // a row put back finds its place taken since: changed too
    const code = pgError(e)?.code;
    if (e instanceof Changed || code === "23505")
      return { ok: false, refused: "changed" };
    // a row put back finds the one it belongs to removed since: changed too; any other is ours
    if (code === "23503" && (await parentGone(db, owner, changes)))
      return { ok: false, refused: "changed" };
    throw e;
  }
}

/**
 * Whether a row the changes put back points to one that is gone, and by another's write: these
 * changes neither dropped it by name, nor could have by the cascade of a row they dropped (a list
 * that lost a row so does not say it: our fault, thrown). Asked after a 23503, the transaction
 * undone. The one case left thrown though another's: an entry dropped under another entry, which
 * nothing but a revert does.
 */
async function parentGone(db: Db, owner: Owner, changes: Change[]): Promise<boolean> {
  const taken = new Set<PgTable>();
  const take = (table: PgTable) => {
    for (const { child, goes } of UNDER.get(table) ?? [])
      if (goes && !taken.has(child)) {
        taken.add(child);
        take(child);
      }
  };
  for (const c of changes) {
    const table = TABLES.get(c.table)!;
    const left = new Set(c.after.map((r) => keyText(keyOf(table), r)));
    if (c.before.some((r) => !left.has(keyText(keyOf(table), r)))) take(table);
  }
  for (const [name, up] of TABLES) {
    if (taken.has(up)) continue;
    const own = getTableColumns(up) as Record<string, PgColumn>;
    for (const { child, cols, parent } of UNDER.get(up) ?? []) {
      const fields = Object.entries(getTableColumns(child));
      const held = cols.map((c) => fields.find(([, x]) => x.name === c.name)![0]);
      const back = new Set(
        changes
          .filter((c) => c.table === name)
          .flatMap((c) => c.before.map((r) => keyText(parent, r))),
      );
      for (const c of changes) {
        if (TABLES.get(c.table) !== child) continue;
        for (const row of c.before) {
          if (held.some((k) => row[k] == null) || back.has(keyText(held, row))) continue;
          const at = and(...parent.map((k, i) => eq(own[k]!, row[held[i]!])));
          const [there] = await db
            .select({ one: sql`1` })
            .from(up as PgTable)
            .where(and(ownedBy(up, owner), at));
          if (!there) return true;
        }
      }
    }
  }
  return false;
}

class Changed extends Error {}

/** `revertAtOnce` does not take these changes: nothing written, `revertByRow` answers. */
class OneByOne extends Error {}

/** The most values a statement of `revertAtOnce` holds (Postgres takes 65.535). */
const MOST = 60_000;
const same = (a: Row | null, b: Row | null) => JSON.stringify(a) === JSON.stringify(b);

/** A row as it was before its change, and as the change left it (null: no row). */
type Net = { was: Row | null; left: Row | null };

/**
 * The changes as one, by table and key. Only a list that touches each row once: a row touched
 * twice had a version in between, which the way by row writes again and may be refused on (its
 * parent lost by a cascade, its name taken since) — folded away here, the undo would say done
 * with that row's child still lost. With one change a row, both ways write the same versions.
 */
function netOf(owner: Owner, changes: Change[]): Map<OwnedTable, Map<string, Net>> {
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
      if (rows.has(k)) throw new OneByOne();
      if (from && from["userId"] !== owner.id) throw new OneByOne();
      rows.set(k, { was: from, left: after.get(k) ?? null });
    }
    if (rows.size * Object.keys(getTableColumns(table)).length > MOST)
      throw new OneByOne();
  }
  return out;
}

/** The owned tables, each after those its rows point to. */
export const PARENTS_FIRST: OwnedTable[] = [];
{
  const put = (t: OwnedTable, path: OwnedTable[]) => {
    if (path.includes(t) || PARENTS_FIRST.includes(t)) return;
    for (const [up, list] of UNDER)
      if (up !== t && list.some((u) => u.child === t))
        put(up as OwnedTable, [...path, t]);
    PARENTS_FIRST.push(t);
  };
  for (const t of TABLES.values()) put(t, []);
}

/**
 * `revertByRow`'s answer in a few statements: the rows read and locked at once, then a write a
 * table of what the changes come to. The rows to delete go first, so a name or a place they
 * hold is free again; last when one of them has a row under it that moves back to its old
 * parent. Children leave before their parents and come back after them, so every row is written
 * by name here, none by a cascade.
 */
function revertAtOnce(db: Db, owner: Owner, changes: Change[]): Promise<Change[]> {
  const device = sideOf(db);
  return whole(db, async (t) => {
    const w = new Writer(t, owner);
    const net = netOf(owner, changes);
    const keepPast = await pastOf(w, changes);
    const order = PARENTS_FIRST.filter((table) => net.has(table));
    const now = new Map<OwnedTable, Map<string, Row>>();
    for (const table of order) {
      const rows = net.get(table)!;
      const some = [...rows.values()]
        .map((n) => n.left ?? n.was)
        .filter((r): r is Row => r !== null);
      const found = some.length
        ? ((await t
            .select()
            .from(table as PgTable)
            .where(and(ownedBy(table, owner), byKeys(table, some)))
            .for("update")) as Row[])
        : [];
      const keys = keyOf(table);
      const live = new Map(found.map((r) => [keyText(keys, r), r]));
      for (const [k, n] of rows)
        if (!same(live.get(k) ?? null, n.left)) throw new OneByOne();
      now.set(table, live);
    }
    const goes = (table: OwnedTable) =>
      [...net.get(table)!.values()]
        .filter((n): n is { was: null; left: Row } => n.left !== null && n.was === null)
        .map((n) => n.left);
    let moved = false;
    for (const table of order) {
      const gone = goes(table);
      if (!gone.length) continue;
      for (const { child, cols, parent } of UNDER.get(table) ?? []) {
        const at = or(
          ...gone.map((r) => and(...cols.map((c, i) => eq(c, r[parent[i]!])))),
        );
        const found = (await t
          .select()
          .from(child as PgTable)
          .where(and(ownedBy(child, owner), at))) as Row[];
        const rows = net.get(child);
        const keys = keyOf(child);
        for (const row of found) {
          const n = rows?.get(keyText(keys, row));
          if (!n) throw new OneByOne();
          moved ||= n.was !== null;
        }
        // a row to be put back under one that goes: no order keeps both
        const names = Object.entries(getTableColumns(child));
        const held = cols.map((c) => names.find(([, x]) => x.name === c.name)![0]);
        const ids = new Set(gone.map((r) => keyText(parent, r)));
        for (const n of rows?.values() ?? [])
          if (n.was && ids.has(keyText(held, n.was))) throw new OneByOne();
      }
    }
    const dropAll = async () => {
      for (const table of [...order].reverse()) {
        const gone = goes(table);
        if (gone.length && (await w.drop(table, byKeys(table, gone))) !== gone.length)
          throw new OneByOne();
      }
    };
    if (!moved) await dropAll();
    for (const table of order) {
      const back = [...net.get(table)!].filter(([, n]) => n.was && !same(n.was, n.left));
      if (!back.length) continue;
      const live = back
        .map(([k]) => now.get(table)!.get(k))
        .filter((r): r is Row => r !== undefined);
      const rows = back.map(([, n]) => n.was!);
      if ((await w.putBack(table, rows, live)) !== rows.length) throw new OneByOne();
    }
    if (moved) await dropAll();
    await keepPast();
    await addChange(t, owner, w.changes, { device });
    return w.changes;
  });
}

/** Whether a row of the owner lies under `rows` of `table` that the changes do not name. */
async function hasUnder(
  t: Db,
  owner: Owner,
  table: OwnedTable,
  rows: Row[],
  named: Set<string>,
): Promise<boolean> {
  for (const { child, cols, parent } of UNDER.get(table) ?? []) {
    const at = or(...rows.map((r) => and(...cols.map((c, i) => eq(c, r[parent[i]!])))));
    const found = (await t
      .select()
      .from(child as PgTable)
      .where(and(ownedBy(child, owner), at))) as Row[];
    const name = getTableConfig(child).name;
    if (found.some((row) => !named.has(name + keyText(keyOf(child), row)))) return true;
  }
  return false;
}

/** Rows only added that nothing can point to, taken away together this many at a time. */
const TOGETHER = 5_000;

/**
 * These rows held as they are read, a tick being saved waited for (W-287); refused when one is no
 * longer as the change left it.
 */
async function holdAsLeft(t: Db, owner: Owner, table: OwnedTable, rows: Row[]) {
  const found = (await t
    .select()
    .from(table as PgTable)
    .where(and(ownedBy(table, owner), byKeys(table, rows)))
    .for("update")) as Row[];
  const keys = keyOf(table);
  const live = new Map(found.map((r) => [keyText(keys, r), r]));
  if (rows.some((r) => !same(live.get(keyText(keys, r)) ?? null, r))) throw new Changed();
}

/**
 * A statement a row, last change first; `revertAtOnce` is held to it (`revert.db.test.ts`). Rows
 * only added to a table nothing points to go together, each checked as left: no order among them
 * can matter, and a join keeps thousands (`catalog/keep-past.ts`).
 */
function revertByRow(db: Db, owner: Owner, changes: Change[]): Promise<Change[]> {
  // every row the changes leave: each is checked as left before the transaction ends
  const named = new Set(
    changes.flatMap((c) => {
      const table = TABLES.get(c.table);
      return table ? c.after.map((r) => c.table + keyText(keyOf(table), r)) : [];
    }),
  );
  const device = sideOf(db);
  return whole(db, async (t) => {
    const w = new Writer(t, owner);
    const keepPast = await pastOf(w, changes);
    for (const c of [...changes].reverse()) {
      const table = TABLES.get(c.table);
      if (!table) throw new Error(`revert: ${c.table} is not an owned table`);
      const keys = keyOf(table);
      const alone = !c.before.length && !UNDER.get(table)?.length;
      for (let i = 0; i < c.after.length; i += TOGETHER) {
        const some = c.after.slice(i, i + TOGETHER);
        await holdAsLeft(t, owner, table, some);
        if (alone) await w.drop(table, byKeys(table, some));
      }
      if (alone) continue;
      const was = new Map(c.before.map((r) => [keyText(keys, r), r]));
      const gone = c.after.filter((row) => !was.has(keyText(keys, row)));
      if (gone.length && (await hasUnder(t, owner, table, gone, named)))
        throw new Changed();
      for (const row of gone) await w.drop(table, byKey(table, row));
      const added = new Set(c.after.map((r) => keyText(keys, r)));
      for (const row of c.before) {
        if (row["userId"] !== owner.id) throw new Error("revert: a row of another owner");
        if (added.has(keyText(keys, row)))
          await w.change(table, byKey(table, row), row as never);
        else await w.add(table, [row as never]);
      }
    }
    await keepPast();
    await addChange(t, owner, w.changes, { device });
    return w.changes;
  });
}
