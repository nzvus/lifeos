/**
 * core/sync/outbox.ts — a device's own database access (DT-66, DT-60; ADR-0070; change
 * `2026-12-18-acqua-local`, slice 7): its own row and its outbox, read and written here so
 * `packages/app` reaches its database only through `core` (ADR-0057), as the server's routes do.
 * - **Its row** (`device.state`, a table of the device only, never on the server, never migrated:
 *   made at the first open): its id (a random uuid made once), whose rows it holds, its mark.
 * - **Its outbox:** its rows of `changes` (`sync/list.ts`, under its id), oldest first, read by
 *   their owner (`ownedBy`), dropped once the server has stored them.
 * - **What was set aside** (`device.aside`, of the device only too): the changes the server or the
 *   join refused (`sync/rebase.ts` `takeUnder`, Q-683 (a)), whole, each with its owner, why and
 *   when; not in the outbox nor its count, and nothing drops them: not a load, not a `reset`.
 * - **A first load taken:** the owner's account row, then his rows in place of what is there and
 *   of the outbox, which is set aside (`account/load-file.ts` `replaceTables`; Q-590 (a)).
 * Node-free: a device runs it.
 */
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { replaceTables } from "../account/load-file";
import type { Db } from "../db/db";
import { user } from "../db/schema/auth";
import { changes } from "../db/schema/changes";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import type { Change } from "../verbs/writer";
import { ownerRows, type Load } from "./load";

/** The device's row: its id, whose rows it holds (null before the first load), its mark. */
export type DeviceRow = { device: string; owner: string | null; mark: number | null };

const rowsOf = (res: unknown): Record<string, unknown>[] =>
  Array.isArray(res) ? res : ((res as { rows?: Record<string, unknown>[] }).rows ?? []);

/** The device's own tables, made at its first open: no migration holds them. */
export const DEVICE_TABLES = [
  `create schema if not exists device`,
  `create table if not exists device.state (
      one boolean primary key default true check (one),
      device text not null, owner uuid, mark bigint)`,
  `create table if not exists device.aside (
      n bigint generated always as identity, owner uuid not null, change_id uuid not null,
      rows jsonb not null, why text not null, made_at timestamptz not null,
      at timestamptz not null default now(), primary key (owner, change_id))`,
];

/** The device's row read, made at the first open (its id then). */
export async function openDeviceRow(db: Db): Promise<DeviceRow> {
  for (const make of DEVICE_TABLES) await db.execute(sql.raw(make));
  await db.execute(
    sql`insert into device.state (device) values (${crypto.randomUUID()})
      on conflict (one) do nothing`,
  );
  return readDeviceRow(db);
}

/** The device's row, where `openDeviceRow` has run before. */
export async function readDeviceRow(db: Db): Promise<DeviceRow> {
  const [row] = rowsOf(
    await db.execute(sql`select device, owner, mark from device.state`),
  );
  return {
    device: String(row!["device"]),
    owner: (row!["owner"] as string | null) ?? null,
    mark: row!["mark"] == null ? null : Number(row!["mark"]),
  };
}

/** Whose rows the device holds and its mark, kept in its row. */
export async function keepDeviceRow(
  db: Db,
  next: { owner: string | null; mark: number | null },
): Promise<void> {
  await db.execute(
    sql`update device.state set owner = ${next.owner}, mark = ${next.mark}`,
  );
}

const mine = (owner: Owner, device: string) =>
  and(ownedBy(changes, owner), eq(changes.device, device));

/** The outbox's oldest changes, at most `limit`, as a batch sends them. */
export async function outboxBatch(
  db: Db,
  owner: Owner,
  device: string,
  limit: number,
): Promise<{ changeId: string; rows: unknown }[]> {
  return db
    .select({ changeId: changes.changeId, rows: changes.rows })
    .from(changes)
    .where(mine(owner, device))
    .orderBy(asc(changes.seq))
    .limit(limit);
}

/** How many changes the outbox holds. */
export async function outboxCount(db: Db, owner: Owner, device: string): Promise<number> {
  const [n] = await db.select({ n: count() }).from(changes).where(mine(owner, device));
  return n?.n ?? 0;
}

/** A batch the server stored, out of the outbox. */
export async function dropSent(
  db: Db,
  owner: Owner,
  device: string,
  changeIds: string[],
): Promise<void> {
  if (!changeIds.length) return;
  await db
    .delete(changes)
    .where(and(mine(owner, device), inArray(changes.changeId, changeIds)));
}

/** Changes of the outbox out of it and set aside, each with why, in the caller's transaction. */
export async function putAside(
  t: Db,
  owner: Owner,
  device: string,
  off: ReadonlyMap<string, string>,
): Promise<void> {
  for (const [changeId, why] of off) {
    const it = and(mine(owner, device), eq(changes.changeId, changeId));
    await t.execute(
      sql`insert into device.aside (owner, change_id, rows, why, made_at)
        select user_id, change_id, rows, ${why}, created_at from ${changes} where ${it}
        order by seq on conflict do nothing`,
    );
    await t.delete(changes).where(it);
  }
}

/** A change set aside: its rows as it wrote them, why, when it was made and when it was set aside. */
export type Aside = {
  changeId: string;
  rows: Change[];
  why: string;
  madeAt: string;
  at: string;
};

/** What was set aside of the owner's, the oldest first. */
export async function readAside(db: Db, owner: Owner): Promise<Aside[]> {
  return rowsOf(
    await db.execute(
      sql`select change_id as "changeId", rows, why, made_at::text as "madeAt", at::text as "at"
        from device.aside where owner = ${owner.id} order by n`,
    ),
  ) as Aside[];
}

/** How many of the owner's changes are set aside. */
export async function asideCount(db: Db, owner: Owner): Promise<number> {
  const [row] = rowsOf(
    await db.execute(
      sql`select count(*)::int as n from device.aside where owner = ${owner.id}`,
    ),
  );
  return Number(row!["n"]);
}

/**
 * A load taken: his account row, then his rows in place of what is here (Q-590 (a): a restored
 * server's rows win). What `device` had still to send is set aside with it, all or nothing: kept
 * and said, never dropped (ADR-0070).
 */
export async function takeLoad(
  db: Db,
  load: Omit<Load, "mark">,
  device: string,
): Promise<void> {
  const { owner, tables } = load;
  await db
    .insert(user)
    .values({ id: owner.id, name: owner.name, email: owner.email })
    .onConflictDoNothing();
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const his = ownerFromVerifiedSession(owner.id);
    const wait = await t
      .select({ id: changes.changeId })
      .from(changes)
      .where(mine(his, device));
    await putAside(t, his, device, new Map(wait.map((c) => [c.id, "reset"])));
    await replaceTables(tx as never, tables, owner.id);
  });
}

/** What the device holds: its id, its mark, its outbox's count and his rows as a load sends them. */
export type Held = {
  device: string;
  mark: number | null;
  outbox: number;
  tables: Load["tables"];
};

/**
 * The device's mark, its outbox and every row of his it holds, in one transaction (one moment of
 * the device's database): the phone's side of «the phone's tables against the server's» (change
 * `2026-12-19-read-door` slice 0, Q-600 (a); `scripts/phone-tables.ts`).
 */
export async function readHeld(db: Db, owner: Owner, device: string): Promise<Held> {
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const [row] = rowsOf(await t.execute(sql`select mark from device.state`));
    return {
      device,
      mark: row?.["mark"] == null ? null : Number(row["mark"]),
      outbox: await outboxCount(t, owner, device),
      tables: await ownerRows(t, owner),
    };
  });
}
