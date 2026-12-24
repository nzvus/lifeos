/**
 * The mends of the data faults of 24 Dec (`docs/spec/audit-2026-12/data-loss-2026-12-24.md`) on the
 * device's own road (W-237, ADR-0070): the worker's (`Asks`) with the acts the web shell hands it,
 * the sync route between two PGlite. Each rule is core's own test's; here, that the device keeps it
 * and the server then holds the same. Made-up data.
 */
import { and, desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { setActs } from "@lifeos/app/device/acts";
import { Asks } from "@lifeos/app/device/asks";
import { bandFacts } from "@lifeos/core/band";
import { night, none, ROME } from "@lifeos/core/band/test-band";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { createEntry, readEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { startSession } from "@lifeos/core/training";
import { BAND_ACTS } from "../../(app)/band-acts";
import { DAY_ACTS } from "../../(app)/oggi/day-acts";
import { drawn, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, owner: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({
  getSession: async () => ({ user: { id: (state.owner as Owner).id } }),
}));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

const DAY = "2026-06-11";
const now = "2026-06-11T10:00:00.000Z";
let server: Db;
let owner: Owner;
let p: Phone;
let asks: Asks;
const closes: (() => Promise<unknown>)[] = [];
let session: string;
beforeAll(async () => {
  setActs({ ...DAY_ACTS, ...BAND_ACTS } as never);
  const t = await createTestDb();
  closes.push(t.close);
  state.db = server = t.db as unknown as Db;
  state.owner = owner = ownerFromVerifiedSession(
    await createTestUser(t.db, "mends@example.test"),
  );
  await server.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
  await createEntry(
    server,
    owner,
    {
      kind: "weigh_in",
      day: "2026-06-09",
      startAt: new Date("2026-06-09T05:00:00Z"),
      endAt: null,
      status: "done",
      note: "",
      values: [
        { field: "weightKg", num: "70.5" },
        { field: "waistCm", num: "90" },
      ],
    } as never,
    new Date("2026-06-09T05:00:00Z"),
  );
  const [bench] = await server
    .insert(s.catalogItems)
    .values({ userId: owner.id, catalog: "exercise", name: "Panca piana" })
    .returning({ id: s.catalogItems.id });
  session = await startSession(server, owner, {
    day: DAY,
    startAt: new Date("2026-06-11T16:00:00Z"),
    routineId: null,
    exerciseIds: [bench!.id],
  });
  p = await phone(owner, { POST, GET, signIn: () => {} });
  closes.push(p.close);
  await p.device.kick();
  asks = new Asks(
    p.db,
    () => p.device.owner(),
    () => {},
  );
}, 120_000);
afterAll(async () => {
  for (const c of closes) await c();
});

const act = async (name: string, ...args: unknown[]) => {
  const a = await asks.answerAct({ name, args, now });
  if (!("value" in a)) throw new Error(JSON.stringify(a));
  return a.value;
};
/** Sent, and the server's rows the device's. */
const inStep = async () => {
  await p.settle();
  expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
  expect(await drawn(server, owner)).toEqual(await drawn(p.db, owner));
};

it("a tap on «Peso» repeats the kg alone, never the last waist (MOD-12)", async () => {
  const picked = await act("logPick", "kind:weigh_in", DAY, 540);
  expect(picked).toMatchObject({ id: expect.any(String) });
  const { id } = picked as { id: string };
  expect((await readEntry(p.db, owner, id))!.values).toEqual({ weightKg: "70.5000" });
  await inStep();
});

it("a session given a past hour is not done till it is finished (MOD-15, TR-07)", async () => {
  expect(await act("setTime", session, 8 * 60)).not.toBeNull();
  const [e] = await p.db.select().from(s.entries).where(eq(s.entries.id, session));
  expect([e!.status, e!.startAt?.toISOString()]).toEqual([
    "planned",
    "2026-06-11T06:00:00.000Z",
  ]);
  await inStep();
});

it("a band's night whose bed was corrected keeps the bed and still gets its waking (BD-44)", async () => {
  const facts = (wake: string) =>
    bandFacts(
      { ...none, nights: [night("2026-06-10T21:00Z", wake)] },
      { owner: owner.id, clock: ROME },
    );
  expect(await act("putBand", facts("2026-06-11T04:00Z"))).toEqual({ is: "ok" });
  const read = async () => {
    const [e] = await p.db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.userId, owner.id), eq(s.entries.kind, "sleep")))
      .orderBy(desc(s.entries.day));
    return e!;
  };
  const { id } = await read();
  await act("setEnd", id, "start", 22 * 60 + 30);
  await act("putBand", facts("2026-06-11T05:30Z"));
  const e = await read();
  expect([e.id, e.startAt?.toISOString(), e.endAt?.toISOString()]).toEqual([
    id,
    "2026-06-10T20:30:00.000Z",
    "2026-06-11T05:30:00.000Z",
  ]);
  await inStep();
});
