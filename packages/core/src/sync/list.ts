/**
 * core/sync/list.ts — the list of changes (DT-66; ADR-0070 «Amended», Q-570 (a), Q-586 (a)):
 * one row a write in `changes`, holding the rows the door recorded, before and after.
 *   - `addChange`: a write's rows into the list, in the write's own transaction — on the server
 *     the door's and «Annulla»'s (`verbs/door.ts`, `verbs/writer.ts` `revert`), and a device's sent
 *     change (`sync/batch.ts`); on a device the same call fills its outbox (slice 7).
 *   - `addWithChange`: a write and its line in one statement, for a verb that writes `once` (no
 *     transaction, Q-577 (a), Q-591 (a)), through its Writer (`verbs/writer.ts`).
 *   - `addTogether`: several writes, and the line of the whole verb, in one statement: what a
 *     Writer was asked to send later (W-280 (5)).
 * What a device reads back from it, and how a device takes it: `sync/batch.ts`.
 * Node-free: a device runs it (`verbs/door-graph.test.ts`).
 */
import { and, inArray, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { Db } from "../db/db";
import { Stale } from "../db/whole";
import { changes } from "../db/schema/changes";
import { ownedBy, type Owner } from "../identity/owner";
import type { Change } from "../verbs/writer";

/** The server's name in the list: a write made there. */
export const SERVER = "server";

/** Each database's own name in the list; a database not named here is the server. */
const sides = new WeakMap<object, string>();

/** A device names its database once, at its start (slice 7): its writes go to its outbox so. */
export function recordAs(db: Db, device: string) {
  sides.set(db, device);
}

/** The name this database writes its changes under. */
export const sideOf = (db: Db): string => sides.get(db) ?? SERVER;

/**
 * One write's rows into the owner's list, in the caller's transaction (one statement); false
 * when this device's change id is there already — a repeat, which changes nothing (DT-66).
 * The owner's lock comes first in the same statement and holds to the commit, so his changes are
 * numbered in the order they commit: a device that has read up to a mark has seen every change
 * before it, none still to commit under it.
 */
export async function addChange(
  db: Db,
  owner: Owner,
  rows: Change[],
  at: Line,
): Promise<boolean> {
  if (!rows.length) return false;
  const res = await db.execute(
    lineInsert(
      owner,
      at,
      sql`${JSON.stringify(rows)}::jsonb`,
      lockFirst(owner),
      sql`${lastLine(owner)} as "last"`,
    ),
  );
  asSeen(res, at);
  return rowsOf(res).length > 0;
}

/** A line's device and its id there; `seen`: the list's last line as the verb read it (`lockAsked`). */
type Line = { device: string; changeId?: string; seen?: string | null };

/** The number of the owner's last line as the statement sees it: his lines are numbered as they commit. */
const lastLine = (owner: Owner) =>
  sql`(select coalesce(max(l.seq), 0)::text from ${changes} l where l.user_id = ${owner.id})`;

/**
 * The owner's lock in the same statement as what is read under it. A statement sees the rows as they
 * were when it began, so one that waited for the lock has read what another command changed meanwhile:
 * `seen`, the last line it saw, goes with the verb's own line, which finds another there (`asSeen`).
 */
export const lockAsked = (db: Pick<Db, "select">, owner: Owner) =>
  db
    .select({
      lock: sql<boolean>`${ownerLock(owner)} is null`,
      seen: sql<string>`${lastLine(owner)}`,
    })
    .from(sql`(select 1) as "one"`);

/** Thrown, so the verb runs again, when a line came between its read and its write. */
function asSeen(res: unknown, { seen }: Pick<Line, "seen">) {
  const [got] = rowsOf(res) as { last?: string }[];
  if (seen != null && got && got.last !== seen)
    throw new Stale("another command wrote between this one's read and its lock");
}

/**
 * A write and its line in the list in one statement (Q-591 (a); `floors.json` beacon-write
 * P2): the write is a CTE answering, a row each, `a` (the row after, as JSON) and `b` (before);
 * the line is made from them and inserted as `addChange`'s, the owner's lock first. One
 * statement is atomic: no failure leaves the write off the list, nor a line without its write.
 * Answers the change as JSON (its rows as the database wrote them), or null when the write
 * touched no row — then no line, as `addChange` with no rows.
 */
export async function addWithChange(
  db: Db,
  owner: Owner,
  device: string,
  table: string,
  write: SQLWrapper,
): Promise<Change | null> {
  const res = await db.execute(
    sql`with "w" as (${write.getSQL()}),
      "c" as (select jsonb_build_array(${changeOf(table)}) as "rows" from "w" having count(*) > 0)
      ${lineInsert(owner, { device }, sql`"c"."rows"`, sql`${lockFirst(owner)}, "c"`, sql`rows`)}`,
  );
  return changesIn(res)[0] ?? null;
}

/** A write's change as JSON, from the rows its CTE answers (`a` after, `b` before). */
const changeOf = (table: string) => {
  const side = (k: string) =>
    sql.raw(`coalesce(jsonb_agg("${k}") filter (where "${k}" is not null), '[]'::jsonb)`);
  return sql`jsonb_build_object('table', ${table}::text, 'before', ${side("b")}, 'after', ${side("a")})`;
};

/** The one row of changes a statement answered; none when it answered no row. */
function changesIn(res: unknown): Change[] {
  const [got] = rowsOf(res) as { rows: Change[] | string }[];
  if (!got) return [];
  return typeof got.rows === "string" ? (JSON.parse(got.rows) as Change[]) : got.rows;
}

/** The name of a statement's write by its place in it: a later one may wait for it. */
export const writeName = (i: number) => sql.raw(`"w${i}"`);

/**
 * Several writes in one statement (W-280 (5)), each answering `a` and `b` as `addWithChange`'s;
 * with `line`, the verb's line in the list too, `earlier` (what it wrote before this) first: the
 * verb's last trip to the database. Answers these writes' changes in their order, those that
 * touched no row left out; no line when nothing was written at all, as `addChange`. Those marked
 * `last` come after the others there: another device writes the line's rows one change at a time.
 * Every write sees the rows as they were when the statement began (the Writer keeps apart those
 * that must not). The owner's lock comes after every write, as when the line is a statement of its
 * own: a verb that waited for a row with the lock held would stop one that has the row and waits
 * for the lock. What a statement checks at its end (a foreign key) waits for rows too, so writes
 * with such a check are sent with no `line` (the Writer's to know).
 */
export async function addTogether(
  db: Db,
  owner: Owner,
  writes: readonly { table: string; write: SQLWrapper; last?: boolean }[],
  line?: Line & { earlier: readonly Change[] },
): Promise<Change[]> {
  const named = writes.map(({ write }, i) => sql`${writeName(i)} as (${write.getSQL()})`);
  const each = writes.map(
    ({ table, last }, i) =>
      sql`select ${sql.raw(String(last ? writes.length + i : i))} as n, ${changeOf(table)} as c from ${writeName(i)} having count(*) > 0`,
  );
  const listed =
    line &&
    lineInsert(
      owner,
      line,
      sql`${JSON.stringify(line.earlier)}::jsonb || "c"."rows"`,
      sql`"c", lateral (select ${ownerLock(owner)} where "c"."rows" is not null) as owner_lock
        ${line.earlier.length ? sql`` : sql`where "c"."rows" <> '[]'::jsonb`}`,
      sql`seq`,
    );
  const res = await db.execute(
    sql`with ${sql.join(named, sql`, `)},
      "c" as (select coalesce(jsonb_agg(c order by n), '[]'::jsonb) as "rows"
        from (${sql.join(each, sql` union all `)}) as each)${listed ? sql`, "line" as (${listed})` : sql``}
      select "rows"${line ? sql`, ${lastLine(owner)} as "last"` : sql``} from "c"`,
  );
  if (line) asSeen(res, line);
  return changesIn(res);
}

/**
 * What the commands of these ids wrote, the first first: how one asked again after its answer was
 * lost is known, and its rows found for its «Annulla» (ADR-0070). An id that wrote nothing is out.
 */
export async function wroteBy(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<{ id: string; rows: Change[] }[]> {
  return ids.length ? wroteAsked(db, owner, ids) : [];
}
/** The same, to be asked with a verb's own read (`Writer.underLock`). */
export const wroteAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  ids: readonly string[],
) =>
  db
    .select({ id: changes.changeId, rows: changes.rows })
    .from(changes)
    .where(and(ownedBy(changes, owner), inArray(changes.changeId, [...ids])))
    .orderBy(changes.seq);

/**
 * What the command that made this entry wrote, none when the list does not hold it: for the
 * «Annulla» of one stored before, whose answer was lost and who knows only its entry's id.
 */
export async function whatMade(db: Db, owner: Owner, entryId: string): Promise<Change[]> {
  const it = JSON.stringify([{ table: "entries", before: [], after: [{ id: entryId }] }]);
  const [made] = await db
    .select({ rows: changes.rows })
    .from(changes)
    .where(and(ownedBy(changes, owner), sql`${changes.rows} @> ${it}::jsonb`))
    .orderBy(changes.seq)
    .limit(1);
  return made?.rows ?? [];
}

/**
 * The list's insert: `rows` (jsonb) under the owner and the device's change id (a new one unless
 * given); `from`: what the rows come from, the owner's lock in it; `back`: what it answers.
 */
function lineInsert(
  owner: Owner,
  at: { device: string; changeId?: string },
  rows: SQL,
  from: SQL,
  back: SQL,
): SQL {
  const changeId = at.changeId ?? crypto.randomUUID();
  return sql`insert into ${changes} (user_id, device, change_id, rows)
      select ${owner.id}::uuid, ${at.device}::text, ${changeId}::uuid, ${rows}
      from ${from}
      on conflict (user_id, device, change_id) do nothing
      returning ${back}`;
}

const ownerLock = (owner: Owner) =>
  sql`pg_advisory_xact_lock(hashtextextended(${owner.id}::text, 0))`;

const lockFirst = (owner: Owner) => sql`(select ${ownerLock(owner)}) as owner_lock`;

/** The owner's lock alone, held to the end of the caller's transaction. */
export async function lockOwner(db: Db, owner: Owner): Promise<void> {
  await db.execute(sql`select ${ownerLock(owner)}`);
}

/** What a statement answered: its rows, as either driver gives them. */
export const rowsOf = (res: unknown): Record<string, unknown>[] =>
  Array.isArray(res) ? res : ((res as { rows?: Record<string, unknown>[] }).rows ?? []);
