/**
 * An esercizio alone, a percorso walked and one run, repeated on a phone and on the server before a
 * sync (W-283, PL-44; DT-66, ADR-0070): their blocco is met as a cibo's is (`repeat-twins`,
 * `one-a-day`), and a run ticked on both has one set. Made-up data.
 */
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { instantAt } from "@lifeos/core/engines/time";
import { setEntryStatus } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readBlocks } from "@lifeos/core/plans/blocks";
import { repeatEntry } from "@lifeos/core/plans/repeat";
import { onRepeatDay, skipDay } from "@lifeos/core/plans/repeat-day";
import { clock, on } from "@lifeos/core/plans/test-repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { readAside } from "@lifeos/core/sync/outbox";
import { EVENING, NIGHT, p as now, planBed } from "../../(app)/oggi/test-planned";
import { drawn, phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, session: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

let server: Db;
let people = 0;
const closes: (() => Promise<unknown>)[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  closes.push(t.close);
  state.db = server = t.db as unknown as Db;
});
afterAll(async () => {
  for (const c of closes) await c();
});

const DAY = on(1);
type Kind = "exercise" | "walk" | "run";
/** A phone in step with the server, the thing planned by hand on both, not repeated yet. */
async function planned(kind: Kind) {
  const a: Owner = ownerFromVerifiedSession(
    await createTestUser(server as never, `train${++people}@example.test`),
  );
  await server.insert(s.settings).values({ userId: a.id, timezone: "Europe/Rome" });
  const t = await planBed(() => ({ db: server, a })).thing(kind);
  const id = await t.put(on(0), EVENING);
  const signIn = (x: Owner) => void (state.session = { user: { id: x.id } });
  const p = await phone(a, { POST, GET, signIn });
  closes.push(p.close);
  await p.device.kick();
  const repeat = async (db: Db, minute: number = EVENING, days = [2, 4]) => {
    const when = { days, at: { minute } };
    const r = await repeatEntry(db, a, { ...now, id, when, amounts: false });
    if (!r.ok) throw new Error(r.refused);
    return r.blockId;
  };
  /** Sent and taken, nothing aside, both the same; what is on the day. */
  const after = async () => {
    await p.settle();
    expect(await readAside(p.db, a)).toEqual([]);
    expect(await drawn(p.db, a)).toEqual(await drawn(server, a));
    const live = and(eq(s.entries.userId, a.id), eq(s.entries.day, DAY));
    const top = and(live, isNull(s.entries.parentId), isNull(s.entries.deletedAt));
    return server.select().from(s.entries).where(top);
  };
  return { a, p, id, t, repeat, after };
}
/** DAY is a Thursday. */
const every = [1, 2, 3, 4, 5, 6, 7];

describe.each(["exercise", "walk", "run"] as const)("a %s", (kind) => {
  it("repeated on both at one hour: one repeat, on the days of both; at two: two", async () => {
    const one = await planned(kind);
    const theirs = await one.repeat(server);
    await one.repeat(one.p.db, EVENING, [4, 6]);
    await one.after();
    expect(await readBlocks(server, one.a)).toMatchObject([
      { id: theirs, items: [{ itemId: one.t.id }], recurrence: { days: [2, 4, 6] } },
    ]);
    const two = await planned(kind);
    await two.repeat(server);
    await two.repeat(two.p.db, NIGHT);
    await two.after();
    expect((await readBlocks(server, two.a)).map((b) => b.items[0]!.itemId)).toEqual([
      two.t.id,
      two.t.id,
    ]);
  });

  it("its day opened on both: one row; moved on the phone, taken out there: so on both", async () => {
    const { a, p, repeat, after } = await planned(kind);
    const blockId = await repeat(server, EVENING, every);
    await p.settle();
    await writeDayPlan(p.db, a, DAY, clock);
    await writeDayPlan(server, a, DAY, clock);
    expect(await after()).toMatchObject([{ blockId, status: "planned" }]);
    const act = { do: "time", minute: NIGHT } as const;
    await onRepeatDay(p.db, a, { ...now, blockId, day: DAY, act });
    expect(await after()).toMatchObject([{ startAt: instantAt(DAY, NIGHT, clock) }]);
    await skipDay(p.db, a, { ...now, blockId, day: DAY });
    expect(await after()).toEqual([]);
    await writeDayPlan(server, a, DAY, clock);
    expect(await after()).toEqual([]);
  });
});

it("a run ticked on both: done once, with one set", async () => {
  const { a, p, repeat, after } = await planned("run");
  await repeat(server, EVENING, every);
  await writeDayPlan(server, a, DAY, clock);
  const [row] = await after();
  const tick = { at: instantAt(DAY, NIGHT, clock), today: DAY };
  for (const db of [server, p.db]) await setEntryStatus(db, a, row!.id, "done", tick);
  expect(await after()).toMatchObject([{ id: row!.id, status: "done" }]);
  for (const db of [server, p.db])
    expect(
      await db.select().from(s.trainingSets).where(eq(s.trainingSets.userId, a.id)),
    ).toMatchObject([{ durationS: 20 * 60, distanceM: "3000.0", done: true }]);
});
