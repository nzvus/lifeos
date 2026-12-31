/**
 * Two commands at the same moment (W-287): every pair of those that touch a repeat's day, on a
 * Postgres of its own and two connections. The first stops before each of its statements in turn,
 * the second runs there, and what is left is judged: nothing logged in the Cestino, no planned row
 * under a stopped repeat, no refusal of the database's, and a list of changes that says what is stored.
 * The tests have one connection, so none of them can see this. By hand, about a minute:
 *
 *   npx tsx scripts/race/pairs.ts [--only stop,opening2] [--core <another core's src>]
 *
 * It needs Postgres on this computer (`initdb`, `pg_ctl`); its folder goes when it ends.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import type { Db } from "../../packages/core/src/db/db";
import type { Owner } from "../../packages/core/src/identity/owner";

const { values: args } = parseArgs({
  options: { only: { type: "string" }, core: { type: "string" } },
});
const src = path.resolve(
  args.core ?? path.join(import.meta.dirname, "../../packages/core/src"),
);
const from = <T>(file: string) => import(path.join(src, file)) as Promise<T>;
type Core = typeof import("../../packages/core/src/db/schema") &
  typeof import("../../packages/core/src/verbs/door") &
  typeof import("../../packages/core/src/verbs/writer") &
  typeof import("../../packages/core/src/plans/repeat") &
  typeof import("../../packages/core/src/plans/repeat-day") &
  typeof import("../../packages/core/src/plans/write-day") &
  typeof import("../../packages/core/src/entries/write") &
  typeof import("../../packages/core/src/entries/trash") &
  typeof import("../../packages/core/src/entries/status") &
  typeof import("../../packages/core/src/training/session") &
  typeof import("../../packages/core/src/training/sets") &
  typeof import("../../packages/core/src/engines/time") &
  typeof import("../../packages/core/src/identity/owner");
const files = [
  ...[
    "db/schema/index",
    "verbs/door",
    "verbs/writer",
    "plans/repeat",
    "plans/repeat-day",
  ],
  ...["plans/write-day", "entries/write", "entries/trash", "entries/status"],
  ...["training/session", "training/sets", "engines/time", "identity/owner"],
];

/** How long the first waits for the second: past it, the second is held by a row of the first. */
const HELD_MS = 60;
/** How soon this Postgres looks for two that wait for each other: over the time above. */
const DEADLOCK_MS = 90;
const AT_ONCE = 24;

const home = mkdtempSync(path.join(os.tmpdir(), "race-"));
const quiet = { stdio: "ignore" } as const;
const data = path.join(home, "data");
execFileSync("initdb", ["-D", data, "-U", "race", "-A", "trust", "--no-sync"], quiet);
const set = [
  `-k ${home} -c listen_addresses= -c fsync=off -c max_connections=200`,
  `-c deadlock_timeout=${DEADLOCK_MS}ms`,
].join(" ");
execFileSync(
  "pg_ctl",
  ["-D", data, "-w", "-l", path.join(home, "log"), "-o", set, "start"],
  quiet,
);

/** The first command's connection: stopped before its `at`-th statement, where `meet` runs. */
type Stop = { at: number; seen: number; meet: () => Promise<unknown> };
function open(stop?: Stop) {
  class Client extends pg.Client {}
  const ask = pg.Client.prototype.query as (...a: unknown[]) => unknown;
  const query = function (this: pg.Client, ...q: unknown[]) {
    const go = () => ask.apply(this, q);
    const text = typeof q[0] === "string" ? q[0] : (q[0] as { text?: string })?.text;
    if (!stop || !text || /^\s*begin/i.test(text) || typeof q.at(-1) === "function")
      return go();
    stop.seen += 1;
    return stop.seen === stop.at ? stop.meet().then(go) : go();
  };
  Object.assign(Client.prototype, { query });
  const pool = new pg.Pool({
    host: home,
    user: "race",
    database: "postgres",
    max: 3,
    Client,
  });
  return { pool, db: drizzle(pool) as unknown as Db };
}

async function main() {
  const c = Object.assign({}, ...(await Promise.all(files.map(from)))) as Core;
  const main = open();
  const { db } = main;
  await migrate(db as never, { migrationsFolder: "drizzle" });

  const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
  const TODAY = "2026-11-11" as Parameters<typeof c.addDays>[0];
  const [d1, d2, d3] = [c.addDays(TODAY, 1), c.addDays(TODAY, 2), c.addDays(TODAY, 3)];
  const NOW = c.instantAt(TODAY, 1200, clock);
  const p = { today: TODAY, clock, at: NOW };
  const days = [1, 2, 3, 4, 5, 6, 7];

  /** A user whose oats, or whose scheda, repeats every day, tomorrow's row written. */
  async function bed(of: "meal" | "session") {
    const userId = crypto.randomUUID();
    await db
      .insert(c.user)
      .values({ id: userId, name: "r", email: `${userId}@race.test` });
    const a: Owner = c.ownerFromVerifiedSession(userId as never);
    const item = async (catalog: string, name: string) => {
      const [r] = await db
        .insert(c.catalogItems)
        .values({ userId, catalog, name })
        .returning();
      return r!.id;
    };
    const its = await item(of === "meal" ? "food" : "routine", "Oats");
    const line = {
      itemId: its,
      productId: null,
      name: "Oats",
      quantity: "60",
      unit: "g",
    };
    const meal = {
      ...{ kind: "meal", day: TODAY, status: "done" as const, startAt: NOW, endAt: null },
      ...{ note: "", values: [], lines: [{ ...line, per100: { kcal: "370" } }] },
    };
    let e0: string;
    if (of === "meal") e0 = await c.call(db, a, c.createEntryVerb, meal);
    else {
      const lift = await item("exercise", "Bench");
      const part = { userId, itemId: its, partItemId: lift, position: 0 };
      await db.insert(c.catalogParts).values(part);
      const session = { day: TODAY, startAt: NOW, routineId: its, exerciseIds: [lift] };
      e0 = await c.startSession(db, a, session);
    }
    const when = { days, at: { minute: 480 } };
    const r = await c.repeatEntry(db, a, { ...p, id: e0, when, amounts: false });
    if (!r.ok) throw new Error(r.refused);
    await c.writeDayPlan(db, a, d1, clock);
    // a command whose «Annulla» goes a row at a time: it wrote its row, then changed it
    const time = { do: "time" as const, minute: 700 };
    const put3 = { ...p, blockId: r.blockId, day: d3, act: time };
    const third = of === "meal" ? await c.run(db, a, c.onRepeatDayVerb, put3) : undefined;
    const wrote = third?.ok ? third.changes : [];
    const rows = await db.select().from(c.entries).where(eq(c.entries.userId, userId));
    const e1 = rows.find((x) => x.day === d1 && !x.parentId)!.id;
    const e3 = rows.find((x) => x.day === d3)?.id ?? "";
    const x1 = rows.find((x) => x.parentId === e1)?.id ?? "";
    return {
      ...{ a, userId, e0, e1, e3, x1, meal, wrote },
      block: r.blockId,
      ask: crypto.randomUUID(),
    };
  }
  type Bed = Awaited<ReturnType<typeof bed>>;
  type Command = (db: Db, b: Bed) => Promise<unknown>;
  const at = (minute: number) => ({ days, at: { minute } });
  const morning = { days, at: { part: "morning" as const } };

  const shared: Record<string, Command> = {
    stop: (db, b) => c.stopRepeat(db, b.a, { ...p, id: b.e0 }),
    stopE1: (db, b) => c.stopRepeat(db, b.a, { ...p, id: b.e1 }),
    stopOf: (db, b) => c.stopRepeatOf(db, b.a, { ...p, blockId: b.block }),
    skip1: (db, b) => c.skipDay(db, b.a, { ...p, blockId: b.block, day: d1 }),
    out1: (db, b) => c.trashPlanned(db, b.a, [b.e1]),
    hourOf: (db, b) =>
      c.changeRepeatOf(db, b.a, { ...p, blockId: b.block, when: at(600) }),
    opening2: (db, b) => c.writeDayPlan(db, b.a, d2, clock),
  };
  const commands: Record<"meal" | "session", Record<string, Command>> = {
    meal: {
      ...shared,
      skip2: (db, b) =>
        c.skipDay(db, b.a, {
          ...p,
          blockId: b.block,
          day: d2,
          asked: { id: b.ask, lost: [] },
        }),
      time2: (db, b) =>
        c.onRepeatDay(db, b.a, {
          ...p,
          blockId: b.block,
          day: d2,
          act: { do: "time", minute: 700 },
        }),
      hour: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e0, when: at(540), amounts: false }),
      hourE1: (db, b) =>
        c.repeatEntry(db, b.a, { ...p, id: b.e1, when: morning, amounts: true }),
      tick1: (db, b) => c.setEntryStatus(db, b.a, b.e1, "done", { at: NOW, today: d1 }),
      tick3: (db, b) => c.setEntryStatus(db, b.a, b.e3, "done", { at: NOW, today: d1 }),
      undo3: (db, b) => c.revert(db, b.a, b.wrote),
      trash1: (db, b) => c.trashEntry(db, b.a, b.e1),
      put: (db, b) => c.call(db, b.a, c.createEntryVerb, b.meal),
    },
    session: {
      ...shared,
      set1: (db, b) =>
        c.saveSet(
          ...([db, b.a, b.x1, 0] as const),
          {
            ...{ reps: 5, loadKg: "60", loadEntry: "total", rir: null },
            ...{ durationS: null, warmup: false },
          },
          NOW,
        ),
      end1: (db, b) => c.finishSession(db, b.a, b.e1, NOW),
    },
  };

  /** What is wrong in what the two left; `asked`: the user took that very entry out. */
  async function judge(b: Bed, asked: boolean) {
    const bad: string[] = [];
    const [block] = await db
      .select()
      .from(c.catalogItems)
      .where(eq(c.catalogItems.id, b.block));
    const rows = await db.select().from(c.entries).where(eq(c.entries.userId, b.userId));
    const sets = await db
      .select()
      .from(c.trainingSets)
      .where(eq(c.trainingSets.userId, b.userId));
    const gone = (id: string | null) => rows.some((e) => e.id === id && e.deletedAt);
    const left = (e: (typeof rows)[number]) =>
      e.blockId === b.block && !e.deletedAt && e.status === "planned" && e.day >= TODAY;
    const withSet = new Set(
      sets.map((s) => rows.find((e) => e.id === s.entryId)?.parentId ?? null),
    );
    if (
      block!.archivedAt &&
      rows.some((e) => left(e) && e.id !== b.e0 && !withSet.has(e.id))
    )
      bad.push("a planned row under a stopped repeat");
    if (!asked && rows.some((e) => e.status === "done" && e.deletedAt))
      bad.push("a done entry in the Cestino");
    if (
      sets.some(
        (s) => gone(s.entryId) || gone(rows.find((e) => e.id === s.entryId)!.parentId),
      )
    )
      bad.push("a set in the Cestino");
    const state = new Map<string, string>();
    const lines = await db
      .select()
      .from(c.changes)
      .where(eq(c.changes.userId, b.userId))
      .orderBy(asc(c.changes.seq));
    for (const change of lines.flatMap((l) => l.rows).map(c.revive)) {
      const keys = c.keyOf(c.TABLES.get(change.table)!);
      const key = (x: Record<string, unknown>) => change.table + c.keyText(keys, x);
      for (const x of change.before) {
        const held = state.get(key(x));
        if (held !== undefined && held !== JSON.stringify(x))
          bad.push(`the list: an old «before» of ${change.table}`);
        state.delete(key(x));
      }
      for (const x of change.after) state.set(key(x), JSON.stringify(x));
    }
    for (const [name, table] of c.TABLES) {
      if (name === "changes") continue;
      for (const x of await db.select().from(table).where(eq(table.userId, b.userId))) {
        const key = name + c.keyText(c.keyOf(table), x);
        const held = state.get(key);
        state.delete(key);
        if (held !== undefined && held !== JSON.stringify(x))
          bad.push(`the list: the last «after» is not the row of ${name}`);
      }
    }
    if (state.size) bad.push("the list: it holds a row that is gone");
    return bad;
  }

  /** Whether a row the repeat wrote is done. */
  const anyDone = async (b: Bed) =>
    (await db.select().from(c.entries).where(eq(c.entries.userId, b.userId))).some(
      (e) => e.status === "done" && e.id !== b.e0,
    );

  const only = args.only?.split(",");
  const found = new Map<string, number[]>();
  const jobs: (() => Promise<void>)[] = [];
  let [pairs, runs] = [0, 0];
  for (const of of ["meal", "session"] as const)
    for (const [x, first] of Object.entries(commands[of]))
      for (const [y, second] of Object.entries(commands[of])) {
        if (only && !only.includes(x) && !only.includes(y)) continue;
        pairs += 1;
        jobs.push(async () => {
          for (let k = 1; ; k += 1) {
            const b = await bed(of);
            const said = (r: Promise<unknown>) =>
              r.then(
                (value) => ({ value, wrong: null }),
                (e: { cause?: { code?: string } }) => ({
                  value: null,
                  wrong: `refused: ${e.cause?.code ?? String(e)}`,
                }),
              );
            const other = open();
            let beside: ReturnType<typeof said> | undefined;
            const meet = () => {
              beside = said(second(other.db, b));
              return Promise.race([beside, new Promise((r) => setTimeout(r, HELD_MS))]);
            };
            const own = open({ at: k, seen: 0, meet });
            const said1 = await said(first(own.db, b));
            const said2 = beside ? await beside : null;
            const met = beside !== undefined;
            await Promise.all([own.pool.end(), other.pool.end()]);
            if (!met) return;
            runs += 1;
            const asked = [x, y].includes("trash1");
            const both = [said1, said2].filter((s) => s !== null);
            const bad = both.flatMap((s) => s.wrong ?? []);
            const answers = both.map(
              (s) => s.value as { ok?: boolean; refused?: string },
            );
            const ticked = (both.map((s) => s.value) as unknown[]).includes("planned");
            if ([x, y].includes("tick3") && ticked && answers.some((v) => v?.ok))
              if ([x, y].includes("undo3"))
                bad.push("a tick and the undo of its row both done");
            if (answers.some((v) => v?.refused === "done") && !(await anyDone(b)))
              bad.push("«done» said of an entry that is not");
            for (const w of new Set([...bad, ...(await judge(b, asked))])) {
              const key = `${of}: ${x} stopped, ${y} runs: ${w}`;
              found.set(key, [...(found.get(key) ?? []), k]);
            }
          }
        });
      }
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let job; (job = jobs.shift());) await job();
    }),
  );
  await main.pool.end();
  for (const [what, ks] of [...found].sort()) console.log(`${what} (at ${ks.join(",")})`);
  console.log(`${pairs} pairs, ${runs} meetings, ${found.size} wrong`);
  return found.size ? 1 : 0;
}

let code = 1;
try {
  code = await main();
} finally {
  execFileSync("pg_ctl", ["-D", data, "-m", "immediate", "stop"], quiet);
  rmSync(home, { recursive: true, force: true });
}
process.exit(code);
