/**
 * What a write of entries marks (W-237 A1; `app/device/reach.ts`): every select Oggi asks of the
 * device, and some made to be hard, is answered from memory only when its database would answer
 * the same. Random writes through the door's `Writer` — an entry of any type made, moved to
 * another day, state or parent, put in the trash; its numbers, lines and sets made, changed and
 * dropped; several in one transaction, some undone — and after each, every select asked of the
 * device that remembers and of the same database with nothing remembered.
 */
import type { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Memory } from "@lifeos/app/device/memory";
import { readClock } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import { keepFor } from "@lifeos/core/db/kept";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { addDays } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { seedEntries, seedTraining, FIRST, SPAN } from "@lifeos/core/read/seed";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { Writer } from "@lifeos/core/verbs/writer";
import { loadDay } from "../../(app)/oggi/day-load";

type Query = PGlite["query"];
type Sent = { text: string; params: unknown[]; options: object };
const TODAY = addDays(FIRST, SPAN);
const now = new Date(`${TODAY}T17:30:00Z`);
const KINDS = ["meal", "intake", "water", "session", "exercise", "sleep", "weigh_in"];
const MOST = { rowMode: "array" };

let db: Db;
let owner: Owner;
let plain: Query;
let remembered: Query;
let memory: Memory;
let close: () => Promise<unknown>;
const selects = new Map<string, Sent>();

/** Selects no reader of ours sends, each for one rule of `reach.ts`. */
const HARD = (o: string): [string, unknown[]][] => [
  // a parent looked up, two up; the entry itself of one type only
  [
    `select e.id from entries e where e.kind = $1 and not exists (select 1 from entries p where p.id = e.parent_id and p.deleted_at is not null) order by 1`,
    ["exercise"],
  ],
  [
    `select e.id, (select p.day::text from entries p where p.id = e.parent_id) from entries e where e.kind in ($1) order by 1`,
    ["exercise"],
  ],
  // a parent's own type: its children's rows are not of it
  [
    `select e.id, e.status from entries e where e.parent_id in (select id from entries where kind = $1 and status = $2) order by 1`,
    ["session", "done"],
  ],
  // joined on the left, the condition in the ON or in the WHERE
  [
    `select v.entry_id, v.field, e.day::text from entry_values v left join entries e on e.id = v.entry_id and e.kind = $1 order by 1, 2`,
    ["meal"],
  ],
  [
    `select l.id, e.id from entry_lines l left join entries e on e.id = l.entry_id where e.kind = $1 or e.id is null order by 1`,
    ["meal"],
  ],
  [
    `select e.id, v.num::text from entries e left join entry_values v on v.entry_id = e.id and v.field = $2 where e.kind = $1 order by 1, 2`,
    ["water", "ml"],
  ],
  // … and both: an entry whose ON turns true takes the place of the null
  [
    `select l.id, e.id from entry_lines l left join entries e on e.id = l.entry_id and e.status = $1 where e.kind = $2 or e.id is null order by 1`,
    ["done", "meal"],
  ],
  // a condition not read beside one that is
  [`select id from entries where kind = $1 or start_at is not null order by 1`, ["nap"]],
  // or, not, between, a case
  [
    `select id from entries where (kind = $1 and day >= $2) or (kind = $3 and not (status = $4)) order by 1`,
    ["meal", TODAY, "sleep", "done"],
  ],
  [
    `select id from entries where day between $1 and $2 and case when kind = $3 then true else false end order by 1`,
    [FIRST, TODAY, "meal"],
  ],
  [`select id from entries where not kind in ($1, $2) order by 1`, ["water", "meal"]],
  // the trash, a day before, all of one entry's
  [`select id from entries where deleted_at is not null order by 1`, []],
  [`select count(*)::int from entries where day < $1`, [TODAY]],
  [`select count(*)::int from entry_values where user_id = $1`, [o]],
  [
    `select sum(v.num * l.quantity)::text from entry_line_values v join entry_lines l on l.id = v.line_id join entries e on e.id = l.entry_id where e.kind = $1 and e.status = $2`,
    ["meal", "done"],
  ],
  [
    `select s.id from training_sets s where exists (select 1 from entries e where e.id = s.entry_id and e.day > $1) order by 1`,
    [addDays(TODAY, -9)],
  ],
];

beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  close = t.close;
  owner = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  const first = t.db as unknown as Db;
  await first.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
  await seedEntries(first, owner, seeded(7), 160);
  await seedTraining(first, owner, seeded(8), 30);
  // no two begin at one moment: Postgres may list equals either way, and neither is stale
  await first.execute(sql`update entries set start_at = coalesce(start_at, end_at, day + interval '10 hours') - make_interval(secs => n / 1000.0)
    from (select id as one, row_number() over (order by id) as n from entries) x where one = id`);
  const client = (first as unknown as { $client: PGlite }).$client;
  plain = client.query.bind(client);
  memory = new Memory(client);
  remembered = client.query.bind(client);
  // what Oggi asks, on some days, as the device sends it
  client.query = ((text: string, params: unknown[], options: object) => {
    if (/^\s*select/i.test(text))
      selects.set(text + JSON.stringify(params), { text, params, options });
    return remembered(text, params, options as never);
  }) as Query;
  db = drizzle(client, { schema: s }) as unknown as Db;
  keepFor(db, memory.tools());
  await memory.look();
  const known = await readClock(db, owner);
  for (const back of [0, 1, 12])
    await loadDay(db, owner, {
      date: addDays(TODAY, -back),
      now,
      area: "oggi",
      known,
      write: false,
    });
  for (const [text, params] of HARD(owner.id))
    selects.set(text, { text, params, options: MOST });
}, 120_000);
afterAll(() => close());

let moment = 0;
/** An answer's rows in one order: a select with no ORDER BY may list them in any. */
const rowsIn = (rows: unknown[]) =>
  rows
    .map((x) => JSON.stringify(x))
    .sort()
    .join("\n");

/** One random write in the door's own hands. */
async function write(w: Writer, r: Seeded): Promise<string> {
  const any = async (kind?: string) => {
    const rows = await w.db
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(kind ? eq(s.entries.kind, kind) : undefined)
      .orderBy(s.entries.id);
    return rows.length ? r.pick(rows).id : null;
  };
  const day = () => addDays(TODAY, -r.pick([0, 0, 1, 3, 12, 30]));
  const start = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + (moment += 1));
  const add = async (kind: string, parentId: string | null = null) => {
    const d = day();
    const [e] = await w.add(s.entries, [
      { kind, day: d, status: r.pick(["done", "planned"]), startAt: start(d), parentId },
    ]);
    return e!.id;
  };
  const what = r.pick([
    "glass",
    "glass",
    "meal",
    "child",
    "day",
    "status",
    "parent",
    "trash",
    "number",
    "drop",
    "line",
    "set",
    "two",
  ]);
  if (what === "glass") {
    const id = await add("water");
    await w.add(s.entryValues, [{ entryId: id, field: "ml", num: "250" }]);
  } else if (what === "meal") {
    const id = await add(r.pick(["meal", "intake"]));
    const [l] = await w.add(s.entryLines, [
      { entryId: id, position: 0, name: "Riso", quantity: "80", unit: "g" },
    ]);
    await w.add(s.entryLineValues, [{ lineId: l!.id, field: "kcal", num: "350" }]);
  } else if (what === "child") {
    const id = await add("exercise", await any("session"));
    await w.add(s.trainingSets, [
      { entryId: id, position: 0, reps: r.int(1, 12), loadKg: "40", done: true },
    ]);
  } else if (what === "two") {
    await w.add(s.entryValues, [
      { entryId: await add("sleep"), field: "awakeMin", num: String(r.int(1, 60)) },
    ]);
    await add(r.pick(KINDS));
  } else {
    const id = await any(r.next() < 0.6 ? r.pick(KINDS) : undefined);
    if (!id) return "none";
    const at = eq(s.entries.id, id);
    if (what === "day") await w.change(s.entries, at, { day: day() });
    if (what === "status")
      await w.change(s.entries, at, { status: r.pick(["done", "planned", "skipped"]) });
    if (what === "trash")
      await w.change(s.entries, at, { deletedAt: r.next() < 0.7 ? new Date() : null });
    if (what === "parent") {
      const child = await any("exercise");
      if (child)
        await w.change(s.entries, eq(s.entries.id, child), {
          parentId: await any("session"),
        });
    }
    if (what === "number") {
      const num = String(r.int(1, 500));
      const field = r.pick(["ml", "servings", "weightKg"]);
      await w.put(s.entryValues, { entryId: id, field, num }, { num });
    }
    if (what === "drop") await w.drop(s.entryValues, eq(s.entryValues.entryId, id));
    if (what === "set") await w.drop(s.trainingSets, eq(s.trainingSets.entryId, id));
    if (what === "line") {
      const lines = await w.db.select({ id: s.entryLines.id }).from(s.entryLines);
      const line = lines.length ? r.pick(lines.map((l) => l.id).sort()) : null;
      if (line && r.next() < 0.3) await w.drop(s.entryLines, eq(s.entryLines.id, line));
      else if (line && r.next() < 0.5)
        await w.change(s.entryLines, eq(s.entryLines.id, line), { quantity: "33" });
      else if (line)
        await w.put(
          s.entryLineValues,
          { lineId: line, field: "kcal", num: "77" },
          { num: "77" },
        );
    }
  }
  return what;
}

describe("a write of entries marks only what it may change", () => {
  it("a glass: most of Oggi's selects are given again, and none is wrong", async () => {
    for (const x of selects.values()) await remembered(x.text, x.params, x.options);
    const before = { ...memory.counts };
    await db.transaction(async (tx) => {
      const w = new Writer(tx as unknown as Db, owner);
      const [e] = await w.add(s.entries, [{ kind: "water", day: TODAY, status: "done" }]);
      await w.add(s.entryValues, [{ entryId: e!.id, field: "ml", num: "250" }]);
    });
    for (const x of selects.values())
      expect(rowsIn((await remembered(x.text, x.params, x.options)).rows)).toBe(
        rowsIn((await plain(x.text, x.params, x.options)).rows),
      );
    const asked = memory.counts.asked - before.asked;
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThan(selects.size * 0.35);
  }, 120_000);

  it("120 random transactions: every select as the database answers it", async () => {
    const r = seeded(238);
    const met = new Set<string>();
    const from = { ...memory.counts };
    for (let i = 0; i < 120; i += 1) {
      const did: string[] = [];
      const undone = r.next() < 0.15;
      await db
        .transaction(async (tx) => {
          const w = new Writer(tx as unknown as Db, owner);
          for (let k = r.int(1, 2); k > 0; k -= 1) did.push(await write(w, r));
          if (undone) throw new Error("undone");
        })
        .catch((e: unknown) => {
          if ((e as Error).message !== "undone") throw e;
        });
      did.forEach((d) => met.add(d));
      const given = memory.counts.given;
      for (const x of selects.values()) {
        const had = memory.counts.given;
        const got = (await remembered(x.text, x.params, x.options)).rows;
        // one just asked is the database's answer itself
        if (memory.counts.given === had) continue;
        const is = (await plain(x.text, x.params, x.options)).rows;
        if (rowsIn(got) !== rowsIn(is))
          throw new Error(`${i} ${did.join(" ")} (undone ${undone}): stale ${x.text}`);
      }
      expect(memory.counts.given).toBeGreaterThanOrEqual(given);
    }
    expect(met.size).toBeGreaterThan(10);
    const given = memory.counts.given - from.given;
    const asked = memory.counts.asked - from.asked;
    expect(given).toBeGreaterThan(asked);
  }, 300_000);
});
