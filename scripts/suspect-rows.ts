/**
 * The rows the faults of 24 Dec may have left wrong in one account
 * (`docs/spec/audit-2026-12/data-loss-2026-12-24.md`), in counts alone: no value, no day, no text.
 * It only reads (the transaction refuses a write). «sure»: no other way to make such a row is
 * known; «maybe»: the same row could have been typed so.
 *
 *   DATABASE_URL=… npx tsx scripts/suspect-rows.ts --email <email>
 *
 * With PGLITE_DIR in place of DATABASE_URL: a database in a folder of this computer.
 */
import path from "node:path";
import { parseArgs } from "node:util";
import { and, isNull } from "drizzle-orm";
import { DEVICE, SEAL } from "../packages/core/src/band/said";
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import type { Db } from "../packages/core/src/db/db";
import { entries, entryValues, trainingSets } from "../packages/core/src/db/schema";
import { ownerByEmailForLocalScript } from "../packages/core/src/identity/local-admin";
import { ownedBy, type Owner } from "../packages/core/src/identity/owner";

const MIN = 60_000;
/** A sleep shorter than this is a nap (`core/band/which.ts`). */
const NAP_UNDER_MS = 180 * MIN;
/** An end this long after the last set is not the last set's rest. */
const LATE_END_MIN = 60;
/** Two alike rows made this close are one tap tried again. */
const TWICE_MS = 2 * MIN;

export async function countSuspects(db: Db, owner: Owner) {
  const all = await db
    .select()
    .from(entries)
    .where(and(ownedBy(entries, owner), isNull(entries.deletedAt)));
  const values = await db.select().from(entryValues).where(ownedBy(entryValues, owner));
  const sets = await db.select().from(trainingSets).where(ownedBy(trainingSets, owner));
  const by = new Map<string, Map<string, string>>();
  for (const v of values) {
    const own = by.get(v.entryId) ?? new Map<string, string>();
    own.set(v.field, String(v.num ?? v.text ?? v.bool));
    by.set(v.entryId, own);
  }
  const valuesOf = (id: string) => by.get(id) ?? new Map<string, string>();
  const typed = all.filter((e) => e.source === "typed" && e.status === "done");
  const inOrder = (kind: string) =>
    typed
      .filter((e) => e.kind === kind && e.startAt)
      .sort((a, b) => a.startAt!.getTime() - b.startAt!.getTime());

  /** By field: how many rows hold it, and how many hold exactly what the one before them does. */
  const asBefore = (kind: string, not: readonly string[]) => {
    const out: Record<string, { rows: number; maybe: number }> = {};
    const rows = inOrder(kind);
    rows.forEach((e, i) => {
      for (const [field, value] of valuesOf(e.id)) {
        if (not.includes(field)) continue;
        const n = (out[field] ??= { rows: 0, maybe: 0 });
        n.rows++;
        if (i > 0 && valuesOf(rows[i - 1]!.id).get(field) === value) n.maybe++;
      }
    });
    return out;
  };

  // a kg equal to that of a weighing with no hour made before it, and not to the one before
  const weighings = inOrder("weigh_in");
  const timeless = typed.filter((e) => e.kind === "weigh_in" && !e.startAt);
  const kg = (id: string) => valuesOf(id).get("weightKg");
  const kgOfTimeless = weighings.filter(
    (e, i) =>
      kg(e.id) !== undefined &&
      (i === 0 || kg(weighings[i - 1]!.id) !== kg(e.id)) &&
      timeless.some((t) => t.createdAt < e.createdAt && kg(t.id) === kg(e.id)),
  ).length;

  const length = (e: { startAt: Date | null; endAt: Date | null }) =>
    e.startAt && e.endAt ? e.endAt.getTime() - e.startAt.getTime() : null;
  const naps = all.filter(
    (e) =>
      e.source === DEVICE &&
      e.kind === "sleep" &&
      length(e) !== null &&
      length(e)! < NAP_UNDER_MS,
  );
  const nights = inOrder("sleep");

  const sessions = all.filter((e) => e.kind === "session" && e.status === "done");
  const lastSet = (id: string) => {
    const parts = new Set(all.filter((e) => e.parentId === id).map((e) => e.id));
    return Math.max(
      0,
      ...sets.flatMap((s) => (parts.has(s.entryId) && s.endedAt ? [+s.endedAt] : [])),
    );
  };

  const alike = new Map<string, number[]>();
  for (const e of typed) {
    if (e.parentId || e.kind === "session") continue;
    const same = JSON.stringify([e.kind, e.day, e.itemId, [...valuesOf(e.id)].sort()]);
    alike.set(same, [...(alike.get(same) ?? []), e.createdAt.getTime()]);
  }
  const twice = [...alike.values()].flatMap((at) =>
    at.sort((a, b) => a - b).filter((t, i) => i > 0 && t - at[i - 1]! < TWICE_MS),
  ).length;

  return {
    "estimates-1, weighings: as the one before": asBefore("weigh_in", ["weightKg"]),
    "estimates-1, nights: as the one before": asBefore("sleep", [SEAL]),
    "estimates-1, check-ins: as the one before": asBefore("checkin", []),
    "estimates-1, typed rows holding the band's text": {
      sure: typed.filter((e) => valuesOf(e.id).has(SEAL)).length,
    },
    "estimates-2, weighings with the kg of one with no hour": { maybe: kgOfTimeless },
    "band-6, typed nights as long as a nap of the band's": {
      maybe: nights.filter((e) => naps.some((n) => length(n) === length(e))).length,
    },
    "gym-1 and gym-8, sessions ended an hour or more after their last set": {
      rows: sessions.length,
      maybe: sessions.filter((e) => {
        const last = lastSet(e.id);
        return e.endAt && last && e.endAt.getTime() - last >= LATE_END_MIN * MIN;
      }).length,
    },
    "devices-7, the same thing twice within two minutes": { maybe: twice },
  };
}

async function main() {
  const { values: arg } = parseArgs({ options: { email: { type: "string" } } });
  const { DATABASE_URL: url, PGLITE_DIR: dir } = process.env;
  if (!arg.email || (!url && !dir)) {
    console.error("usage: DATABASE_URL=… suspect-rows.ts --email <email>");
    process.exit(2);
  }
  const db = url ? createDb(url) : await createLocalDb(dir!);
  const counts = await db.transaction(
    async (tx) => {
      const owner = await ownerByEmailForLocalScript(tx as unknown as Db, arg.email!);
      return owner && countSuspects(tx as unknown as Db, owner);
    },
    { accessMode: "read only", isolationLevel: "repeatable read" },
  );
  if (!counts) {
    console.error("no account with that email");
    process.exit(1);
  }
  console.log(JSON.stringify(counts, null, 2));
  process.exit(0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename)
  void main();
