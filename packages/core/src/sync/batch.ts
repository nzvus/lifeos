/**
 * core/sync/batch.ts — the sync's two sides (DT-66; ADR-0070 «Amended», Q-570 (a), Q-586 (a);
 * DT-30): a device's batch stored on the server (`storeBatch`), what changed elsewhere since a
 * device's mark (`changesSince`), and that answer taken on a device with nothing to join (`takeChanges`; the app's own
 * device joins its writes: `rebase.ts` `takeUnder`).
 *
 * The rows are the ones the door recorded on the other side (`verbs/writer.ts` `Change`), stored
 * as they are: each «after» set by its key, every column as it came — `updated_at` included,
 * never the column's `$onUpdate` — and each «before» with no «after» removed. The server checks
 * the owner only (every table his, every row his, no key held by another person's row); the later
 * arrival wins (proposal «Decided here» 2), on both sides: a device takes no row that one of its
 * own changes stored later, or still to send, touches. Node-free: a device runs it.
 * The sync route's one call is `sync`: what changed since the device's mark, then its batch — for
 * a device that joins its writes to the others' itself (`rebase.ts`), only once it has seen them.
 */
import {
  and,
  asc,
  eq,
  getTableColumns,
  gt,
  gte,
  inArray,
  ne,
  or,
  sql,
} from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import { whole } from "../db/whole";
import { changes } from "../db/schema/changes";
import { ownedBy, type Owner } from "../identity/owner";
import {
  byKey,
  keyOf,
  keyText,
  parts,
  revive,
  TABLES,
  type Change,
} from "../verbs/tables";
import { addChange, lockOwner, sideOf } from "./list";

type Row = Record<string, unknown>;

const row = z.record(z.string(), z.unknown());
const rows = z
  .array(z.object({ table: z.string(), before: z.array(row), after: z.array(row) }))
  .min(1);

/** What a device sends: its id and its outbox's changes, oldest first. */
export const batchInput = z.object({
  device: z.string().min(1).max(64),
  changes: z.array(z.object({ changeId: z.uuid(), rows })),
});
export type Batch = z.infer<typeof batchInput>;

export type Refused = {
  ok: false;
  refused: "invalid" | "not_owner" | "conflict";
  detail: string;
  /** `conflict`: the change the database would not take (a key, a unique index). */
  changeId?: string;
};

export type StoredBatch = { ok: true; stored: number; known: number } | Refused;

class NotOwner extends Error {}

/**
 * A rule of the schema broke (Postgres's classes 22, data, and 23, a key or a unique index):
 * the same rows sent again break it again, so it is answered, never thrown. Drizzle puts the
 * driver's error, which holds the code, in `cause`.
 */
export function brokenRule(e: unknown): string | null {
  const c = pgError(e);
  return c && /^2[23]/.test(c.code) ? `${c.code} ${c.message}` : null;
}

/** Each table an owned one and each row the owner's; the rows read back from JSON. */
export function owned(owner: Owner, list: Change[]): Change[] {
  return list.map((c) => {
    if (!TABLES.has(c.table)) throw new NotOwner(`${c.table} is not an owned table`);
    for (const r of [...c.before, ...c.after])
      if (r["userId"] !== owner.id)
        throw new NotOwner(`${c.table}: a row not the owner's`);
    return revive(c);
  });
}

/** A row's place: its table and key. */
const placeOf = (table: string, r: Row) => table + keyText(keyOf(TABLES.get(table)!), r);

/** Every row's place a change touches, before or after. */
const placesOf = (list: Change[]) =>
  list.flatMap((c) => [...c.before, ...c.after].map((r) => placeOf(c.table, r)));

/** The change without the rows at `skip`'s places; the tables left with no row dropped. */
function without(list: Change[], skip: Set<string>): Change[] {
  return list
    .map((c) => ({
      table: c.table,
      before: c.before.filter((r) => !skip.has(placeOf(c.table, r))),
      after: c.after.filter((r) => !skip.has(placeOf(c.table, r))),
    }))
    .filter((c) => c.before.length || c.after.length);
}

/** Rows in their order, together while they carry the same columns: all of them, but for a write
 *  recorded by a build from before a migration. */
function alike(cols: string[], list: Row[]): { carried: string[]; rows: Row[] }[] {
  const out: { carried: string[]; rows: Row[] }[] = [];
  for (const r of list) {
    const carried = cols.filter((k) => r[k] !== undefined);
    const last = out.at(-1);
    if (last && last.carried.join() === carried.join()) last.rows.push(r);
    else out.push({ carried, rows: [r] });
  }
  return out;
}

/**
 * One change's rows written as they are, in the caller's transaction: per table, one delete
 * for the «before» rows with no «after», one upsert for the «after» rows. A column a row does not
 * carry keeps what is there (a new row: its default). A key held by
 * another person's row sets nothing (`setWhere`) and throws, so the transaction leaves nothing.
 */
export async function applyRows(t: Db, owner: Owner, list: Change[]) {
  for (const c of list) {
    const table = TABLES.get(c.table)!;
    const keys = keyOf(table);
    const kept = new Set(c.after.map((r) => keyText(keys, r)));
    const gone = c.before.filter((r) => !kept.has(keyText(keys, r)));
    if (gone.length)
      await t
        .delete(table)
        .where(and(ownedBy(table, owner), or(...gone.map((r) => byKey(table, r)))));
    if (!c.after.length) continue;
    const cols = getTableColumns(table) as Record<string, PgColumn>;
    for (const { carried, rows } of alike(Object.keys(cols), c.after)) {
      // every column but the key from the row sent: a column named in `set` is never `$onUpdate`'s
      const set = Object.fromEntries(
        carried
          .filter((k) => !keys.includes(k))
          .map((k) => [k, sql.raw(`excluded."${cols[k]!.name}"`)]),
      );
      for (const some of parts(table, rows)) {
        const done = await t
          .insert(table)
          .values(some as never)
          .onConflictDoUpdate({
            target: keys.map((k) => cols[k]!),
            set: set as never,
            setWhere: ownedBy(table, owner),
          })
          .returning({ userId: (table as PgTable & { userId: PgColumn }).userId });
        if (done.length !== some.length)
          throw new NotOwner(`${c.table}: a key not the owner's`);
      }
    }
  }
}

/**
 * A device's batch stored on the server, in one transaction (DT-66): checked by its schema
 * (refused `invalid`) and as the owner's (refused `not_owner`, nothing stored: DT-30); each
 * change added to the list under the device's id and its change id, then its rows written — a
 * change id stored before is skipped (`known`), so a batch sent twice changes nothing. A change
 * the database refuses (a key, a unique index) is refused `conflict` with its id, nothing stored.
 */
export async function storeBatch(
  db: Db,
  owner: Owner,
  input: unknown,
  /** Store only if no other place wrote after this mark (`Behind` else): asked under his lock. */
  seen?: number,
): Promise<StoredBatch> {
  const parsed = batchInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      refused: "invalid",
      detail: parsed.error.issues[0]?.message ?? "",
    };
  const { device, changes: sent } = parsed.data;
  let at: string | undefined;
  try {
    const list = sent.map((c) => ({ ...c, rows: owned(owner, c.rows) }));
    return await whole(db, async (t) => {
      if (seen !== undefined) await nothingAfter(t, owner, device, seen);
      let stored = 0;
      for (const c of list) {
        at = c.changeId;
        if (!(await addChange(t, owner, c.rows, { device, changeId: c.changeId })))
          continue;
        await applyRows(t, owner, c.rows);
        stored++;
      }
      return { ok: true as const, stored, known: list.length - stored };
    });
  } catch (e) {
    if (e instanceof NotOwner)
      return { ok: false, refused: "not_owner", detail: e.message };
    const broke = brokenRule(e);
    if (broke)
      return {
        ok: false,
        refused: "conflict",
        detail: broke,
        ...(at && { changeId: at }),
      };
    throw e;
  }
}

/** Another place wrote since the mark the batch was made on: nothing stored. */
class Behind extends Error {}

/**
 * Throws `Behind` when another place's change is numbered after `mark`. The owner's lock first,
 * in a statement of its own (the next one then reads what was committed while it waited): his
 * changes are numbered under it (`list.ts`), so none can slip in before the batch.
 */
async function nothingAfter(t: Db, owner: Owner, device: string, mark: number) {
  await lockOwner(t, owner);
  const [other] = await t
    .select({ seq: changes.seq })
    .from(changes)
    .where(
      and(ownedBy(changes, owner), gt(changes.seq, mark), ne(changes.device, device)),
    )
    .limit(1);
  if (other) throw new Behind();
}

/** A change of another place, as the list holds it: its rows as JSON (dates as text). */
export type Listed = { seq: number; device: string; changeId: string; rows: Change[] };

export type Since =
  { reset: true } | { reset: false; mark: number; changes: Listed[]; stored: string[] };

/**
 * What changed for the owner since `mark` (the last `seq` the device has seen; 0: none),
 * written elsewhere — on the server or another device — in the server's order (DT-66). The
 * device's own changes come back as their ids only (`stored`: it holds their rows, and may stop
 * sending them), and a row one of them touched later is left out of the others' (the later
 * arrival, the device's, wins). `reset`: the mark is gone from the list — a load of an export
 * emptied it (Q-590 (a)) — so the device loads everything again. One statement: the mark's own
 * row read with the rest (its rows left out), so a mark still there is told from one gone.
 */
export async function changesSince(
  db: Db,
  owner: Owner,
  device: string,
  mark: number,
): Promise<Since> {
  const found = await db
    .select({
      seq: changes.seq,
      device: changes.device,
      changeId: changes.changeId,
      rows: sql<Change[]>`case when ${changes.seq} > ${mark} then ${changes.rows} end`,
    })
    .from(changes)
    .where(and(ownedBy(changes, owner), gte(changes.seq, mark)))
    .orderBy(asc(changes.seq));
  if (mark > 0 && found[0]?.seq !== mark) return { reset: true };
  const after = found.filter((c) => c.seq > mark);
  const later = new Set<string>();
  const out: Listed[] = [];
  const stored: string[] = [];
  for (const c of [...after].reverse()) {
    if (c.device === device) {
      stored.push(c.changeId);
      for (const p of placesOf(c.rows)) later.add(p);
      continue;
    }
    const kept = without(c.rows, later);
    if (kept.length) out.push({ ...c, rows: kept });
  }
  return {
    reset: false,
    mark: after.at(-1)?.seq ?? mark,
    changes: out.reverse(),
    stored: stored.reverse(),
  };
}

/**
 * The answer taken on a device, in one transaction: its changes the server lists as stored
 * leave its outbox; the others' rows are written in their order, not added to the outbox (they
 * are the server's already), each but those a change still in the outbox touches — it will
 * arrive later, so it wins there as it will on the server.
 */
export async function takeChanges(
  db: Db,
  owner: Owner,
  since: { changes: Listed[]; stored: string[] },
): Promise<void> {
  const me = sideOf(db);
  const list = since.changes.map((c) => owned(owner, c.rows));
  const mine = and(ownedBy(changes, owner), eq(changes.device, me));
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    if (since.stored.length)
      await t.delete(changes).where(and(mine, inArray(changes.changeId, since.stored)));
    const pending = await t.select({ rows: changes.rows }).from(changes).where(mine);
    const skip = new Set(pending.flatMap((p) => placesOf(p.rows)));
    for (const c of list) await applyRows(t, owner, without(c, skip));
  });
}

/** What a device sends the sync route: its id, its mark (0: none yet) and its outbox (DT-66). */
export const syncInput = batchInput.extend({
  mark: z.number().int().min(0),
  /** It joins its writes to the others' itself: told `behind`, never stored over them. */
  joins: z.boolean().optional(),
  /** Whose rows the device holds: another signed in there is refused, nothing read or stored. */
  owner: z.string().optional(),
});

/** The route's answer, as the device reads it (slice 7). */
export const syncAnswer = z.union([
  z.object({ ok: z.literal(true), reset: z.literal(true) }),
  z.object({
    ok: z.literal(true),
    reset: z.literal(false),
    mark: z.number().int().min(0),
    changes: z.array(
      z.object({ seq: z.number().int(), device: z.string(), changeId: z.uuid(), rows }),
    ),
    stored: z.array(z.uuid()),
    /** The batch was not stored: these changes first, then it is sent again (`rebase.ts`). */
    behind: z.literal(true).optional(),
    sent: z.object({ stored: z.number().int(), known: z.number().int() }),
  }),
]);
export type Synced = z.infer<typeof syncAnswer> | Refused;

/**
 * The sync route's one call (DT-66; Q-590 (a)): what changed since the device's mark first — a
 * mark gone (a load of an export emptied the list) answers `reset` and stores nothing, so a
 * restore is never changed by an old device — then its batch stored (`storeBatch`; none: no
 * transaction). Two steps, not one transaction: a read of the list in the store's transaction
 * would see no more (read committed). A device that `joins` its writes to the others' itself
 * (`rebase.ts`, Q-647 (a)) is told `behind` when another place wrote since its mark, its batch not
 * stored: it takes them, joins, sends again. A send that lands late, its writes joined since under new
 * ids, is so never stored: a join follows a change of another place numbered after its mark. `sent`: the batch's changes stored now and known before,
 * all on the server.
 * The device takes the answer (`rebase.ts` `takeUnder`) while the batch's changes are still in its
 * outbox, and drops in the same transaction those the server stored.
 * shortcut: a load of an export landing between the two steps lets the batch in after it (the
 * load takes no owner's lock); upgrade when a load can run while a device syncs.
 */
export async function sync(db: Db, owner: Owner, input: unknown): Promise<Synced> {
  const parsed = syncInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      refused: "invalid",
      detail: parsed.error.issues[0]?.message ?? "",
    };
  const { device, mark, changes: sent, joins, owner: whose } = parsed.data;
  if (whose !== undefined && whose !== owner.id)
    return { ok: false, refused: "not_owner", detail: "a device with another's rows" };
  const since = await changesSince(db, owner, device, mark);
  if (since.reset) return { ok: true, reset: true };
  const behind = { behind: true as const, sent: { stored: 0, known: 0 } };
  if (joins && sent.length && since.changes.length)
    return { ok: true, ...since, ...behind };
  let got: StoredBatch = { ok: true, stored: 0, known: 0 };
  try {
    if (sent.length)
      got = await storeBatch(
        db,
        owner,
        { device, changes: sent },
        // the mark it was made on, not the one just read: a later write of this device may hide
        // the other place's change from `since`, and this batch still be from before it
        joins ? mark : undefined,
      );
  } catch (e) {
    if (!(e instanceof Behind)) throw e;
    // written between the two steps, or hidden by a later write of the device's: read again
    const now = await changesSince(db, owner, device, mark);
    return now.reset ? { ok: true, reset: true } : { ok: true, ...now, ...behind };
  }
  if (!got.ok) return got;
  return { ok: true, ...since, sent: { stored: got.stored, known: got.known } };
}
