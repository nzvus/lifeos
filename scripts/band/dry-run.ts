/**
 * What the app would read of each day before and after the band's data (W-233): a page the user
 * looks at before the first real write. It loads their export in a database held in memory, reads
 * it with the app's own readers, runs the verb `putBand` there with the facts of a copy of the
 * band's file, and reads again. Nothing is written anywhere else: no server, no network. The page
 * holds their values, so it stays out of the repo; the terminal says counts alone.
 *
 *   npx tsx scripts/band/dry-run.ts --band <Gadgetbridge.db> --export <lifeos export.json> \
 *     --out <folder>/copy.html
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { V2File } from "../../packages/core/src/account/export-file";
import { loadFile } from "../../packages/core/src/account/load-file";
import { bandFacts } from "../../packages/core/src/band";
import { bandOf, sleepRows } from "../../packages/core/src/band/items";
import { putBandVerb } from "../../packages/core/src/band/write";
import { loadDays, readClock } from "../../packages/core/src/day";
import type { Db } from "../../packages/core/src/db/db";
import * as schema from "../../packages/core/src/db/schema";
import { totalByDay } from "../../packages/core/src/engines/signals";
import { sleepOn } from "../../packages/core/src/engines/sleep";
import { addDays, type IsoDate } from "../../packages/core/src/engines/time";
import { readNumbers, readSpans, SLEEP_KINDS } from "../../packages/core/src/goals/read";
import { ownerFromVerifiedSession } from "../../packages/core/src/identity/owner";
import { call } from "../../packages/core/src/verbs/door";
import { openBand } from "./open";
import { page, type DayRead } from "./page";

const { values: arg } = parseArgs({
  options: {
    band: { type: "string" },
    export: { type: "string" },
    out: { type: "string" },
  },
});
if (!arg.band || !arg.export || !arg.out) {
  console.error("usage: dry-run --band <db> --export <json> --out <html>");
  process.exit(2);
}
const ROOT = path.resolve(import.meta.dirname, "../..");
if (!path.relative(ROOT, path.resolve(arg.out)).startsWith("..")) {
  console.error("the page holds the user's values: --out goes outside the repo");
  process.exit(2);
}
const opened = openBand(arg.band);
if (!opened.ok) {
  console.error("the band's file is refused: " + opened.why);
  process.exit(1);
}
const { rows: bandRows } = opened;

const client = await PGlite.create();
const store = drizzle(client, { schema });
await migrate(store, { migrationsFolder: path.join(ROOT, "drizzle") });
const [user] = await store
  .insert(schema.user)
  .values({ name: "copy", email: "copy@example.test" })
  .returning({ id: schema.user.id });
const file = JSON.parse(fs.readFileSync(arg.export, "utf8")) as V2File;
await loadFile(store, file, user!.id);
const db = store as unknown as Db;
const owner = ownerFromVerifiedSession(user!.id);
const { clock } = await readClock(db, owner);

const facts = bandFacts(bandRows, { owner: owner.id, clock });
const days = [...new Set(facts.map((f) => f.day))].sort();
const [first, last] = [days[0]!, days.at(-1)!];

/** Every day's steps and night, from the export's first to the band's last, by the app's readers. */
async function reads(from: IsoDate) {
  const steps = totalByDay(await readNumbers(db, owner, "steps", "steps", from, last));
  const spans = await readSpans(db, owner, SLEEP_KINDS, from, addDays(last, 1));
  const total = new Map(steps.map((s) => [s.day, s.n]));
  const out = new Map<
    IsoDate,
    { steps: number | null; night: DayRead["before"]["night"] }
  >();
  for (let d = from; d <= last; d = addDays(d, 1)) {
    const night = sleepOn(spans, d, clock.timeZone).night;
    out.set(d, {
      steps: total.get(d) ?? null,
      night: night && { bed: night.bed, wake: night.wake },
    });
  }
  return out;
}

const all = file.tables.entries.map((e) => e.day).sort()[0]!;
const before = await reads(all);
const count = async () => {
  const e = await store.select().from(schema.entries);
  const v = await store.select().from(schema.entryValues);
  return { e, v };
};
const now = new Date();
const put = await call(db, owner, putBandVerb, { facts, now });
if (!put.ok) throw new Error(`refused: ${put.refused}`);
const one = await count();
const again = await call(db, owner, putBandVerb, { facts, now });
const two = await count();
const after = await reads(all);

const rowsOf = (day: IsoDate) => {
  const ids = new Set(
    one.e.filter((e) => e.source === "device" && e.day === day).map((e) => e.id),
  );
  return ids.size + one.v.filter((v) => ids.has(v.entryId)).length;
};
const most = Math.max(...days.map(rowsOf));
const same = [...before].filter(
  ([d, was]) => JSON.stringify(was) === JSON.stringify(after.get(d)),
);
const old = [...before.keys()].filter((d) => !days.includes(d));

const around = await loadDays(db, owner, addDays(first, -1), addDays(last, 1));
const items = around.flatMap((d) =>
  [...d.timed, ...d.untimed].map((i) => ({ ...i, day: d.day })),
);
const nights = sleepRows(items, []);
const shown = days.map((day): DayRead => {
  const own = facts.filter((f) => f.day === day);
  const steps = own.find((f) => "steps" in f.values);
  return {
    day,
    before: before.get(day)!,
    after: after.get(day)!,
    typed: items
      .filter((i) => i.day === day && i.values["steps"] !== undefined && !bandOf(i))
      .map((i) => ({ at: i.start, steps: Number(i.values["steps"]) })),
    band: {
      steps: steps?.values["steps"] ?? null,
      hours: steps && "hours" in steps.more ? steps.more : null,
      night: own.find((f) => "minutes" in f.more) ?? null,
      vitals:
        own.find((f) => Object.keys(f.values).some((k) => k !== "steps"))?.values ?? {},
    },
    nightFrom: nights.read.some((i) => i.day === day && i.end && bandOf(i))
      ? "band"
      : "typed",
    differ: nights.differ.some((i) => i.day === day),
    open: own.some((f) => !f.whole),
  };
});

fs.writeFileSync(
  arg.out,
  page({
    days: shown,
    timeZone: clock.timeZone,
    exported: new Date(file.exportedAt),
    bandTo: new Date(Math.max(...bandRows.minutes.map((m) => m.at)) * 1000),
    same: old.filter((d) => same.some(([x]) => x === d)).length,
    old: old.length,
  }),
);
await client.close();
console.log(
  [
    `${facts.length} facts on ${days.length} days, ${put.added} rows of the band's added`,
    `at most ${most} stored rows a day`,
    `read again: ${again.ok ? again.added + again.changed + again.binned : "refused"} written, tables ${JSON.stringify(one) === JSON.stringify(two) ? "equal" : "DIFFERENT"}`,
    `days without the band: ${old.filter((d) => same.some(([x]) => x === d)).length} of ${old.length} read as before`,
    `days whose night differs: ${shown.filter((d) => d.differ).length}`,
    arg.out,
  ].join("\n"),
);
