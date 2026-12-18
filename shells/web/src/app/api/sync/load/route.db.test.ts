/**
 * The first load's route on a real database with the committed migrations (DT-66, DT-30; Q-586 (a);
 * change `2026-12-18-acqua-local`, slice 7): no session, no rows; signed in, the owner's rows only —
 * a second person's rows, list of changes and mark never in it (per-user isolation at `core`'s data
 * boundary, `core/sync/load.ts` `readLoad` through `ownedBy`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { V2_TABLES, type V2TableKey } from "@lifeos/core/account/export-file";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { loadAnswer } from "@lifeos/core/sync/load";
import { logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));

const { GET } = await import("./route");

const ctx = {
  clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  now: new Date("2026-12-18T09:00:00Z"),
  today: "2026-12-18",
  choices: [],
};

let db: Db;
let a: Owner;
let b: Owner;
let close: () => Promise<void>;

/** A water voce and a cibo of `o`'s, written on the server (each adds a row to his list). */
async function rowsOf(o: Owner, name: string) {
  const l = await logThing(
    db,
    o,
    { key: "kind:water", day: ctx.today, minute: null, amount: 250 },
    ctx,
  );
  const f = await act(db, o, "create", "food", null, {
    name,
    values: { kcal: 100 },
  } as never);
  if (!l.ok || !f.ok) throw new Error("write refused");
}

beforeAll(async () => {
  const t = await createTestDb();
  close = t.close;
  db = t.db as unknown as Db;
  state.db = db;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  // a writes more than b, so his mark is past b's
  await rowsOf(a, "Pane di A");
  await rowsOf(b, "Pane di B");
  await rowsOf(a, "Riso di A");
});
afterAll(async () => close());

/** The route called as a device does, signed in as `who` (null: no session). */
async function load(who: Owner | null) {
  state.session = who && { user: { id: who.id } };
  const res = await GET();
  if (res.status !== 200) return { status: res.status, body: await res.text() };
  const text = await new Response(
    res.body!.pipeThrough(new DecompressionStream("gzip")),
  ).text();
  return { status: res.status, body: loadAnswer.parse(JSON.parse(text)) };
}

describe("GET /api/sync/load (DT-66, DT-30)", () => {
  it("no session: 401 and no body", async () => {
    expect(await load(null)).toEqual({ status: 401, body: "" });
  });

  it("signed in as b: b's rows and b's mark only, none of a's", async () => {
    const got = await load(b);
    expect(got.status).toBe(200);
    if (typeof got.body === "string") throw new Error("no load");
    expect(got.body.owner.id).toBe(b.id);
    // each table's rows as the load sends them: without their owner, dates as JSON
    const rowsAs = async (t: (typeof V2_TABLES)[V2TableKey], o: Owner) =>
      (await db.select().from(t).where(ownedBy(t, o)))
        .map(({ userId: _o, ...r }: Record<string, unknown>) => JSON.stringify(r))
        .sort();
    let aRows = 0;
    for (const [k, t] of Object.entries(V2_TABLES) as [
      V2TableKey,
      (typeof V2_TABLES)[V2TableKey],
    ][]) {
      const sent = got.body.tables[k].map((r) => JSON.stringify(r)).sort();
      const theirs = new Set(await rowsAs(t, a));
      aRows += theirs.size;
      // b's rows whole, and none of a's
      expect(sent, k).toEqual(await rowsAs(t, b));
      expect(
        sent.filter((r) => theirs.has(r)),
        k,
      ).toEqual([]);
    }
    expect(aRows).toBeGreaterThan(0);
    expect(JSON.stringify(got.body)).not.toContain("di A");
    // the mark is b's last change, not a's later one
    const seqs = async (o: Owner) =>
      (
        await db
          .select({ seq: s.changes.seq })
          .from(s.changes)
          .where(ownedBy(s.changes, o))
      )
        .map((r) => r.seq)
        .sort((x, y) => x - y);
    const [bs, as] = [await seqs(b), await seqs(a)];
    expect(got.body.mark).toBe(bs.at(-1));
    expect(as.at(-1)!).toBeGreaterThan(got.body.mark);
  });
});
