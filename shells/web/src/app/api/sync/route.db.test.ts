/**
 * The sync route's handler on a real database with the committed migrations (DT-66, DT-30;
 * Q-590 (a); change `2026-12-18-acqua-local`, slice 6): the session's owner only, the batch
 * checked by its schema, what changed since the mark, a repeat stored once, `reset` storing
 * nothing, a change the database refuses answered 409 and logged, never thrown.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  V2_FORMAT,
  V2_TABLES,
  V2_VERSION,
  type V2File,
} from "@lifeos/core/account/export-file";
import { replaceFile } from "@lifeos/core/account/load-file";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { syncAnswer } from "@lifeos/core/sync/batch";
import { logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { ownerTables } from "@lifeos/core/verbs/property";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));

const { POST } = await import("./route");

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-18T09:00:00Z");
const ctx = { clock, now, today: "2026-12-18", choices: [] };
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let db: Db;
let a: Owner;
let b: Owner;
let close: () => Promise<void>;

beforeAll(async () => {
  const t = await createTestDb();
  close = t.close;
  db = t.db as unknown as Db;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  state.db = db;
});
afterAll(async () => close());

/** The route called as a device does, signed in as `who` (null: no session). */
async function post(who: Owner | null, body: unknown) {
  state.session = who && { user: { id: who.id } };
  const res = await POST(
    new Request("http://localhost/api/sync", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
  return { status: res.status, body: res.status === 401 ? null : await res.json() };
}

/** A water voce written on the server for `o`; its entry row as a device would send it back. */
async function water(o: Owner) {
  const l = await logThing(
    db,
    o,
    { key: "kind:water", day: "2026-12-18", minute: null, amount: 250 },
    ctx,
  );
  if (!l.ok) throw new Error("water refused");
  const row = l.undo.find((c) => c.table === "entries")!.after[0]!;
  return JSON.parse(JSON.stringify(row)) as Record<string, unknown>;
}
const noted = (row: Record<string, unknown>, note: string) => ({
  table: "entries",
  before: [row],
  after: [{ ...row, note }],
});
const listed = (o: Owner) =>
  db.select().from(s.changes).where(ownedBy(s.changes, o)).orderBy(s.changes.seq);
const noteOf = async (o: Owner, id: unknown) =>
  (
    await db
      .select({ note: s.entries.note })
      .from(s.entries)
      .where(and(ownedBy(s.entries, o), eq(s.entries.id, String(id))))
  )[0]?.note;

describe("POST /api/sync (DT-66, DT-30)", () => {
  it("no session: 401, nothing read or stored", async () => {
    const list = await listed(a);
    expect((await post(null, { device: "p", mark: 0, changes: [] })).status).toBe(401);
    expect(await listed(a)).toEqual(list);
  });

  it("a body off the schema: 400 «invalid»", async () => {
    for (const body of [
      "{not json",
      { device: "p", changes: [] },
      { device: "p", mark: -1, changes: [] },
    ]) {
      const got = await post(a, body);
      expect(got.status, JSON.stringify(body)).toBe(400);
      expect(got.body).toMatchObject({ ok: false, refused: "invalid" });
    }
  });

  it("a batch stored and what changed since: the answer as the device reads it, a repeat stored once", async () => {
    const first = await post(a, { device: "phone-1", mark: 0, changes: [] });
    expect(first.status).toBe(200);
    const start = syncAnswer.parse(first.body);
    if (start.reset) throw new Error("reset at 0");
    const row = await water(a);
    const batch = {
      device: "phone-1",
      mark: start.mark,
      changes: [{ changeId: uuid(1), rows: [noted(row, "dal telefono")] }],
    };
    const got = await post(a, batch);
    expect(got.status).toBe(200);
    const answer = syncAnswer.parse(got.body);
    if (answer.reset) throw new Error("reset");
    // since was read first: the server's water, not the batch it then stored
    expect(answer.changes.map((c) => c.device)).toEqual(["server"]);
    expect(answer.stored).toEqual([]);
    expect(answer.sent).toEqual({ stored: 1, known: 0 });
    expect(await noteOf(a, row["id"])).toBe("dal telefono");
    // the same batch again (its answer lost): known, nothing changes
    const tables = await ownerTables(db, a);
    const list = await listed(a);
    const again = syncAnswer.parse((await post(a, batch)).body);
    if (again.reset) throw new Error("reset");
    expect(again.sent).toEqual({ stored: 0, known: 1 });
    expect(await ownerTables(db, a)).toEqual(tables);
    expect(await listed(a)).toEqual(list);
    // from its new mark, its own change comes back as its id only
    const next = syncAnswer.parse(
      (await post(a, { device: "phone-1", mark: answer.mark, changes: [] })).body,
    );
    if (next.reset) throw new Error("reset");
    expect(next.stored).toEqual([uuid(1)]);
    expect(next.changes).toEqual([]);
  });

  it("a second person's rows: 403 «not_owner», nothing stored (DT-30)", async () => {
    const theirs = await water(b);
    const before = [await ownerTables(db, a), await ownerTables(db, b)];
    const lists = [await listed(a), await listed(b)];
    const got = await post(a, {
      device: "phone-1",
      mark: 0,
      changes: [{ changeId: uuid(2), rows: [noted(theirs, "di a")] }],
    });
    expect(got.status).toBe(403);
    expect(got.body).toMatchObject({ ok: false, refused: "not_owner" });
    expect([await ownerTables(db, a), await ownerTables(db, b)]).toEqual(before);
    expect([await listed(a), await listed(b)]).toEqual(lists);
  });

  it("a change the database refuses (a unique index): 409 «conflict» with its id, logged, nothing of the batch stored", async () => {
    const made = await act(db, a, "create", "food", null, {
      name: "Pane",
      values: { kcal: 250 },
    } as never);
    if (!made.ok || !made.undo) throw new Error("refused");
    const food = made.undo.find((c) => c.table === "catalog_items")!.after[0]!;
    // the same name made on another device, under its own id: the live name is unique
    const twin = { ...JSON.parse(JSON.stringify(food)), id: uuid(99) };
    const row = await water(a);
    const tables = await ownerTables(db, a);
    const list = await listed(a);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const got = await post(a, {
      device: "phone-1",
      mark: 0,
      changes: [
        { changeId: uuid(3), rows: [noted(row, "prima")] },
        {
          changeId: uuid(4),
          rows: [{ table: "catalog_items", before: [], after: [twin] }],
        },
      ],
    });
    expect(got.status).toBe(409);
    expect(got.body).toMatchObject({ ok: false, refused: "conflict", changeId: uuid(4) });
    expect(got.body.detail).toMatch(/^23505 .*catalog_items_live_name_uq/);
    expect(log).toHaveBeenCalledWith(
      "[sync] refused:",
      "conflict",
      uuid(4),
      got.body.detail,
    );
    log.mockRestore();
    expect(await ownerTables(db, a)).toEqual(tables);
    expect(await listed(a)).toEqual(list);
  });

  it("a mark gone after a load of an export: «reset», the batch not stored (Q-590 (a))", async () => {
    const since = syncAnswer.parse(
      (await post(a, { device: "phone-1", mark: 0, changes: [] })).body,
    );
    if (since.reset || !since.mark) throw new Error("no mark");
    const row = await water(a);
    const tables = Object.fromEntries(Object.keys(V2_TABLES).map((k) => [k, []]));
    const file = {
      format: V2_FORMAT,
      version: V2_VERSION,
      exportedAt: now.toISOString(),
      account: null,
      tables,
      report: { from: {}, counts: {}, dropped: [], estimates: 0, notes: [] },
    } as unknown as V2File;
    await replaceFile(db as never, file, a.id);
    const after = await ownerTables(db, a);
    const got = await post(a, {
      device: "phone-1",
      mark: since.mark,
      changes: [
        { changeId: uuid(5), rows: [{ table: "entries", before: [], after: [row] }] },
      ],
    });
    expect(got.status).toBe(200);
    expect(syncAnswer.parse(got.body)).toEqual({ ok: true, reset: true });
    expect(await ownerTables(db, a)).toEqual(after);
    expect(await listed(a)).toEqual([]);
  });
});
