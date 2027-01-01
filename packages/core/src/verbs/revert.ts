/**
 * core/verbs/revert.ts — «Annulla» (Q-544, Q-572 (a)): the rows some changes touched put back as they
 * were, through a Writer (`writer.ts`), which gives it out.
 */
import { and, eq, getTableColumns, or, sql, type SQL } from "drizzle-orm";
import { getTableConfig, type PgColumn, type PgTable } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import { entryLineValues, settings } from "../db/schema";
import { together, type Asked } from "../db/together";
import { whole } from "../db/whole";
import { ownedBy, type Owner } from "../identity/owner";
import { addChange, sideOf } from "../sync/list";
import { netOf, OneByOne } from "./net";
import { pastOf, pastUndoing } from "./past-of";
import type { OwnedTable } from "./row-json";
import { onSettingsNow, settingsNow } from "./settings-net";
import { byKey, byKeys, keyOf, keyText, TABLES, UNDER, type Change } from "./tables";
import { rowsIn, Writer } from "./writer";

type Row = Record<string, unknown>;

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
 * still says what it said, whatever came after them (`keep-past.ts`). Of the settings only what the
 * changes moved goes back (`settings-net.ts`).
 *
 * Two ways to one answer (W-250): `revertAtOnce` reads once and writes once; what it does not
 * take — a refusal, an order it cannot keep — it leaves whole to `revertByRow`, which answers it.
 * `way`: the test asks for the second alone.
 */
export async function revert(
  db: Db,
  owner: Owner,
  told: Change[],
  into?: Change[],
  way: "at once" | "by row" = "at once",
): Promise<Reverted> {
  try {
    // the revert first: `into?.push(…)` would skip its argument when no list is given
    const byRow = async () =>
      revertByRow(db, owner, await onSettingsNow(db, owner, told));
    const wrote =
      way === "by row"
        ? await byRow()
        : await revertAtOnce(db, owner, told).catch((e: unknown) => {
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
    if (code === "23503" && (await parentGone(db, owner, told)))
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

const same = (a: Row | null, b: Row | null) => JSON.stringify(a) === JSON.stringify(b);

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

/** The rows whose `cols` are one of these, `keys` in their order: one value of the statement. */
const among = (cols: readonly PgColumn[], keys: readonly string[], rows: Row[]): SQL =>
  sql`(${sql.join([...cols], sql`, `)}) in (select * from ${rowsIn(
    cols.map((c, i) => [keys[i]!, c] as const),
    rows,
  )})`;
const ofKeys = (table: OwnedTable, rows: Row[]) => {
  const cols = getTableColumns(table) as Record<string, PgColumn>;
  const keys = keyOf(table);
  return among(
    keys.map((k) => cols[k]!),
    keys,
    rows,
  );
};

/**
 * `revertByRow`'s answer in two statements: all it looks at, then all it writes, his list's line with
 * it. The rows to delete go first, so a name or a place they hold is free again; one that has a row under
 * it moving back to its old parent goes too, as the cascade looks once the statement has written all; in
 * the list its table's come last, for the other device writes it one change at a time, and no other's: what
 * a line keeps may go and come back in one undo.
 * Children leave before their parents and come back after them, so every row is written by name here,
 * none by a cascade. What the lines eaten keep is in both (`undoing`).
 *
 * Another command at the same moment (W-287) has written its rows before its line, which takes the
 * owner's lock. So the rows are held first, as they are once it ends (a tick being saved is waited
 * for), and the lock comes after them, as in every command: its part is the last of the read. What it
 * left in the other tables the same statement may not see, but its line is one more in the list, and
 * the undo runs again (`underLock`); then, or inside a transaction, the rows are held in a statement
 * ahead of the lock's.
 */
async function revertAtOnce(db: Db, owner: Owner, told: Change[]): Promise<Change[]> {
  const device = sideOf(db);
  const others = told.filter((c) => c.table !== "settings");
  const rest = netOf(owner, others);
  const named = new Map(
    [...rest].map(([table, rows]) => [
      table,
      [...rows.values()].map((n) => (n.left ?? n.was)!),
    ]),
  );
  if (others.length < told.length) named.set(settings, [{ userId: owner.id }]);
  const order = PARENTS_FIRST.filter((table) => named.get(table)?.length);
  if (!order.length) return [];
  const goes = (net: typeof rest, table: OwnedTable) =>
    [...(net.get(table)?.values() ?? [])].flatMap((n): Row[] =>
      n.left && !n.was ? [n.left] : [],
    );
  /** Each foreign key into a table some rows go from. */
  const below = order.flatMap((table) => {
    const gone = goes(rest, table);
    if (!gone.length) return [];
    return (UNDER.get(table) ?? []).map(({ child, cols, parent }) => {
      const own = Object.entries(getTableColumns(child)) as [string, PgColumn][];
      // the key's own columns are another kind, with no type of theirs
      const its = cols.map((c) => own.find(([, x]) => x.name === c.name)!);
      return { table, child, its, parent, gone };
    });
  });

  return whole(db, async (t, first) => {
    const w = new Writer(t, owner, { guess: first });
    const held: Record<string, Asked> = Object.fromEntries(
      order.map((table, i) => [
        `held${i}`,
        t
          .select()
          .from(table as PgTable)
          .where(and(ownedBy(table, owner), ofKeys(table, named.get(table)!)))
          .for("update"),
      ]),
    );
    const under: Record<string, Asked> = Object.fromEntries(
      below.map(({ child, its, parent, gone }, i) => {
        const own = getTableColumns(child) as Record<string, PgColumn>;
        const keys = Object.fromEntries(keyOf(child).map((k) => [k, own[k]!]));
        const at = among(
          its.map(([, c]) => c),
          parent,
          gone,
        );
        return [
          `under${i}`,
          t
            .select(keys)
            .from(child as PgTable)
            .where(and(ownedBy(child, owner), at)),
        ];
      }),
    );
    const past = await pastUndoing(w, others);
    const beside = { ...under, ...past?.asked };
    const read = (
      first
        ? await w.underLock({ ...held, ...beside })
        : {
            ...(await together(t, held)),
            ...(Object.keys(beside).length ? await w.underLock(beside) : {}),
          }
    ) as Record<string, Row[]>;

    const now = new Map(order.map((table, i) => [table, read[`held${i}`]!]));
    const changes = settingsNow(owner, told, now.get(settings)?.[0]);
    const net = netOf(owner, changes);
    // what a line keeps of the food it leaves goes; where a row of its comes back there, it is set to that
    const letGo = (past?.letGo(read) ?? []).filter((r) => {
      const k = keyText(keyOf(entryLineValues), r);
      const back = net.get(entryLineValues)!.get(k);
      const isIt = (x: Row) => keyText(keyOf(entryLineValues), x) === k;
      if (back) back.left = now.get(entryLineValues)!.find(isIt) ?? null;
      return !back;
    });
    for (const table of order) {
      const keys = keyOf(table);
      const live = new Map(now.get(table)!.map((r) => [keyText(keys, r), r]));
      for (const [k, n] of net.get(table)!)
        if (!same(live.get(k) ?? null, n.left)) throw new OneByOne();
    }
    /** The tables whose rows go last in the list: one still has a row under it that moves, or that goes last. */
    const last = new Set<OwnedTable>();
    // children first, as they leave: what is under a table is known before it
    for (const [i, { table, child, its, parent, gone }] of [
      ...below.entries(),
    ].reverse()) {
      const rows = net.get(child);
      const keys = keyOf(child);
      for (const row of read[`under${i}`]!) {
        const n = rows?.get(keyText(keys, row));
        if (!n) throw new OneByOne();
        if (n.was || last.has(child)) last.add(table);
      }
      // a row to be put back under one that goes: no order keeps both
      const held = its.map(([k]) => k);
      const ids = new Set(gone.map((r) => keyText(parent, r)));
      for (const n of rows?.values() ?? [])
        if (n.was && ids.has(keyText(held, n.was))) throw new OneByOne();
    }
    // a row moved back under one of its own table that is made again: the list says the moves first
    for (const table of order)
      for (const { child, cols, parent } of UNDER.get(table) ?? []) {
        if (child !== table) continue;
        const own = Object.entries(getTableColumns(child));
        const held = cols.map((c) => own.find(([, x]) => x.name === c.name)![0]);
        const all = [...net.get(table)!.values()];
        const made = new Set(
          all.flatMap((n) => (n.was && !n.left ? [keyText(parent, n.was)] : [])),
        );
        if (all.some((n) => n.was && n.left && made.has(keyText(held, n.was))))
          throw new OneByOne();
      }

    const toWrite: string[] = [];
    const will = (table: OwnedTable, rows: Row[]) => {
      const name = getTableConfig(table).name;
      for (const r of rows) toWrite.push(name + keyText(keyOf(table), r));
      return rows.length > 0;
    };
    for (const table of [...order].reverse()) {
      const gone = [...goes(net, table), ...(table === entryLineValues ? letGo : [])];
      if (will(table, gone))
        await w.dropLater(table, ofKeys(table, gone), last.has(table));
    }
    for (const table of order) {
      const rows = [...net.get(table)!.values()].flatMap((n): Row[] =>
        n.was && !same(n.was, n.left) ? [n.was] : [],
      );
      if (will(table, rows)) await w.putBackLater(table, rows, now.get(table)!);
    }
    const rows = order.map((table): Change => {
      const all = [...net.get(table)!.values()];
      return {
        table: getTableConfig(table).name,
        before: all.flatMap((n): Row[] => (n.left ? [n.left] : [])),
        after: all.flatMap((n): Row[] => (n.was ? [n.was] : [])),
      };
    });
    await past?.keep(read, rows);
    await w.send({ device, held: true });
    const wrote = new Set(
      w.changes.flatMap((c) => {
        const keys = keyOf(TABLES.get(c.table)!);
        return [...c.before, ...c.after].map((r) => c.table + keyText(keys, r));
      }),
    );
    if (toWrite.some((k) => !wrote.has(k))) throw new OneByOne();
    return w.changes;
  });
}

/**
 * Those of `rows` that a row the changes name still points to, by a key that stops their delete (a
 * marca made, the lines moved to it); null when a row the changes do not name lies under one.
 */
async function heldBelow(
  t: Db,
  owner: Owner,
  table: OwnedTable,
  rows: Row[],
  named: Set<string>,
): Promise<Row[] | null> {
  const held = new Set<Row>();
  for (const { child, cols, parent, goes } of UNDER.get(table) ?? []) {
    const at = or(...rows.map((r) => and(...cols.map((c, i) => eq(c, r[parent[i]!])))));
    const found = (await t
      .select()
      .from(child as PgTable)
      .where(and(ownedBy(child, owner), at))) as Row[];
    const name = getTableConfig(child).name;
    if (found.some((row) => !named.has(name + keyText(keyOf(child), row)))) return null;
    if (goes) continue;
    const own = Object.entries(getTableColumns(child));
    const its = cols.map((c) => own.find(([, x]) => x.name === c.name)![0]);
    const pointed = new Set(found.map((row) => keyText(its, row)));
    for (const row of rows) if (pointed.has(keyText(parent, row))) held.add(row);
  }
  return [...held];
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
    // one statement's writes have no order in the list: a row others still point to goes after them
    const last: [OwnedTable, Row][] = [];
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
      const held = gone.length ? await heldBelow(t, owner, table, gone, named) : [];
      if (!held) throw new Changed();
      for (const row of gone)
        if (held.includes(row)) last.push([table, row]);
        else await w.drop(table, byKey(table, row));
      const added = new Set(c.after.map((r) => keyText(keys, r)));
      for (const row of c.before) {
        if (row["userId"] !== owner.id) throw new Error("revert: a row of another owner");
        if (added.has(keyText(keys, row)))
          await w.change(table, byKey(table, row), row as never);
        else await w.add(table, [row as never]);
      }
    }
    for (const [table, row] of last) await w.drop(table, byKey(table, row));
    await keepPast?.();
    await addChange(t, owner, w.changes, { device });
    return w.changes;
  });
}
