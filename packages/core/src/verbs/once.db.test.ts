/**
 * A verb that writes `once` writes its row and its line in the list of changes in one statement
 * (DT-66, Q-591 (a), Q-577 (a); change `2026-12-18-acqua-local`, task 5b; floors.md 5): on
 * random inputs the same rows and the same list as the two statements it replaces; no failure
 * leaves a write off the list or a line without its write; one statement a write.
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { setClosureVerb } from "../day/closure";
import { sayDayVerb, setRoughVerb } from "../day/rough";
import { ensureWeekTargetsVerb } from "../energy/ensure";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { addChange, recordAs, sideOf } from "../sync/list";
import { run, type Verb } from "./door";
import { ownerTables, seeded, type Seeded } from "./property";
import { Writer } from "./writer";

const PHONE = "phone-1";
const BROKEN = "broken";
const DAYS = ["2026-12-01", "2026-12-02", "2026-12-14", "2026-12-18"];
const MONDAYS = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];

/** Two databases: the new path runs on `one`, the two statements on `two`; each also as a phone. */
let one: Db;
let two: Db;
let onePhone: Db;
let twoPhone: Db;
let a: Owner;
let b: Owner;
let statements = 0;
const closes: (() => Promise<void>)[] = [];

beforeAll(async () => {
  const t1 = await createTestDb({ reads: "plain" });
  const t2 = await createTestDb({ reads: "plain" });
  closes.push(t1.close, t2.close);
  one = t1.db as unknown as Db;
  two = t2.db as unknown as Db;
  const ida = await createTestUser(t1.db, "a@example.test");
  const idb = await createTestUser(t1.db, "b@example.test");
  await t2.db.insert(s.user).values([
    { id: ida, name: "a", email: "a@example.test" },
    { id: idb, name: "b", email: "b@example.test" },
  ]);
  a = ownerFromVerifiedSession(ida);
  b = ownerFromVerifiedSession(idb);
  // the same database under a device's name: its lines say the phone's
  onePhone = new Proxy(one, {}) as Db;
  twoPhone = new Proxy(two, {}) as Db;
  recordAs(onePhone, PHONE);
  recordAs(twoPhone, PHONE);
  // every statement sent to `one`'s database, counted as the 18 Dec door measures do
  const c = t1.client as unknown as Record<string, (...x: unknown[]) => unknown>;
  for (const m of ["query", "exec"]) {
    const f = c[m]!.bind(c);
    c[m] = (...x: unknown[]) => (statements++, f(...x));
  }
  // a transaction's too, its BEGIN and COMMIT with them
  const open = t1.client.transaction.bind(t1.client);
  t1.client.transaction = ((write: (tx: object) => Promise<unknown>) => {
    statements += 2;
    return open((tx) =>
      write(
        new Proxy(tx, {
          get: (of, k) => {
            const f = Reflect.get(of, k) as unknown;
            if (typeof f !== "function") return f;
            return (...x: unknown[]) => {
              if (k === "query" || k === "exec") statements++;
              return (f as (...x: unknown[]) => unknown).apply(of, x);
            };
          },
        }),
      ),
    );
  }) as typeof t1.client.transaction;
});
afterAll(async () => {
  for (const c of closes) await c();
});

/** The path the door took before task 5b: the write, then its line in a second statement. */
async function twoStatements<I, R>(
  db: Db,
  owner: Owner,
  verb: Verb<I, R>,
  input: unknown,
) {
  const w = new Writer(db, owner, { once: true });
  const value = await verb.write(w, verb.input.parse(input), null);
  await addChange(db, owner, w.changes, { device: sideOf(db) });
  return { value, changes: w.changes };
}

/** A week's payload as E4 might store it: numbers, words, nested, empty. */
function week(r: Seeded): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (let i = r.int(0, 5); i > 0; i--)
    out[r.pick(["kcal", "protein", "source", "x", "Èé", "tdee", "band"]) + r.int(0, 3)] =
      r.pick([
        () => r.int(-5000, 5000),
        () => Math.round(r.next() * 1e6) / 1e3,
        () => r.next() * 3000,
        () => r.word(),
        () => r.next() < 0.5,
        () => null,
        () => [r.int(0, 9), r.word()],
        () => ({ low: r.int(0, 99), high: r.next() }),
      ])();
  if (r.next() < 0.5) out["source"] = "auto";
  return out;
}

/** The owner's list, as stored: who wrote each line, its rows' text, in its order. */
async function list(db: Db) {
  const res = (await db.execute(
    sql`select user_id, device, rows::text as rows from ${s.changes} order by seq`,
  )) as unknown as { rows: unknown[] };
  return res.rows;
}

/** `created_at`'s default set to one instant, microseconds and all, on both databases. */
async function clockAt(r: Seeded) {
  const at = `2026-12-${String(r.int(1, 28)).padStart(2, "0")} ${r.int(10, 23)}:${r.int(10, 59)}:${r.int(10, 59)}.${String(r.int(0, 999_999)).padStart(6, "0")}+00`;
  for (const db of [one, two])
    await db.execute(
      sql.raw(`alter table decisions alter column created_at set default '${at}'`),
    );
}

/** The test's trigger refused it (Drizzle's error holds the database's as its cause). */
const down = (e: unknown) =>
  /zz down/.test(String((e as { cause?: Error }).cause?.message));

describe("a verb that writes once: its row and its line in one statement (DT-66, Q-591 (a))", () => {
  it("on random inputs, the same rows, the same answer and the same list as the two statements (floors.md 5)", async () => {
    const r = seeded(591);
    const seen = { steps: 0, lines: 0, closures: 0, reopened: 0, weeks: 0, kept: 0 };
    for (let step = 0; step < 160; step++) {
      await clockAt(r);
      const owner = r.next() < 0.8 ? a : b;
      const phone = r.next() < 0.4;
      const isWeek = r.next() < 0.4;
      const verb = (isWeek ? ensureWeekTargetsVerb : setClosureVerb) as Verb<
        unknown,
        unknown
      >;
      const input = isWeek
        ? { monday: r.pick(MONDAYS), week: week(r) }
        : { day: r.pick(DAYS), state: r.pick(["complete", "partial", null]) };
      const linesBefore = (await list(one)).length;
      const ran = await run(phone ? onePhone : one, owner, verb, input);
      const plain = await twoStatements(phone ? twoPhone : two, owner, verb, input);
      if (!ran.ok) throw new Error("refused");
      expect(ran.value).toEqual(plain.value);
      // the same rows, key by key in the same order (`revert` compares a row by its JSON)
      expect(JSON.stringify(ran.changes)).toBe(JSON.stringify(plain.changes));
      expect(ran.changes).toEqual(plain.changes);
      const lines = (await list(one)).length - linesBefore;
      expect(lines).toBe(ran.changes.length ? 1 : 0);
      seen.steps++;
      seen.lines += lines;
      if (!isWeek) {
        if ((input as { state: unknown }).state === null) seen.reopened += lines;
        else seen.closures++;
      } else if (lines) seen.weeks++;
      else seen.kept++;
    }
    expect(await ownerTables(one, a)).toEqual(await ownerTables(two, a));
    expect(await ownerTables(one, b)).toEqual(await ownerTables(two, b));
    const [l1, l2] = [await list(one), await list(two)];
    expect(l1).toEqual(l2);
    // every case met: a closing, a reopening that dropped a row, a new week, a week kept, a phone's line
    expect(seen.closures).toBeGreaterThan(10);
    expect(seen.reopened).toBeGreaterThan(3);
    expect(seen.weeks).toBeGreaterThan(5);
    expect(seen.kept).toBeGreaterThan(10);
    expect(l1.some((x) => (x as { device: string }).device === PHONE)).toBe(true);
    expect(l1.length).toBe(seen.lines);
  });

  it("a failure in the list's insert leaves no write; a failed write leaves no line (Q-591 (a))", async () => {
    for (const db of [one]) {
      await db.execute(
        sql.raw(`create function zz_down() returns trigger language plpgsql as $$
          begin raise exception 'zz down'; end $$`),
      );
      await db.execute(
        sql.raw(`create trigger zz_list_down before insert on changes for each row
          when (new.device = '${BROKEN}') execute function zz_down()`),
      );
      await db.execute(
        sql.raw(`create trigger zz_write_down before insert on decisions for each row
          when (new.payload ? 'zzDown') execute function zz_down()`),
      );
    }
    const broken = new Proxy(one, {}) as Db;
    recordAs(broken, BROKEN);
    // a closed day, so a reopening has a row to drop
    expect(
      (await run(one, a, setClosureVerb, { day: "2026-12-20", state: "complete" })).ok,
    ).toBe(true);
    const tables = await ownerTables(one, a);
    const lines = await list(one);
    for (const [verb, input] of [
      [setClosureVerb, { day: "2026-12-21", state: "partial" }],
      [setClosureVerb, { day: "2026-12-20", state: "partial" }],
      [setClosureVerb, { day: "2026-12-20", state: null }],
      [ensureWeekTargetsVerb, { monday: "2026-12-21", week: { kcal: 2400 } }],
    ] as [Verb<unknown, unknown>, unknown][]) {
      await expect(run(broken, a, verb, input)).rejects.toSatisfy(down);
      expect(await ownerTables(one, a)).toEqual(tables);
      expect(await list(one)).toEqual(lines);
    }
    // the write fails: no line
    await expect(
      run(one, a, ensureWeekTargetsVerb, { monday: "2026-12-21", week: { zzDown: 1 } }),
    ).rejects.toSatisfy(down);
    expect(await ownerTables(one, a)).toEqual(tables);
    expect(await list(one)).toEqual(lines);
  });

  it("a day said by the screen's command: its statements, none written the second time", async () => {
    const say = async (said: unknown, n: number) => {
      statements = 0;
      const id = "00000000-0000-4000-8000-00000000010" + n;
      const ran = await run(
        one,
        b,
        sayDayVerb,
        { day: "2026-12-26", said, asked: { id, lost: [] } },
        { changeId: id },
      );
      return [statements, ran.ok ? ran.changes.length : ran.refused];
    };
    const range = { low: null, high: 5000 };
    const seen = [
      await say(range, 1),
      await say(range, 1),
      await say("whole", 2),
      await say(range, 3),
      await say(null, 4),
    ];
    // BEGIN, the lock, the ids asked for, the write, the closure read, the list's line, COMMIT
    expect(seen).toEqual([
      [7, 1],
      [4, 0],
      [6, 1],
      [8, 2],
      [7, 1],
    ]);
  });

  it("one statement a write: a closing, a reopening, a new week (floors.json beacon-write P2)", async () => {
    const count = async <I, R>(verb: Verb<I, R>, input: unknown) => {
      statements = 0;
      const ran = await run(one, b, verb, input);
      expect(ran.ok && ran.changes.length).toBe(1);
      return statements;
    };
    expect(await count(setClosureVerb, { day: "2026-12-25", state: "complete" })).toBe(1);
    expect(await count(setClosureVerb, { day: "2026-12-25", state: "partial" })).toBe(1);
    expect(await count(setClosureVerb, { day: "2026-12-25", state: null })).toBe(1);
    const rough = { low: 4300, high: 6200 };
    expect(await count(setRoughVerb, { day: "2026-12-25", rough })).toBe(1);
    expect(await count(setRoughVerb, { day: "2026-12-25", rough: null })).toBe(1);
    expect(
      await count(ensureWeekTargetsVerb, { monday: "2026-12-28", week: { kcal: 2400 } }),
    ).toBe(1);
  });
});
