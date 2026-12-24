/**
 * What the band wrote for one account (W-233, BD-44), in counts alone: no value, no day, no text.
 * With `--bin` every live row of the band's goes to the bin, through the write door (PAT-24), in
 * one transaction, so the devices hear of it. A row in the bin is not written again by the band,
 * and the bin gives it back for 30 days. Nothing else is touched. Turn `BAND_WRITES` off with it,
 * or the days to come are still written.
 *
 *   DATABASE_URL=… npx tsx scripts/band/rows.ts --email <email>          counts, read only
 *   DATABASE_URL=… npx tsx scripts/band/rows.ts --email <email> --bin    takes every row away
 *
 * With PGLITE_DIR in place of DATABASE_URL: a database in a folder of this computer.
 */
import path from "node:path";
import { parseArgs } from "node:util";
import { and, eq, isNull } from "drizzle-orm";
import * as z from "zod";
import { nightsRead } from "../../packages/core/src/band/which";
import { DEVICE, saidIn, SEAL } from "../../packages/core/src/band/said";
import { createDb, createLocalDb } from "../../packages/core/src/db/client";
import type { Db } from "../../packages/core/src/db/db";
import { entries, entryValues } from "../../packages/core/src/db/schema";
import { ownerByEmailForLocalScript } from "../../packages/core/src/identity/local-admin";
import { ownedBy, type Owner } from "../../packages/core/src/identity/owner";
import { call, defineVerb } from "../../packages/core/src/verbs/door";

export async function countBand(db: Db, owner: Owner) {
  const all = await db.select().from(entries).where(ownedBy(entries, owner));
  const values = await db.select().from(entryValues).where(ownedBy(entryValues, owner));
  const own = all.filter((e) => e.source === DEVICE);
  const live = own.filter((e) => !e.deletedAt);
  const valuesOf = (id: string) => values.filter((v) => v.entryId === id);
  const seal = (id: string) => valuesOf(id).find((v) => v.field === SEAL)?.text;
  // one row of a kind a day and a band; nights of one band never meet
  const nameOf = (e: (typeof all)[number]) =>
    [e.day, e.kind, saidIn(seal(e.id))?.by].join();
  const days = live.filter((e) => !e.endAt).map(nameOf);
  const nights = live.filter((e) => e.startAt && e.endAt);
  const meet = nights.filter((a, i) =>
    nights.some(
      (b, j) =>
        j < i &&
        a.startAt! < b.endAt! &&
        b.startAt! < a.endAt! &&
        saidIn(seal(a.id))?.by === saidIn(seal(b.id))?.by,
    ),
  );
  const perDay = new Map<string, number>();
  for (const e of live)
    perDay.set(e.day, (perDay.get(e.day) ?? 0) + 1 + valuesOf(e.id).length);
  const first = own.map((e) => e.createdAt.getTime()).sort((a, b) => a - b)[0];
  const typed = all.filter((e) => e.source !== DEVICE);
  const spans = all.filter(
    (e) => e.kind === "sleep" && !e.deletedAt && e.startAt && e.endAt,
  );
  return {
    rows: live.length,
    binned: own.length - live.length,
    days: perDay.size,
    mostRowsADay: Math.max(0, ...perDay.values()),
    doubles: days.length - new Set(days).size + meet.length,
    typed: typed.length,
    // since the band's first write: what the user did on their own rows counts here too
    typedChangedSince: first
      ? typed.filter(
          (e) => e.updatedAt.getTime() >= first && e.createdAt.getTime() < first,
        ).length
      : 0,
    nightsDiffer: nightsRead(
      spans.map((e) => ({ start: e.startAt!, end: e.endAt!, band: seal(e.id) })),
    ).filter((n) => n.differ).length,
  };
}

const binBand = defineVerb({
  name: "binBand",
  input: z.object({ now: z.date() }),
  write: (w, { now }) =>
    w.change(entries, and(eq(entries.source, DEVICE), isNull(entries.deletedAt))!, {
      deletedAt: now,
    }),
});
export const takeAway = (db: Db, owner: Owner) =>
  call(db, owner, binBand, { now: new Date() });

async function main() {
  const { values: arg } = parseArgs({
    options: { email: { type: "string" }, bin: { type: "boolean" } },
  });
  const { DATABASE_URL: url, PGLITE_DIR: dir } = process.env;
  if (!arg.email || (!url && !dir)) {
    console.error("usage: DATABASE_URL=… rows.ts --email <email> [--bin]");
    process.exit(2);
  }
  const db = url ? createDb(url) : await createLocalDb(dir!);
  const owner = await ownerByEmailForLocalScript(db, arg.email);
  if (!owner) {
    console.error("no account with that email");
    process.exit(1);
  }
  console.log("the band's rows:", await countBand(db, owner));
  if (arg.bin) {
    await takeAway(db, owner);
    console.log("in the bin now:", await countBand(db, owner));
  }
  process.exit(0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename)
  void main();
