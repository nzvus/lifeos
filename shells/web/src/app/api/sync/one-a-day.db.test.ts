/**
 * One day of a repeat written on a phone and on the server before a sync (PL-40, PL-44; DT-66,
 * ADR-0070, Q-647 (a)): one entry a day is the repeat's. Taken out on either side it is out, what
 * was typed on it stays, and nothing is set aside. Made-up data; the joins of the repeats
 * themselves: `repeat-twins.db.test.ts`.
 */
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { setEntryNote } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { onRepeatDay, skipDay } from "@lifeos/core/plans/repeat-day";
import { clock, on } from "@lifeos/core/plans/test-repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { readAside } from "@lifeos/core/sync/outbox";
import { recorded } from "@lifeos/core/verbs/undo";
import { revert } from "@lifeos/core/verbs/writer";
import { EVENING, p as now, planBed } from "../../(app)/oggi/test-planned";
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
/** A phone in step with the server, a cibo repeated every evening on both. */
async function repeated() {
  const a: Owner = ownerFromVerifiedSession(
    await createTestUser(server as never, `day${++people}@example.test`),
  );
  await server.insert(s.settings).values({ userId: a.id, timezone: "Europe/Rome" });
  const bed = planBed(() => ({ db: server, a }));
  const blockId = await bed.repeat(await bed.thing("cibo"), EVENING);
  const signIn = (x: Owner) => void (state.session = { user: { id: x.id } });
  const p = await phone(a, { POST, GET, signIn });
  closes.push(p.close);
  await p.device.kick();
  const out = (db: Db) => skipDay(db, a, { ...now, blockId, day: DAY });
  /** The server's Oggi opened on that day: its row, only what the repeat holds. */
  const fill = () => writeDayPlan(server, a, DAY, clock);
  const live = and(eq(s.entries.userId, a.id), eq(s.entries.day, DAY));
  /** Sent and taken, nothing aside, both the same: what is on the day, Oggi opened again. */
  const after = async () => {
    await p.settle();
    expect(await readAside(p.db, a)).toEqual([]);
    await fill();
    await p.settle();
    expect(await drawn(p.db, a)).toEqual(await drawn(server, a));
    return server
      .select()
      .from(s.entries)
      .where(and(live, isNull(s.entries.deletedAt)));
  };
  return { a, p, blockId, out, fill, after };
}

it("a day taken out on both: out, on both", async () => {
  const { p, out, after } = await repeated();
  expect(await out(server)).toMatchObject({ ok: true });
  expect(await out(p.db)).toMatchObject({ ok: true });
  expect(await after()).toEqual([]);
});

it("filled there, taken out here: out; «Annulla» here gives it back", async () => {
  const { a, p, blockId, out, fill, after } = await repeated();
  expect(await fill()).toBe(1);
  const mine = await recorded(() => out(p.db));
  expect(await after()).toEqual([]);
  expect(await revert(p.db, a, mine.changes)).toEqual({ ok: true });
  expect(await after()).toMatchObject([{ blockId, status: "planned" }]);
});

it("filled there and a note typed on it, taken out here: it stays with its note", async () => {
  const { a, p, blockId, out, fill, after } = await repeated();
  await fill();
  const its = and(eq(s.entries.blockId, blockId), eq(s.entries.day, DAY));
  const [row] = await server.select().from(s.entries).where(its);
  await setEntryNote(server, a, row!.id, "server");
  await out(p.db);
  expect(await after()).toMatchObject([{ id: row!.id, note: "server", blockId }]);
});

it("filled there, given another hour here: one, at that hour", async () => {
  const { a, p, blockId, fill, after } = await repeated();
  await fill();
  const act = { do: "time" as const, minute: EVENING + 60 };
  const mine = await onRepeatDay(p.db, a, { ...now, blockId, day: DAY, act });
  if (!mine.ok) throw new Error(mine.refused);
  expect(await after()).toMatchObject([{ id: mine.id, blockId }]);
});
