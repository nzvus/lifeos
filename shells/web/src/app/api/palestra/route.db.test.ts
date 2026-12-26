/**
 * A session started from the add of the device's Oggi (W-237, Q-296 (a)): only signed in, only the
 * owner's own routine or exercise, the session on his day with what he tapped.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { readExercises, setRoutineExercises } from "@lifeos/core/training";
import { furnish } from "../sync/test-acts";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");

const send = (body: string) =>
  POST(new Request("http://localhost/api/palestra", { method: "POST", body }));
const start = (id: string) => send(JSON.stringify({ key: "item:" + id }));
let db: Db;
let close: () => Promise<unknown>;
let [me, other] = ["", ""];

beforeAll(async () => {
  const t = await createTestDb();
  close = t.close;
  state.db = t.db;
  db = t.db as unknown as Db;
  me = await createTestUser(t.db, "a@example.test");
  other = await createTestUser(t.db, "b@example.test");
  await furnish(db, ownerFromVerifiedSession(me), "2026-12-16");
}, 60_000);
beforeEach(() => void (state.session = { user: { id: me } }));
afterAll(() => close());

const sessions = (userId: string) =>
  db
    .select()
    .from(s.entries)
    .where(and(eq(s.entries.userId, userId), eq(s.entries.kind, "session")));

describe("/api/palestra", () => {
  it("nobody signed in: 401; no key: 400; nothing written", async () => {
    const had = (await sessions(me)).length;
    expect((await send("{}")).status).toBe(400);
    expect((await send("no json")).status).toBe(400);
    state.session = null;
    const [x] = await readExercises(db, ownerFromVerifiedSession(me));
    expect((await start(x!.id)).status).toBe(401);
    expect(await sessions(me)).toHaveLength(had);
  });

  it("his exercise: a session of that one exercise; another's, or none: null", async () => {
    const owner = ownerFromVerifiedSession(me);
    const [x] = await readExercises(db, owner);
    const { session } = (await (await start(x!.id)).json()) as { session: string };
    const kids = await db.select().from(s.entries).where(eq(s.entries.parentId, session));
    expect((await sessions(me)).map((e) => e.id)).toContain(session);
    expect(kids.map((k) => k.itemId)).toEqual([x!.id]);
    expect(await (await send(JSON.stringify({ key: "food:" + x!.id }))).json()).toEqual({
      session: null,
    });
    state.session = { user: { id: other } };
    expect(await (await start(x!.id)).json()).toEqual({ session: null });
    expect(await sessions(other)).toEqual([]);
  });

  it("sent again with its id after more than one tap's time: the same session", async () => {
    const [x] = await readExercises(db, ownerFromVerifiedSession(me));
    const made = crypto.randomUUID();
    const body = JSON.stringify({ key: "item:" + x!.id, made });
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // past the test before's own tap on it, which would be this one's double
      vi.setSystemTime(Date.now() + 40_000);
      expect(await (await send(body)).json()).toEqual({ session: made });
      const had = (await sessions(me)).length;
      vi.setSystemTime(Date.now() + 40_000);
      expect(await (await send(body)).json()).toEqual({ session: made });
      expect(await sessions(me)).toHaveLength(had);
    } finally {
      vi.useRealTimers();
    }
  });

  it("his routine: a session of its exercises, in its order", async () => {
    const owner = ownerFromVerifiedSession(me);
    const item = async (catalog: "exercise" | "routine", name: string) => {
      const [made] = await db
        .insert(s.catalogItems)
        .values({ userId: me, catalog, name })
        .returning({ id: s.catalogItems.id });
      return made!.id;
    };
    const r = await item("routine", "Gambe");
    const order = [await item("exercise", "Squat"), await item("exercise", "Affondi")];
    order.reverse();
    expect(await setRoutineExercises(db, owner, r, order)).toBe("ok");
    const { session } = (await (await start(r)).json()) as { session: string };
    const kids = await db
      .select({ itemId: s.entries.itemId, at: s.entryValues.num })
      .from(s.entries)
      .innerJoin(s.entryValues, eq(s.entryValues.entryId, s.entries.id))
      .where(and(eq(s.entries.parentId, session), eq(s.entryValues.field, "position")));
    kids.sort((a, b) => Number(a.at) - Number(b.at));
    expect(kids.map((k) => k.itemId)).toEqual(order);
  });
});
