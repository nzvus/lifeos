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
import { and, eq, getTableColumns, not, SQL, sql, type SQLWrapper } from "drizzle-orm";
import { alias, getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { together, type Answers, type Asked } from "../db/together";
import { Stale } from "../db/whole";
import { ownedBy, type Owner } from "../identity/owner";
import {
  addChange,
  addTogether,
  addWithChange,
  lockAsked,
  lockOwner,
  writeName,
} from "../sync/list";
import { json, names, rowJson, side, sides, type OwnedTable } from "./row-json";
import { byKey, keyOf, keyText, revive, TABLES, UNDER, type Change } from "./tables";

export { PARENTS_FIRST, revert, type Reverted } from "./revert";
export { byKey, keyOf, keyText, revive, TABLES, type Change };

type Row = Record<string, unknown>;

/**
 * A write that waits; `adds`: it frees no key; `checked`: the database looks at another table's rows
 * when its statement ends, and waits for one another command holds.
 */
type Waiting = {
  table: OwnedTable;
  write: SQLWrapper;
  adds: boolean;
  checked: boolean;
  last?: boolean;
};

/**
 * A changed row is held as it is read: when another command had it, `where` is judged again on the
 * row that one left, so an entry ticked «done» meanwhile is no more one «still planned» (W-287).
 * Without it the update waits, then writes on what it had read before the wait.
 */
const HELD = "no key update";
/** How often a `put` runs when another command changed its row while it waited (W-287 (6)): far more than ever meet. */
const TRIES = 50;

/**
 * These rows, of these columns (each by its key in the row), as a table `x` of the statement: one
 * value however many they are, where a value a cell stops at 32.767 (`tables.ts` `MOST_VALUES`).
 */
export function rowsIn(cols: readonly (readonly [string, PgColumn])[], rows: Row[]): SQL {
  const of = rows.map((r) => Object.fromEntries(cols.map(([k, c]) => [c.name, r[k]])));
  const typed = cols.map(
    ([, c]) => sql`${sql.identifier(c.name)} ${sql.raw(c.getSQLType())}`,
  );
  return sql`jsonb_to_recordset(${JSON.stringify(of)}::jsonb) as "x"(${sql.join(typed, sql`, `)})`;
}

export class Writer {
  readonly changes: Change[] = [];
  private writes = 0;
  /** The writes that wait, in their order (`addLater`). */
  private waiting: Waiting[] = [];
  /** The owner's lock is held, since a read that saw this last line of the list (`underLock`). */
  private locked: { seen: string | null } | null = null;
  /** The rows this command holds to its end, by id (`holds`); null: the verb said of none. */
  private held: Set<string> | null = null;
  constructor(
    private readonly on: Db,
    readonly owner: Owner,
    /**
     * `once`: run with no transaction, so a second write is refused before it runs (Q-577 (a));
     * `listAs`: its write and its line in the list of changes, under this name, are one
     * statement (Q-591 (a); `once` only: a line is a verb's whole change).
     * `guess`: the whole verb may run again, so its lock may go with its read (`underLock`).
     */
    private readonly opts: {
      once?: boolean;
      listAs?: string | undefined;
      guess?: boolean;
    } = {},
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
   * These selects with the owner's lock held, for what must still be so at the write: one statement
   * with the lock in it, when the verb may run again should another command have come between
   * (W-286 (2); `lockAsked`); else the lock first.
   */
  async underLock<Q extends Record<string, Asked>>(
    parts: Q,
    /** As `together`'s. */
    names?: readonly SQL[],
  ): Promise<Answers<Q>> {
    if (!this.locked && this.opts.guess) {
      const { lock, ...read } = await together<Record<string, Asked>>(
        this.db,
        {
          ...parts,
          lock: lockAsked(this.db, this.owner),
        },
        names,
      );
      this.locked = { seen: (lock as { seen: string }[])[0]!.seen };
      return read as Answers<Q>;
    }
    if (!this.locked) await lockOwner(this.db, this.owner);
    this.locked ??= { seen: null };
    return together(this.db, parts, names);
  }

  /**
   * These rows are locked by this command, at least as a foreign key locks them (`key share`), so no
   * other can be writing their key: from here a write that waits and names only these, or rows it
   * adds itself, waits for nobody when its statement ends, and the verb's line may go with it
   * (`send`). Never said of a row only read: the line's lock would be held while that one is waited
   * for, by a command that may be waiting for the lock (W-287).
   */
  holds(ids: readonly string[]) {
    this.held = new Set([...(this.held ?? []), ...ids]);
  }

  /** Whether the database may wait for a row these name; the owner's own row nobody takes. */
  private waitsFor(table: OwnedTable, rows: Row[]): boolean {
    const { held } = this;
    if (!held) return true;
    const own = Object.entries(getTableColumns(table)) as [string, PgColumn][];
    const keys = getTableConfig(table)
      .foreignKeys.flatMap((fk) => fk.reference().columns)
      .map((c) => own.find(([, x]) => x.name === c.name)![0]);
    const names = keys.filter((k) => k !== "userId");
    return rows.some((r) => names.some((k) => r[k] != null && !held.has(String(r[k]))));
  }

  /** Whether what it read under the lock may be older than the lock. */
  get guessed(): boolean {
    return this.locked?.seen != null;
  }

  /**
   * The writes that wait, sent in one statement; `line`: the verb's line in the list too, every
   * change it made (the door's, at the verb's end), in the same statement when it may; `held`: the
   * verb has locked the rows it writes already, so it may with a write that is `checked` too.
   */
  async send(as?: { device: string; changeId?: string; held?: true }) {
    const line = as && { ...as, seen: this.locked?.seen ?? null };
    const waiting = this.waiting.splice(0);
    // the line holds the owner's lock: it comes after every row another command may hold
    const apart = !waiting.length || (!as?.held && waiting.some((w) => w.checked));
    if (waiting.length) {
      const writes = waiting.map(({ table, write, last = false }) => ({
        table: getTableConfig(table).name,
        write,
        last,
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
    for (const r of rows as Row[]) if (r["id"]) this.held?.add(String(r["id"]));
    this.wait({ table, write, adds: true, checked: this.waitsFor(table, rows) });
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
    const checked = names(table, set) && this.waitsFor(table, [set]);
    this.wait({ table, write, adds: false, checked });
  }

  /**
   * `drop`, sent with the next writes; a table with a write that waits is sent first. `last`: in the
   * list it comes after them all, where one of them moves a row from under these.
   */
  async dropLater(table: OwnedTable, where: SQL, last = false) {
    await this.apart(table);
    const q = this.on.delete(table).where(this.where(table, where));
    const write = q.returning(json(null, table));
    this.wait({ table, write, adds: false, checked: UNDER.has(table), last });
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
    const name = sql.identifier(getTableConfig(table).name);
    const from = sql`${name} as "was"`;
    // a row added has no before (`xmax` 0: nobody's), though the snapshot still holds one that
    // another command deleted during the wait
    const prior = and(at, sql`${name}.xmax <> 0`);
    // the row it sets is the newest, waited for; the one it answers as before is the snapshot's,
    // from ahead of the wait. Only when the two are one version (`xmin`: who wrote it) is it set
    const seen = sql`${name}.xmin = (select "was".xmin from ${from} where ${at})`;
    const q = this.db
      .insert(table)
      .values(own as T["$inferInsert"])
      .onConflictDoUpdate({
        target: keys.map((k) => cols[k]!),
        set: set as never,
        setWhere: and(ownedBy(table, this.owner), seen)!,
      });
    const once = async (): Promise<T["$inferSelect"] | undefined> => {
      if (this.opts.listAs !== undefined) {
        const was = sql`(select ${rowJson(table, "was")} from ${from} where ${prior})`;
        const c = await this.listed(table, q.returning(json(table, was)));
        return c?.after[0] as T["$inferSelect"] | undefined;
      }
      const [both] = (await q.returning(
        sides(table, (k, c) =>
          sql`(select "was".${sql.identifier(c.name)} from ${from} where ${prior})`.mapWith(
            c,
          ),
        ),
      )) as Row[];
      if (!both) return undefined;
      const after = side(table, both, "a.") as T["$inferSelect"];
      const old = side(table, both, "b.");
      const before = keyOf(table).every((k) => old[k] != null) ? [old] : [];
      this.note(table, before, [after as Row]);
      return after;
    };
    // nothing set: another command wrote the row during the wait, and a statement begun now sees
    // it. Each try lost is a save of another's that landed, so the tries end as those do
    for (let n = 1; n <= TRIES; n += 1) {
      const after = await once();
      if (after) return after;
      if (
        n > 1 &&
        (await this.anothers(table, and(...keys.map((k) => eq(cols[k]!, own[k])))!))
      )
        throw new Error(`put: ${getTableConfig(table).name}, a row of another owner`);
    }
    throw new Stale(`put: ${getTableConfig(table).name}, a row changed at every try`);
  }

  /** Whether the row there is another owner's: said, never read. */
  private async anothers(table: OwnedTable, at: SQL): Promise<boolean> {
    const [row] = await this.db
      .select({ one: sql`1` })
      .from(table as PgTable)
      .where(and(at, not(ownedBy(table, this.owner))));
    return !!row;
  }

  /**
   * Whole rows of the owner as they were (`revert`), sent with the next writes: set where the key is
   * there, inserted where it is not. `before`: those there now, as the caller read and locked them in
   * this transaction. A key held by another owner's row is not set, nor one another command added
   * since (W-287): its row is in no change. They go as one value, however many, once the writes that
   * wait have run: a place one of those leaves is free.
   */
  async putBackLater(table: OwnedTable, rows: Row[], before: Row[]) {
    const own = Object.entries(getTableColumns(table)) as [string, PgColumn][];
    const keys = keyOf(table);
    const target = own.filter(([k]) => keys.includes(k)).map(([, c]) => c);
    const set = own
      .filter(([k]) => !keys.includes(k))
      .map(([k, c]) => [k, sql`excluded.${sql.identifier(c.name)}`]);
    const name = sql.identifier(getTableConfig(table).name);
    const its = target.map((c) => {
      const col = sql.identifier(c.name);
      return sql`"was".${col} = ${name}.${col}`;
    });
    const was = sql`(select ${rowJson(table, "was")} from ${name} as "was" where ${and(...its)})`;
    const held = new Set(before.map((r) => keyText(keys, r)));
    const isHeld = (r: Row) => held.has(keyText(keys, r));
    const insert = (some: Row[]) => {
      const ran = this.waiting.map(
        (_, i) => sql` and (select count(*) from ${writeName(i)}) >= 0`,
      );
      return this.on
        .insert(table)
        .select(sql`select * from ${rowsIn(own, some)} where true${sql.join(ran)}`);
    };
    const wait = (write: SQLWrapper, adds: boolean) =>
      this.wait({ table, write, adds, checked: true });
    // the held ones first: a place one of them leaves is free for a row inserted
    const there = rows.filter(isHeld);
    if (there.length) {
      const q = insert(there).onConflictDoUpdate({
        target,
        set: Object.fromEntries(set) as never,
        setWhere: ownedBy(table, this.owner),
      });
      wait(q.returning(json(table, was)), false);
    }
    const gone = rows.filter((r) => !isHeld(r));
    if (gone.length)
      wait(
        insert(gone).onConflictDoNothing({ target }).returning(json(table, null)),
        true,
      );
  }

  /** `putBackLater`, sent now; answers how many it wrote. */
  async putBack(table: OwnedTable, rows: Row[], before: Row[]): Promise<number> {
    const from = this.changes.length;
    await this.putBackLater(table, rows, before);
    await this.send();
    return this.changes.slice(from).reduce((n, c) => n + c.after.length, 0);
  }
}
