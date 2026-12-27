// TR-07, MOD-13, MOD-15: a session's own start and end, whatever is tapped after it (the faults
// gym-1, gym-7, gym-8 of `docs/spec/audit-2026-12/data-loss-2026-12-24.md`). Made-up sessions.
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEntry, readTrash, setEntryStatus, setEntryTime } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { finishSession, reopenSession, saveSet, startSession } from "./index";
import { anySet, saveSetVerb } from "./sets";
import { Writer } from "../verbs/writer";

vi.mock("./sets", async (orig) => {
  const real = await orig<typeof import("./sets")>();
  return { ...real, anySet: vi.fn(real.anySet) };
});

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const DAY = "2026-10-16";
/** «19:10» of the day, in Rome (+2). */
const at = (hm: string) => new Date(`${DAY}T${hm}:00+02:00`);
const SET = {
  reps: 8,
  loadKg: "60",
  rir: null,
  durationS: null,
  warmup: false,
  loadEntry: "total" as const,
};

describe("a session keeps the start and the end it had", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let bench: string;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [x] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "exercise", name: "Panca piana" })
      .returning({ id: s.catalogItems.id });
    bench = x!.id;
  });
  afterAll(() => close());

  /** A session at `start`, its row made at `made`, and its one exercise. */
  const session = async (start: string | null, made = start ?? "08:00") => {
    const id = await startSession(db, a, {
      day: DAY,
      startAt: start === null ? null : at(start),
      routineId: null,
      exerciseIds: [bench],
    });
    await db
      .update(s.entries)
      .set({ createdAt: at(made) })
      .where(eq(s.entries.id, id));
    const ex = (await readEntry(db, a, id))!.children[0]!.id;
    return {
      id,
      ex,
      tick: (n: number, hm: string) => saveSet(db, a, ex, n, SET, at(hm)),
    };
  };
  const said = async (id: string) => {
    const [e] = await db.select().from(s.entries).where(eq(s.entries.id, id));
    const min = (await readEntry(db, a, id))!.values["durationMin"];
    return {
      status: e!.status,
      start: e!.startAt?.toISOString() ?? null,
      end: e!.endAt?.toISOString() ?? null,
      min: min === undefined ? null : Number(min),
    };
  };
  const finished = async () => {
    const x = await session("18:00");
    await x.tick(0, "19:00");
    await finishSession(db, a, x.id, at("19:10"));
    return x;
  };
  const whole = {
    status: "done",
    start: at("18:00").toISOString(),
    end: at("19:10").toISOString(),
    min: 70,
  };

  it("finished again with no new set: its first end (gym-1)", async () => {
    const x = await finished();
    expect(await said(x.id)).toEqual(whole);
    // a second screen that still shows it live
    await finishSession(db, a, x.id, at("21:00"));
    expect(await said(x.id)).toEqual(whole);
    // «Riprendi», then «Finisci», twice
    for (const hm of ["22:00", "23:00"]) {
      await reopenSession(db, a, x.id);
      expect(await said(x.id)).toMatchObject({ status: "planned", end: null, min: null });
      await finishSession(db, a, x.id, at(hm));
      expect(await said(x.id)).toEqual(whole);
    }
    // the day's tick taken off, then «Finisci»
    await setEntryStatus(db, a, x.id, "planned");
    await finishSession(db, a, x.id, at("23:30"));
    expect(await said(x.id)).toEqual(whole);
  });

  it("gone on with a new set: it ends when it is finished", async () => {
    const x = await finished();
    await reopenSession(db, a, x.id);
    await x.tick(1, "21:50");
    await finishSession(db, a, x.id, at("22:00"));
    expect(await said(x.id)).toMatchObject({ end: at("22:00").toISOString(), min: 240 });
  });

  it("gone on, the new set being saved as it is finished: it ends when it is finished", async () => {
    const x = await finished();
    await reopenSession(db, a, x.id);
    const input = { exerciseEntryId: x.ex, position: 1, set: SET, at: at("21:50") };
    const save = (on: Db) =>
      saveSetVerb.write(new Writer(on, a), { ...input, opts: {} }, null);
    const waits = new Error("«Finisci» waits for the save");
    // one connection here: the save ends as «Finisci» has read the sets, unless it had to wait
    vi.mocked(anySet).mockImplementationOnce(async (w) => {
      const held = (await w.db.execute(
        sql`select 1 from entries where id = ${x.id} and xmax::text = txid_current()::text`,
      )) as unknown as { rows: unknown[] };
      if (held.rows.length > 0) throw waits;
      await save(w.db as unknown as Db);
      return false;
    });
    const end = () => finishSession(db, a, x.id, at("22:00"));
    const first = await end().catch((e: unknown) => {
      if (e !== waits) throw e;
      return "waits";
    });
    if (first === "waits") {
      await db.transaction((tx) => save(tx as unknown as Db));
      await end();
    }
    expect(await said(x.id)).toMatchObject({ end: at("22:00").toISOString(), min: 240 });
  });

  it("planned ahead: it starts with its first set, the planned hour kept (gym-8)", async () => {
    for (const planned of ["18:00", null]) {
      const x = await session(planned, "08:00");
      await x.tick(0, "19:30");
      await x.tick(1, "19:40");
      await finishSession(db, a, x.id, at("20:30"));
      expect(await said(x.id)).toEqual({
        status: "done",
        start: at("19:30").toISOString(),
        end: at("20:30").toISOString(),
        min: 60,
      });
      // its tick taken off and put back: the true start stays
      await setEntryStatus(db, a, x.id, "planned");
      await setEntryStatus(db, a, x.id, "done");
      expect((await said(x.id)).start).toBe(at("19:30").toISOString());
    }
    // one begun in the gym keeps the moment it was begun
    const live = await session("18:00");
    await live.tick(0, "18:12");
    expect((await said(live.id)).start).toBe(at("18:00").toISOString());
  });

  it("tapped twice, a routine begins one session (gym-10)", async () => {
    const tap = (tappedAt: Date, exerciseIds = [bench]) =>
      startSession(db, a, {
        day: DAY,
        startAt: tappedAt,
        tappedAt,
        routineId: null,
        exerciseIds,
      });
    const now = new Date();
    const [one, two] = await Promise.all([tap(now), tap(new Date(now.getTime() + 400))]);
    expect(two).toBe(one);
    expect((await readEntry(db, a, one))!.children).toHaveLength(1);
    // another thing tapped at once, and the same one later, are their own
    expect(await tap(now, [])).not.toBe(one);
    expect(await tap(new Date(now.getTime() + 60_000))).not.toBe(one);
  });

  it("the bin lists every entry it holds (undo-4)", async () => {
    const now = new Date();
    await db.insert(s.entries).values(
      Array.from({ length: 201 }, () => ({
        userId: a.id,
        kind: "water",
        day: DAY,
        status: "done" as const,
        deletedAt: now,
      })),
    );
    expect(await readTrash(db, a, now)).toHaveLength(201);
  });

  it("given another hour while in progress or planned: not done by it (gym-7)", async () => {
    const x = await session("18:00");
    await x.tick(0, "18:12");
    await setEntryTime(db, a, x.id, 17 * 60 + 45, clock, at("18:20"));
    expect(await said(x.id)).toMatchObject({
      status: "planned",
      start: at("17:45").toISOString(),
    });
    // a finished one moved to another hour of the past stays done
    const done = await finished();
    await setEntryTime(db, a, done.id, 17 * 60, clock, at("20:00"));
    expect(await said(done.id)).toMatchObject({ status: "done", min: 70 });
  });
});
