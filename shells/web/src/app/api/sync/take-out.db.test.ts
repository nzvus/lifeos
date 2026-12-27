/**
 * A planned thing taken out on a phone's own copy of Oggi, then sent (PL-44, PL-40, W-219;
 * ADR-0070, W-237): gone from that day on both sides, not written again by the server's page, and
 * «Annulla» on the phone gives it back on both. Made-up data; on the server: `oggi/take-out.db.test.ts`.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import type { IsoDate } from "@lifeos/core/engines/time";
import { clock, on, TODAY } from "@lifeos/core/plans/test-repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { readAside } from "@lifeos/core/sync/outbox";
import { undo } from "@lifeos/core/verbs";
import { removeEntry, removeLine } from "../../(app)/oggi/day-acts";
import { skipRepeat } from "../../(app)/oggi/repeat-acts";
import {
  asks,
  BY_HAND,
  EVENING,
  planBed,
  stands,
  type Thing,
} from "../../(app)/oggi/test-planned";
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

const WAYS = {
  "the swipe": (bed: ReturnType<typeof planBed>, id: string) =>
    removeEntry(bed.place(), id),
  "its only food taken out": async (bed: ReturnType<typeof planBed>, id: string) => {
    const l = await bed.place().db.query.entryLines.findFirst({
      where: (t, { eq }) => eq(t.entryId, id),
    });
    return removeLine(bed.place(), id, l!.id);
  },
};
type Case = { way: string; day: IsoDate; from: string };
const FILLED: Case[] = [TODAY, on(3)].map((day) => ({
  ...{ day, way: "the swipe on its row", from: "only filled" },
}));
const CASES: Case[] = Object.keys(WAYS).flatMap((way) =>
  [TODAY, on(3)].flatMap((day) =>
    ["by hand", "by the repeat"].map((from) => ({ way, day, from })),
  ),
);

it.each([...CASES, ...FILLED])("$from on $day, by $way", async ({ way, day, from }) => {
  const a: Owner = ownerFromVerifiedSession(
    await createTestUser(server as never, `phone${(people += 1)}@example.test`),
  );
  await server.insert(s.settings).values({ userId: a.id, timezone: "Europe/Rome" });
  const there = planBed(() => ({ db: server, a }));
  const t: Thing = await there.thing("cibo");
  const blockId = await there.repeat(t, EVENING);
  const hand = from === "by hand";
  const fill = from === "only filled";
  const set = () => (hand ? t.put(day, BY_HAND) : there.written(blockId, day, EVENING));
  const id = fill ? blockId : await set();
  const p = await phone(a, {
    ...{ POST, GET },
    signIn: (x) => void (state.session = { user: { id: x.id } }),
  });
  closes.push(p.close);
  await p.device.kick();
  const here = planBed(() => ({ db: p.db, a }));
  const before = stands(hand ? BY_HAND : EVENING);
  expect(await here.both(t, day)).toEqual(before);

  const same = async (is: ReturnType<typeof stands>) => {
    await p.settle();
    await writeDayPlan(server, a, day, clock);
    await p.settle();
    expect(await readAside(p.db, a)).toEqual([]);
    expect(await drawn(p.db, a)).toEqual(await drawn(server, a));
    for (const bed of [here, there]) {
      expect(await bed.both(t, day)).toEqual(is);
      expect(await bed.both(t, on(4))).toEqual(stands(EVENING));
    }
  };
  const out = fill
    ? await skipRepeat(here.place(), id, day, asks())
    : await WAYS[way as keyof typeof WAYS](here, id);
  expect(await here.both(t, day)).toEqual(stands());
  await same(stands());
  expect(await undo(p.db, a, here.kept(out))).toMatchObject({ ok: true });
  await same(before);
});
