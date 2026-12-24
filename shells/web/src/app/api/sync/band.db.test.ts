/**
 * The band's facts taken by the device (W-233, W-237): the worker's own road (`Asks`) with the acts
 * the web shell hands it, the sync route between two PGlite. Each fact is on the server once, as if
 * its own action had taken it; a second reading writes nothing; a made-up owner is refused.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { setActs } from "@lifeos/app/device/acts";
import { Asks } from "@lifeos/app/device/asks";
import { bandFacts, type Fact } from "@lifeos/core/band";
import { day, minutes, night, none, ROME } from "@lifeos/core/band/test-band";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { BAND_ACTS } from "../../(app)/band-acts";
import { drawn, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, owner: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({
  getSession: async () => ({ user: { id: (state.owner as Owner).id } }),
}));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

const now = "2026-06-13T10:00:00.000Z";
let server: Db;
let owner: Owner;
let p: Phone;
let asks: Asks;
const closes: (() => Promise<unknown>)[] = [];
beforeAll(async () => {
  setActs(BAND_ACTS as never);
  const t = await createTestDb();
  closes.push(t.close);
  state.db = server = t.db as unknown as Db;
  state.owner = owner = ownerFromVerifiedSession(
    await createTestUser(t.db, "band@example.test"),
  );
  await server.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
  p = await phone(owner, { POST, GET, signIn: () => {} });
  closes.push(p.close);
  asks = new Asks(
    p.db,
    () => p.device.owner(),
    () => void p.device.kick(),
  );
});
afterAll(async () => {
  for (const c of closes) await c();
});

const factsOf = (who: string): Fact[] =>
  bandFacts(
    {
      ...none,
      minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
        "2026-06-11T06:10Z": 300,
      }),
      days: [day("2026-06-10T22:00Z", 300, { hrRest: 55 })],
      nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")],
    },
    { owner: who, clock: ROME },
  );
const put = (facts: Fact[]) => asks.answerAct({ name: "putBand", args: [facts], now });

it("the facts go in here and are the server's after the sync, once; whose they are is said by the device", async () => {
  // before the first load the device knows nobody: nothing is taken, so nothing is held as sent
  expect(await put(factsOf(owner.id))).toEqual({ off: true });
  await p.device.kick();
  expect(await asks.answerAct({ name: "bandUser", args: [], now })).toMatchObject({
    value: { owner: owner.id, clock: ROME },
    wrote: false,
  });
  expect(await put(factsOf(owner.id))).toMatchObject({
    value: { is: "ok" },
    wrote: true,
  });
  await p.settle();
  const rows = await drawn(server, owner);
  expect(rows["entries"]!.length).toBe(3);
  expect(await drawn(p.db, owner)).toEqual(rows);

  expect(await put(factsOf(owner.id))).toMatchObject({
    value: { is: "ok" },
    wrote: false,
  });
  expect(await put(factsOf("someone"))).toMatchObject({
    value: { is: "refused" },
    wrote: false,
  });
  await p.settle();
  expect(await drawn(server, owner)).toEqual(rows);
});
