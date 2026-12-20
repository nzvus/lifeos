/**
 * Slice 6 of change 2026-12-19-read-door (PAT-114; W-181, FD-41, MOD-41, DT-30): the micros'
 * mean over a period with its coverage, drawn nowhere (Andamento, step 8). On random voci of two
 * people on PGlite — meals and intakes with lines, servings, brands, salt, foods with and without
 * estimates, in each state, some fulfilled, some in the trash — each day's micros equal Oggi's
 * (`presentDay`'s `dayMicros` of the day's done voci through `foodOf`, on the days as `loadDays`
 * reads them whole, the estimates as `readFoodEstimates` gives them), the previsti apart; the
 * coverage is FD-41's (the kcal of the lines carrying the micro over the day's), counted here
 * apart; a mean is of the judged days only. One person's hand-made days hold FD-41's edge.
 */
import Big from "big.js";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDays, type Day } from "../day";
import { addDays, type IsoDate } from "../engines/time";
import { MICROS } from "../engines/targets";
import { readFoodEstimates } from "../food/catalog";
import { foodOf } from "../food/day";
import { dayMicros } from "../food/micros";
import { lineTotals } from "../food/totals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { isEaten } from "../kinds";
import { seeded } from "../verbs/property";
import { readMicroMeans } from "./micros";
import { FIRST, SPAN, seedEntries, seedTraining, seedWhole } from "./seed";

describe("slice 6: the micros' mean over a period, with coverage (PAT-114, W-181, FD-41)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: Owner[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n] of [
      ["a@example.invalid", 81],
      ["b@example.invalid", 82],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await seedEntries(db, owner, seeded(n), 200);
      await seedTraining(db, owner, seeded(n + 1), 80);
      await seedWhole(db, owner, seeded(n + 2));
      // estimates on most of his foods (a brand's too: «Pasta 500 g», seedWhole's product),
      // salt on some lines' snapshot: what the micros read on view
      const r = seeded(n + 3);
      const foods = await db
        .select({ id: s.catalogItems.id })
        .from(s.catalogItems)
        .where(
          and(eq(s.catalogItems.userId, owner.id), eq(s.catalogItems.catalog, "food")),
        );
      for (const f of foods)
        for (const m of ["vitC", "fe", "ca", "vitD"])
          if (r.next() < 0.6)
            await db.insert(s.catalogValues).values({
              userId: owner.id,
              itemId: f.id,
              field: m,
              num: `${r.int(0, 300)}.${r.int(0, 99)}`,
            });
      const lines = await db
        .select({ id: s.entryLines.id })
        .from(s.entryLines)
        .where(eq(s.entryLines.userId, owner.id));
      for (const l of lines)
        if (r.next() < 0.3)
          await db
            .insert(s.entryLineValues)
            .values({
              userId: owner.id,
              lineId: l.id,
              field: "salt",
              num: `0.${r.int(0, 99)}`,
            })
            .onConflictDoNothing();
      people.push(owner);
    }
  }, 300_000);
  afterAll(() => close());

  /** Oggi's way: the days whole, their foods' estimates, `dayMicros` of the done through `foodOf`. */
  async function today(owner: Owner, from: IsoDate, to: IsoDate) {
    const days = await loadDays(db, owner, from, to);
    const eaten = (d: Day) =>
      [...d.timed, ...d.untimed].filter((i) => isEaten(i.kind.key));
    const ids = [
      ...new Set(
        days.flatMap((d) =>
          eaten(d).flatMap((i) =>
            i.lines.flatMap((l) =>
              [l.itemId, l.productId].filter((x): x is string => !!x),
            ),
          ),
        ),
      ),
    ];
    const est = ids.length ? await readFoodEstimates(db, owner, ids, []) : new Map();
    return days.map((d) => {
      const done = eaten(d)
        .filter((i) => i.status === "done")
        .map((i) => foodOf(i, est));
      const planned = eaten(d)
        .filter((i) => i.status === "planned")
        .map((i) => foodOf(i, est));
      // FD-41, counted apart: the done lines' kcal, and of it the lines carrying each micro
      const kcal = (sv: string | null, l: (typeof done)[number]["lines"][number]) =>
        new Big(lineTotals([l], sv)["kcal"] ?? 0);
      let all = new Big(0);
      const by: Record<string, Big> = {};
      for (const e of done)
        for (const l of e.lines) {
          all = all.plus(kcal(e.servings, l));
          for (const m of MICROS) {
            const has =
              m === "na"
                ? l.values["salt"] !== undefined
                : l.estimates?.[m] !== undefined;
            if (has) by[m] = (by[m] ?? new Big(0)).plus(kcal(e.servings, l));
          }
        }
      return {
        day: d.day,
        done: done.length ? dayMicros(done) : {},
        planned: planned.length ? dayMicros(planned) : {},
        covered: all.gt(0)
          ? Object.fromEntries(
              MICROS.map((m) => [m, (by[m] ?? new Big(0)).div(all).toString()]),
            )
          : {},
        logged: done.length > 0,
      };
    });
  }

  it("each day's micros are Oggi's, the coverage FD-41's, the mean of the judged days; his rows only", async () => {
    const r = seeded(91);
    const met = { judged: 0, notJudged: 0, planned: 0, days: 0 };
    for (let i = 0; i < 60; i++) {
      const owner = r.pick(people);
      const from = addDays(FIRST, r.int(-3, SPAN - 1));
      const to = addDays(from, r.int(0, 30));
      const before = statements;
      const got = await readMicroMeans(db, owner, { from, to }, []);
      const n = statements - before;
      const old = statements;
      const want = await today(owner, from, to);
      expect(n).toBeLessThanOrEqual(statements - old);
      expect(got.days).toEqual(want.map(({ logged: _l, ...d }) => d));
      for (const m of MICROS) {
        const judged = want.filter(
          (d) => d.covered[m] !== undefined && new Big(d.covered[m]!).gte("0.8"),
        );
        const logged = want.filter((d) => d.logged).length;
        // Q-620 (a): known only when ≥ 80 % of the logged days are judged
        const mean =
          judged.length > 0 && new Big(judged.length).gte(new Big("0.8").times(logged))
            ? judged
                .reduce((a, d) => a.plus(d.done[m] ?? 0), new Big(0))
                .div(judged.length)
                .toNumber()
            : null;
        expect(got.means[m]).toEqual({
          mean,
          judged: judged.length,
          logged: want.filter((d) => d.logged).length,
          of: want.length,
        });
        met.judged += judged.length;
        met.notJudged += want.filter((d) => d.logged).length - judged.length;
      }
      met.planned += want.filter((d) => Object.keys(d.planned).length > 0).length;
      met.days += want.filter((d) => Object.keys(d.done).length > 0).length;
    }
    expect(met.judged).toBeGreaterThan(50);
    expect(met.notJudged).toBeGreaterThan(50);
    expect(met.planned).toBeGreaterThan(10);
    expect(met.days).toBeGreaterThan(50);
    // his rows only: an id of the other's never in his answer
    const [a, b] = people as [Owner, Owner];
    const got = await readMicroMeans(
      db,
      a,
      { from: FIRST, to: addDays(FIRST, SPAN - 1) },
      [],
    );
    const theirs = await readMicroMeans(
      db,
      b,
      { from: FIRST, to: addDays(FIRST, SPAN - 1) },
      [],
    );
    expect(got.days).not.toEqual(theirs.days);
  });

  it("FD-41's edge: judged at 80 % of the day's kcal, «non so» under it; the previsti apart", async () => {
    const c = ownerFromVerifiedSession(
      await createTestUser(db as never, "c@example.invalid"),
    );
    const food = async (name: string, values: Record<string, string>) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({ userId: c.id, catalog: "food", name })
        .returning({ id: s.catalogItems.id });
      for (const [field, num] of Object.entries(values))
        await db
          .insert(s.catalogValues)
          .values({ userId: c.id, itemId: row!.id, field, num });
      return row!.id;
    };
    const orange = await food("Arancia", { vitC: "50" });
    const bread = await food("Pane", {});
    const meal = async (
      day: IsoDate,
      status: "done" | "planned",
      lines: [string, string][],
    ) => {
      const [e] = await db
        .insert(s.entries)
        .values({ userId: c.id, kind: "meal", day, status })
        .returning({ id: s.entries.id });
      for (const [position, [itemId, kcal]] of lines.entries()) {
        const [l] = await db
          .insert(s.entryLines)
          .values({
            userId: c.id,
            entryId: e!.id,
            position,
            itemId,
            name: "x",
            quantity: "100",
            unit: "g",
          })
          .returning({ id: s.entryLines.id });
        await db
          .insert(s.entryLineValues)
          .values({ userId: c.id, lineId: l!.id, field: "kcal", num: kcal });
      }
    };
    const d = (k: number) => addDays(FIRST, k);
    await meal(d(0), "done", [
      [orange, "400"],
      [bread, "100"],
    ]); // 80 %: judged
    await meal(d(1), "done", [
      [orange, "300"],
      [bread, "100"],
    ]); // 75 %: «non so»
    await meal(d(3), "planned", [[orange, "100"]]); // a previsto only: not logged
    await db
      .insert(s.entries)
      .values({ userId: c.id, kind: "meal", day: d(0), status: "skipped" });
    const got = await readMicroMeans(db, c, { from: d(0), to: d(3) }, []);
    // Q-620 (a): 1 judged of 2 logged days is under 80 %: «non so», the counts kept
    expect(got.means.vitC).toEqual({ mean: null, judged: 1, logged: 2, of: 4 });
    const one = await readMicroMeans(db, c, { from: d(0), to: d(0) }, []);
    expect(one.means.vitC).toEqual({ mean: 50, judged: 1, logged: 1, of: 1 });
    expect(got.means.fe).toEqual({ mean: null, judged: 0, logged: 2, of: 4 });
    expect(got.days.map((x) => x.covered.vitC ?? null)).toEqual([
      "0.8",
      "0.75",
      null,
      null,
    ]);
    expect(got.days.map((x) => x.done.vitC ?? null)).toEqual([50, 50, null, null]);
    expect(got.days.map((x) => x.planned.vitC ?? null)).toEqual([null, null, null, 50]);
    // a day of no kcal at all is not judged: nothing to measure the share by
    const none = await readMicroMeans(db, c, { from: d(2), to: d(2) }, []);
    expect(none.means.vitC).toEqual({ mean: null, judged: 0, logged: 0, of: 1 });
  });
});
