/**
 * Entries read by whole weeks on a device (W-237 A1; `core/read/weeks.ts`), and the gym's history
 * out of one read of it all: the same rows, in the same order, as the one statement the server
 * sends — for the frames and specs Oggi has and random ones, an exercise moved off its session's
 * day among them.
 */
import type { PGlite } from "@electric-sql/pglite";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Memory } from "@lifeos/app/device/memory";
import type { Db } from "@lifeos/core/db/db";
import { keepFor, keptCounts } from "@lifeos/core/db/kept";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readDaysAnd } from "@lifeos/core/day/read";
import { readEnergyRows, readSessions } from "@lifeos/core/energy/read";
import { addDays } from "@lifeos/core/engines/time";
import { readCreatineDoses } from "@lifeos/core/food/creatine-read";
import { readRoleKcal } from "@lifeos/core/food/portion-read";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { entryRows, type AskedRow, type RowSpec } from "@lifeos/core/read/rows";
import { seedEntries, seedTraining, FIRST, SPAN } from "@lifeos/core/read/seed";
import { readHistoryRows, readMuscleDays } from "@lifeos/core/training/history";
import { seeded } from "@lifeos/core/verbs/property";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
type Spec = RowSpec<keyof AskedRow>;
const done = ["done"] as const;

let device: Db;
let memory: Memory;
let plain: Db;
let owner: Owner;
let close: () => Promise<unknown>;

beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  close = t.close;
  const db = t.db as unknown as Db;
  owner = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  await seedEntries(db, owner, seeded(11), 220);
  await seedTraining(db, owner, seeded(12), 40);
  const client = (db as unknown as { $client: PGlite }).$client;
  plain = drizzle({ query: client.query.bind(client) } as unknown as PGlite, {
    schema: s,
  }) as unknown as Db;
  memory = new Memory(client);
  device = drizzle(client, { schema: s }) as unknown as Db;
  keepFor(device, memory.tools());
  await memory.look();
}, 120_000);
afterAll(() => close());

/** Specs as Oggi's readers send them, and one that names no column. */
const specs = (from: string, to: string, end: string): Spec[] => [
  {
    types: "all",
    frame: { from: addDays(from, 1), to },
    also: { types: ["sleep", "nap"], frame: { from, to: end }, status: done },
    fields: [],
    columns: ["whole", "shown"],
  },
  { types: "all", frame: { from, to }, fields: ["ml"] },
  {
    types: ["session"],
    children: ["session_exercise"],
    frame: { from, to },
    fields: ["position"],
    only: { status: done },
    sets: [
      "position",
      "side",
      "warmup",
      "done",
      "reps",
      "loadKg",
      "rir",
      "durationS",
      "distanceM",
      "inclinePct",
      "startedAt",
      "endedAt",
    ],
    columns: ["id", "day", "startAt", "parentId", "createdAt", "sets"],
  },
  {
    types: ["weigh_in", "sleep", "nap", "session"],
    children: ["session_exercise"],
    frame: { from, to },
    also: { types: ["sleep", "nap"], frame: { from: end, to: end }, status: done },
    fields: ["weightKg"],
    only: { status: done },
    columns: ["day", "startAt", "values"],
  },
  // the two frames keep the shared type by another state: one statement
  {
    types: ["sleep", "meal"],
    frame: { from, to },
    also: { types: ["sleep"], frame: { from: end, to: end }, status: done },
    fields: [],
    columns: ["id", "kind"],
  },
  {
    types: ["meal", "intake"],
    frame: { from, to },
    fields: ["servings"],
    only: { status: done },
    lines: { fields: ["kcal"], columns: ["quantity", "values"] },
    columns: ["day", "startAt", "values", "lines"],
  },
];

/** Days read by `readMuscleDays`: none would prove nothing. */
let trained = 0;
const priced = { meals: 0, moved: 0, sessions: 0 };
const compare = async (seed: number, rounds: number) => {
  const r = seeded(seed);
  const ids = await plain
    .selectDistinct({ id: s.entries.itemId })
    .from(s.entries)
    .where(and(eq(s.entries.kind, "session_exercise"), isNotNull(s.entries.itemId)));
  for (let i = 0; i < rounds; i += 1) {
    const from = addDays(FIRST, r.int(-5, SPAN));
    const to = addDays(from, r.pick([0, 1, 6, 13, 28, 60, 120]));
    const at = `${seed} ${i} ${from} ${to}`;
    for (const [k, spec] of specs(from, to, addDays(to, 1)).entries())
      expect((await entryRows(device, owner, spec)).entries, `${at} spec ${k}`).toEqual(
        (await entryRows(plain, owner, spec)).entries,
      );
    // a day's price: its meals and moves out of the weeks whole, its sessions by blocks
    const [mine, theirs] = [
      await readEnergyRows(device, owner, from, to),
      await readEnergyRows(plain, owner, from, to),
    ];
    expect(mine, at).toEqual(theirs);
    priced.meals += theirs.meals.filter((m) => m.kcal > 0).length;
    priced.moved += theirs.weighIns.length + theirs.steps.length + theirs.sleeps!.length;
    priced.sessions += theirs.sessions.filter((x) => x.exercises.length > 0).length;
    const some = ids.flatMap((x) => (r.next() < 0.4 ? [x.id!] : []));
    expect(await readHistoryRows(device, owner, some, from, to), at).toEqual(
      await readHistoryRows(plain, owner, some, from, to),
    );
    // these two name no order: their callers add them up
    const sorted = (rows: unknown[]) => rows.map((x) => JSON.stringify(x)).sort();
    expect(sorted(await readRoleKcal(device, owner, to, clock)), at).toEqual(
      sorted(await readRoleKcal(plain, owner, to, clock)),
    );
    expect(sorted([...(await readCreatineDoses(device, owner, to))]), at).toEqual(
      sorted([...(await readCreatineDoses(plain, owner, to))]),
    );
    const catalog = [{ id: "x", kind: null, muscles: ["chest"] }];
    const [a, b] = [
      await readMuscleDays(device, owner, to, catalog),
      await readMuscleDays(plain, owner, to, catalog),
    ];
    expect(a("x"), at).toEqual(b("x"));
    trained += b("x")?.days.length ?? 0;
  }
};

describe("a device's reads by weeks", () => {
  it("give the rows of the one statement, in its order", async () => {
    keptCounts.kept = 0;
    await compare(1, 25);
    // most weeks were asked before by another frame
    expect(keptCounts.kept).toBeGreaterThan(300);
    expect(trained).toBeGreaterThan(20);
    expect(Math.min(...Object.values(priced)), JSON.stringify(priced)).toBeGreaterThan(5);
  }, 240_000);

  it("a day's price asks nothing its week and its costs have not asked, but the closures", async () => {
    await memory.look(); // all forgotten
    const day = addDays(FIRST, 60);
    const [from, end] = [addDays(day, -14), addDays(day, 1)];
    await readDaysAnd(device, owner, addDays(day, -13), day, undefined, {
      types: ["sleep", "nap"],
      from,
      to: end,
      status: ["done"],
    });
    await readSessions(device, owner, addDays(day, -34), end);
    const body = { sex: null, birthYear: null, heightCm: null };
    const asked = memory.counts.asked;
    await readEnergyRows(device, owner, from, day, body);
    expect(memory.counts.asked - asked).toBeLessThanOrEqual(2);
  });

  it("and so after writes, an exercise on another day than its session's among them", async () => {
    await device.execute(sql`update entries set day = day + 9 where id in
      (select id from entries where kind = 'session_exercise' and parent_id is not null order by id limit 12)`);
    await device.execute(sql`update entries set status = 'done' where id in
      (select id from entries where kind in ('session', 'meal') order by id limit 9)`);
    await compare(2, 15);
  }, 240_000);
});
