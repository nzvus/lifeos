/**
 * conditional.ts step 6: a server that holds nothing takes the last request's answers together
 * and checks them in one statement. Whatever was written while no server ran, whatever the store
 * lost, holds wrong or does not answer, each read is still the plain one (`verify` throws when
 * it is not), and the list never brings another owner's answer.
 */
import { and, eq, gte, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { conditionalPglite, pgliteDb, requestScope } from "./client";
import type { Db } from "./db";
import * as schema from "./schema";
import { decisions, entries, goals, settings } from "./schema";
import { packedStore, type Kv } from "./store";
import { createTestDb, createTestUser, type TestDb } from "./test-db";

const SENT = /^select 0 as i where|string_agg\(i::text/;

describe("a woken server takes the last answers together", () => {
  let writes: TestDb;
  let client: PGlite;
  let close: () => Promise<void>;
  let ann: string;
  let bob: string;
  const items = new Map<string, unknown>();
  const asked: string[] = [];
  let kv: Kv;

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    writes = t.db;
    client = t.client;
    close = t.close;
    ann = await createTestUser(writes, "ann@example.test");
    bob = await createTestUser(writes, "bob@example.test");
    for (const userId of [ann, bob]) await writes.insert(settings).values({ userId });
  });
  afterAll(() => close());
  beforeEach(() => {
    items.clear();
    kv = {
      get: (k) => (asked.push(k), Promise.resolve(items.get(k) ?? null)),
      set: (k, v) => Promise.resolve(void items.set(k, v)),
    };
  });

  /** A client no layer has touched, over the one database. */
  const raw = () =>
    ({
      parsers: client.parsers,
      query: (...a: Parameters<PGlite["query"]>) => client.query(...a),
      transaction: (...a: Parameters<PGlite["transaction"]>) => client.transaction(...a),
    }) as unknown as PGlite;

  /** A new server on the same database and store. */
  function server() {
    const sent: { text: string; chars: number }[] = [];
    const db = drizzle({ client: raw(), schema });
    const mine = db.$client as unknown as PGlite;
    const scope = conditionalPglite(mine, {
      verify: true,
      store: packedStore(kv, { waitMs: 20 }),
      wire: (text, a) => sent.push({ text, chars: JSON.stringify(a.rows).length }),
    });
    return { db: pgliteDb(db, scope) as unknown as Db, sent };
  }

  /** A page: the settings, then reads one after another, some by day, some by ids found. */
  async function page(
    on: Db,
    userId: string,
    day: string,
    other = false,
    first = () => {},
  ) {
    const db = requestScope(on);
    const out: unknown[] = [
      await db.select().from(settings).where(eq(settings.userId, userId)),
    ];
    if (other) {
      for (const metric of ["a", "b", "c", "d"])
        out.push(
          await db
            .select({ id: goals.id })
            .from(goals)
            .where(and(eq(goals.userId, userId), eq(goals.metric, metric))),
        );
      return out;
    }
    const mine = eq(entries.userId, userId);
    const today = await db
      .select({ id: entries.id, kind: entries.kind })
      .from(entries)
      .where(and(mine, eq(entries.day, day)))
      .orderBy(entries.id);
    first();
    out.push(
      today,
      await db
        .select({ id: entries.id, day: entries.day })
        .from(entries)
        .where(and(mine, gte(entries.day, day)))
        .orderBy(entries.id),
      await db.select().from(goals).where(eq(goals.userId, userId)).orderBy(goals.id),
      await db.select().from(decisions).where(eq(decisions.userId, userId)),
      await db
        .select({ id: entries.id, status: entries.status })
        .from(entries)
        .where(
          and(
            mine,
            inArray(entries.id, today.length ? today.map((e) => e.id) : [userId]),
          ),
        )
        .orderBy(entries.id),
    );
    return out;
  }

  /** Until the request before has written its list (LIST_AFTER_MS). */
  async function ends(run: () => Promise<unknown>) {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    try {
      await run();
      await vi.advanceTimersByTimeAsync(3000);
    } finally {
      vi.useRealTimers();
    }
  }
  const add = (userId: string, day: string, n = 1) =>
    writes.insert(entries).values(
      Array.from({ length: n }, () => ({
        userId,
        day,
        kind: "weigh_in",
        startAt: new Date(`${day}T08:00:00Z`),
        status: "done" as const,
      })),
    );
  const D = "2026-12-16";

  it("one sweep instead of a question a read, and no row sent again", async () => {
    await add(ann, D, 3);
    const one = server();
    const before = await (async () => {
      let got: unknown;
      await ends(async () => (got = await page(one.db, ann, D)));
      return got;
    })();
    const two = server();
    expect(await page(two.db, ann, D)).toEqual(before);
    // the position, the first read's md5, the sweep
    expect(two.sent).toHaveLength(3);
    expect(two.sent.filter((s) => SENT.test(s.text))).toHaveLength(1);
    expect(two.sent.reduce((n, s) => n + s.chars, 0)).toBeLessThan(200);
  });

  it("the next day: the same reads moved on are asked before the page asks them", async () => {
    await ends(() => page(server().db, ann, D));
    const two = server();
    const at: number[] = [];
    await page(two.db, ann, "2026-12-17", false, () => at.push(two.sent.length));
    // all there once the day's first read is answered; only the ids it found are asked after
    expect(two.sent.length - at[0]!).toBeLessThanOrEqual(1);
    expect(at[0]!).toBeGreaterThan(3);
  });

  it("another page of the same owner has its own list", async () => {
    await ends(() => page(server().db, ann, D));
    const one = server();
    await ends(() => page(one.db, ann, D, true));
    const two = server();
    await page(two.db, ann, D);
    expect(two.sent).toHaveLength(3);
    const three = server();
    await page(three.db, ann, D, true);
    expect(three.sent).toHaveLength(3);
  });

  it("nothing of another owner's is asked for, even when the store's list names it", async () => {
    await add(bob, D, 2);
    await ends(() => page(server().db, bob, D));
    const bobs = new Set(items.keys());
    await ends(() => page(server().db, ann, D));
    asked.length = 0;
    await page(server().db, ann, D);
    expect(asked.length).toBeGreaterThan(5);
    expect(asked.filter((k) => bobs.has(k))).toEqual([]);
    // a list that lies: bob's statements put in ann's own
    const store = packedStore(kv);
    const key = (id: string) => {
      const q = writes.select().from(settings).where(eq(settings.userId, id)).toSQL();
      return `after|${q.sql}|${JSON.stringify(q.params)}`;
    };
    const his = (await store.get(key(bob)))!;
    expect(his.rows[0]!.length).toBeGreaterThan(3);
    store.set(key(ann), his);
    asked.length = 0;
    await page(server().db, ann, D);
    expect(asked.filter((k) => bobs.has(k))).toEqual([]);
  });

  it("random: writes between two servers, answers gone, altered or swapped, a store that hangs", async () => {
    let seed = 20261224;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * n);
    };
    const days = ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-20"];
    const good = kv;
    let swept = 0;
    for (let step = 0; step < 150; step += 1) {
      const who = rnd(3) ? ann : bob;
      const s = server();
      // `verify` in the layer throws when an answer is not the database's own
      await ends(() => page(s.db, who, days[rnd(4)]!, rnd(4) === 0));
      swept += s.sent.filter((x) => SENT.test(x.text)).length;
      for (let w = rnd(4); w > 0; w -= 1) {
        const what = rnd(4);
        if (what === 0) await add(rnd(2) ? ann : bob, days[rnd(4)]!, 1 + rnd(2));
        if (what === 1)
          await writes
            .update(entries)
            .set({ status: rnd(2) ? "skipped" : "done" })
            .where(and(eq(entries.userId, who), eq(entries.day, days[rnd(4)]!)));
        if (what === 2)
          await writes
            .delete(entries)
            .where(and(eq(entries.userId, who), eq(entries.day, days[rnd(4)]!)));
        if (what === 3)
          await writes.insert(goals).values({
            userId: who,
            metric: "abcd"[rnd(4)]!,
            target: "reach",
            value: String(rnd(9)),
            sinceDay: D,
          });
      }
      const names = [...items.keys()];
      const some = () => names[rnd(names.length)]!;
      const harm = rnd(8);
      if (harm === 0) items.delete(some());
      if (harm === 1) items.set(some(), "not an answer");
      if (harm === 2) items.set(some(), items.get(some()));
      if (harm === 3) items.clear();
      kv =
        harm === 4
          ? { ...good, get: () => new Promise(() => undefined) }
          : harm === 5
            ? { ...good, get: () => Promise.reject(new Error("paused")) }
            : good;
    }
    // it was really run, not always passed by
    expect(swept).toBeGreaterThan(40);
  }, 60_000);
});
