/**
 * Once, for the lines written before `keepDrift` (W-286 (2), Q-691 (a)): a line whose food has marche
 * that differ reads their mean by use, so its vitamins and kinds move by eating one of them or by time
 * alone. Each such line keeps what it says on the day this runs, written on it (`food/kept-line.ts`);
 * a line of any other food is held by the writes themselves (`catalog/keep-past.ts`), and has nothing here.
 * Dry run by default: the write is made and rolled back, and it prints counts, never a value.
 * --write writes it, in one transaction, with the rows it wrote in the file given; --undo takes those
 * off again, refused if one has changed since. Run twice, the second time writes nothing.
 *
 *   npx tsx --env-file-if-exists=.env.local scripts/keep-old-days.ts --email <email>
 *   … --email <email> --write --rows <a new file, out of the repo>
 *   … --email <email> --undo <that file>
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { drifting, keepSaid } from "../packages/core/src/catalog/keep-past";
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import type { Db } from "../packages/core/src/db/db";
import { entries, entryLines } from "../packages/core/src/db/schema";
import { ownerByEmailForLocalScript } from "../packages/core/src/identity/local-admin";
import { ownedBy } from "../packages/core/src/identity/owner";
import { defineVerb, run } from "../packages/core/src/verbs/door";
import { revert, revive, type Change } from "../packages/core/src/verbs/writer";

const args = process.argv.slice(2);
const opt = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const [email, file, back, write] = [
  opt("--email"),
  opt("--rows"),
  opt("--undo"),
  args.includes("--write"),
];
if (!email || (write && (!file || existsSync(file)))) {
  console.error(
    "usage: keep-old-days --email <email> [--write --rows <new file> | --undo <file>]",
  );
  process.exit(2);
}
const db = (
  process.env.DATABASE_URL
    ? createDb(process.env.DATABASE_URL)
    : process.env.PGLITE_DIR
      ? await createLocalDb(process.env.PGLITE_DIR)
      : null
) as Db | null;
if (!db) {
  console.error("set DATABASE_URL or PGLITE_DIR (.env.local)");
  process.exit(2);
}
const owner = await ownerByEmailForLocalScript(db, email);
if (!owner) {
  console.error("no account with that email");
  process.exit(1);
}

if (back) {
  const was = (JSON.parse(readFileSync(back, "utf8")) as Change[]).map(revive);
  const r = await revert(db, owner, was);
  console.log(r.ok ? "taken off again" : `refused, nothing written: ${r.refused}`);
  process.exit(r.ok ? 0 : 1);
}

const keepOldDays = defineVerb({
  name: "keepOldDays",
  input: z.object({}),
  write: async (w) => {
    const foods = await drifting(w);
    await keepSaid(w, foods, async () => {});
    return foods.length;
  },
});

class DryRun extends Error {}
let said = "";
let changes: Change[] = [];
try {
  await db.transaction(async (tx) => {
    const on = tx as unknown as Db;
    const r = await run(on, owner, keepOldDays, {});
    if (!r.ok) throw new Error(r.detail);
    changes = r.changes;
    const rows = changes.flatMap((c) => c.after);
    const ids = [...new Set(rows.map((x) => String(x["lineId"])))];
    const lines = ids.length
      ? await on
          .select({ day: entries.day, food: entryLines.itemId })
          .from(entryLines)
          .innerJoin(entries, eq(entries.id, entryLines.entryId))
          .where(and(ownedBy(entryLines, owner), inArray(entryLines.id, ids)))
      : [];
    const count = (xs: unknown[]) => new Set(xs).size;
    said =
      `${r.value} foods whose marche differ; ${ids.length} lines keep what they say, on ` +
      `${count(lines.map((l) => l.day))} days, of ${count(lines.map((l) => l.food))} foods: ` +
      `${rows.length} rows, ${JSON.stringify(rows).length} bytes as text`;
    if (!write) throw new DryRun();
    // before the commit: no write without its way back
    writeFileSync(file!, JSON.stringify(changes), { flag: "wx", mode: 0o600 });
  });
} catch (e) {
  if (!(e instanceof DryRun)) throw e;
}
console.log(said);
console.log(write ? `written; its rows are in ${file}` : "dry run: nothing written");
process.exit(0);
