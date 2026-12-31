import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seedTraining, seedWhole } from "../read/seed";
import { seeded } from "../verbs/property";
import { readKindTable, readKindThings, tableAsk, type KindTable } from "./csv";
import { exportAll } from "./export";
import { SET_HEADER } from "./set-table";

type SetRow = typeof s.trainingSets.$inferSelect;
type EntryRow = typeof s.entries.$inferSelect;
const ROME = "Europe/Rome";
const ask = (from: string | null, to: string | null, thing: string | null = null) =>
  tableAsk({ kind: "session", from, to, thing })!;

/** A row as an object by its column. */
const records = (t: KindTable) =>
  t.rows.map((r) => Object.fromEntries(t.header.map((h, i) => [h, r[i]!])));

const num = (v: string | undefined) => (v ? Number(v) : null);
/** What a row of the table says of its set, and the same of a set of the whole export. */
const said = (r: Record<string, string>) => ({
  day: r["giorno"],
  warmup: r["warmup"] === "sì",
  side: r["side"] || null,
  loadKg: num(r["loadKg"]),
  loadText: r["loadText"] || null,
  loadEntry: r["loadEntry"] || null,
  approx: r["loadApprox"] === "sì",
  reps: num(r["reps"]),
  rir: num(r["rir"]),
  durationS: num(r["durationS"]),
  distanceM: num(r["distanceM"]),
  speedKmh: num(r["speedKmh"]),
  inclinePct: num(r["inclinePct"]),
  start: r["startedAt"],
  end: r["endedAt"],
  done: r["done"] === "sì",
  note: r["nota"],
});
const clock = (d: Date | null) =>
  d ? d.toLocaleTimeString("it-IT", { timeZone: ROME, hour12: false }) : "";
const kept = (x: SetRow, e: EntryRow, session: EntryRow) => ({
  day: e.day,
  warmup: x.warmup,
  side: x.side,
  loadKg: num(x.loadKg ?? ""),
  loadText: x.loadText,
  loadEntry: x.loadKg === null ? null : x.loadEntry,
  approx: x.loadApprox,
  reps: x.reps,
  rir: x.rir,
  durationS: x.durationS,
  distanceM: num(x.distanceM ?? ""),
  speedKmh: num(x.speedKmh ?? ""),
  inclinePct: num(x.inclinePct ?? ""),
  start: clock(x.startedAt),
  end: clock(x.endedAt),
  done: x.done,
  note: session.note,
});
const sorted = (rows: object[]) => rows.map((r) => JSON.stringify(r)).sort();

describe("the sessions as a table, a row a set (W-160, DT-40)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let ids: Awaited<ReturnType<typeof month>>;
  const item = async (who: Owner, catalog: string, name: string) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    return row!.id;
  };
  const entry = async (who: Owner, v: Omit<typeof s.entries.$inferInsert, "userId">) => {
    const [row] = await db
      .insert(s.entries)
      .values({ userId: who.id, ...v })
      .returning({ id: s.entries.id });
    return row!.id;
  };

  /** December: a session every other day, Push and Pull in turn, each two exercises of 4 sets. */
  async function month(who: Owner, mark: string) {
    const push = await item(who, "routine", "Push" + mark);
    const pull = await item(who, "routine", "Pull" + mark);
    const bench = await item(who, "exercise", "Panca" + mark);
    const curl = await item(who, "exercise", "Curl manubri" + mark);
    const row = await item(who, "exercise", "Rematore" + mark);
    for (let n = 0; n < 15; n++) {
      const day = addDays("2026-12-01" as IsoDate, n * 2);
      const at = (min: number) =>
        new Date(Date.parse(day + "T17:00:00Z") + min * 60_000 + 7_000);
      const isPush = n % 2 === 0;
      const session = await entry(who, {
        ...{ kind: "session", day, status: "done", startAt: at(0), endAt: at(60) },
        ...{ itemId: isPush ? push : pull, note: n === 3 ? "spalla; dolente" : "" },
      });
      const of = [isPush ? bench : row, curl];
      // the second is written first: the order is the stored place's
      for (const place of [1, 0]) {
        const child = await entry(who, {
          ...{ kind: "session_exercise", day, status: "done" },
          ...{ parentId: session, itemId: of[place]! },
        });
        await db
          .insert(s.entryValues)
          .values({ userId: who.id, entryId: child, field: "position", num: `${place}` });
        const base = { userId: who.id, entryId: child, done: true };
        const load = String(60 + n / 2);
        await db.insert(s.trainingSets).values(
          place === 0
            ? [
                { ...base, position: 0, warmup: true, reps: 10, loadKg: "20" },
                ...[1, 2, 3].map((position) => ({
                  ...{ ...base, position, reps: 8, loadKg: load, rir: 4 - position },
                  ...{ startedAt: at(position * 4), endedAt: at(position * 4 + 1) },
                })),
              ]
            : [
                {
                  ...{ ...base, position: 0, reps: 12, loadKg: "28" },
                  ...{ loadEntry: "per_dumbbell" as const, loadText: "2×14" },
                },
                { ...base, position: 1, reps: 11, loadKg: "14", side: "left" as const },
                { ...base, position: 2, reps: 10, loadKg: "14", side: "right" as const },
                { ...base, position: 3, done: false, loadText: "stack 7" },
              ],
        );
      }
    }
    return { push, pull, bench, curl, row };
  }

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    ids = await month(a, "");
    await month(b, " di b");
  });
  afterAll(() => close());

  /** From the whole export: its live entries in the frame, and the sets of the live exercises. */
  async function whole(who: Owner, from: string, to: string) {
    const { tables } = await exportAll(db, who, new Date());
    const live = (tables.entries as EntryRow[]).filter(
      (e) => !e.deletedAt && e.day >= from && e.day <= to,
    );
    const by = new Map(live.map((e) => [e.id, e]));
    const sets = (tables.training_sets as SetRow[]).flatMap((x) => {
      const e = by.get(x.entryId);
      const session = e && by.get(e.parentId!);
      return session ? [kept(x, e, session)] : [];
    });
    return { sets, sessions: live.filter((e) => e.kind === "session") };
  }

  it("a month's sets are those of the whole export, as many and with the same values", async () => {
    const t = await readKindTable(db, a, ask("2026-12-01", "2026-12-31"), ROME);
    const { sets } = await whole(a, "2026-12-01", "2026-12-31");
    expect(sets).toHaveLength(15 * 8);
    expect(t.rows).toHaveLength(sets.length);
    expect(sorted(records(t).map(said))).toEqual(sorted(sets));
  });

  it("one day: its sets in the order done, a pair sx and dx with one number", async () => {
    const t = await readKindTable(db, a, ask("2026-12-03", "2026-12-03"), ROME);
    expect(t.header).toEqual([
      ...["giorno", "inizio", "fine", "stato", "session"],
      ...SET_HEADER,
      "nota",
    ]);
    const at = ["session", "exercise", "set", "warmup", "side", "loadText"];
    expect(records(t).map((r) => at.map((c) => r[c]).join(","))).toEqual([
      "Pull,Rematore,1,sì,,",
      "Pull,Rematore,2,no,,",
      "Pull,Rematore,3,no,,",
      "Pull,Rematore,4,no,,",
      "Pull,Curl manubri,1,no,,2×14",
      "Pull,Curl manubri,2,no,left,",
      "Pull,Curl manubri,2,no,right,",
      "Pull,Curl manubri,3,no,,stack 7",
    ]);
    expect(records(t)[1]).toMatchObject({
      ...{ startedAt: "18:04:07", endedAt: "18:05:07", reps: "8", rir: "3", done: "sì" },
      ...{ loadKg: "60.5", loadEntry: "total" },
    });
  });

  it("a range with nothing in it is a header and no row", async () => {
    const t = await readKindTable(db, a, ask("2027-02-01", "2027-02-28"), ROME);
    expect(t.rows).toEqual([]);
    expect(t.header).toContain("exercise");
  });

  it("one exercise alone: its whole history; one scheda alone: its sessions whole", async () => {
    const curl = records(await readKindTable(db, a, ask(null, null, ids.curl), ROME));
    expect(curl).toHaveLength(15 * 4);
    expect(new Set(curl.map((r) => r["exercise"]))).toEqual(new Set(["Curl manubri"]));
    const push = await readKindTable(db, a, ask(null, null, ids.push), ROME);
    expect(push.thing).toBe("Push");
    expect(push.rows).toHaveLength(8 * 8);
    expect(new Set(records(push).map((r) => r["session"]))).toEqual(new Set(["Push"]));
  });

  it("another person's rows and things never appear, even asked by their id", async () => {
    const t = await readKindTable(db, b, ask(null, null), ROME);
    expect(t.rows).toHaveLength(15 * 8);
    expect(records(t).every((r) => r["exercise"]!.endsWith(" di b"))).toBe(true);
    for (const id of Object.values(ids)) {
      const none = await readKindTable(db, b, ask(null, null, id), ROME);
      expect([none.rows, none.thing]).toEqual([[], null]);
    }
    const things = await readKindThings(db, b, "session");
    expect(things.map((x) => x.name)).toEqual([
      ...["Curl manubri di b", "Panca di b", "Pull di b", "Push di b", "Rematore di b"],
    ]);
  });

  it("random sessions, some binned, with no exercise or no set: each live set once", async () => {
    const c = ownerFromVerifiedSession(
      await createTestUser(db as never, "c@example.test"),
    );
    const r = seeded(160);
    await seedTraining(db, c, r, 160);
    await seedWhole(db, c, r);
    const t = await readKindTable(db, c, ask("2026-11-05", "2026-11-25"), ROME);
    const { sets, sessions } = await whole(c, "2026-11-05", "2026-11-25");
    expect(sets.length).toBeGreaterThan(50);
    const rows = records(t);
    expect(sorted(rows.filter((x) => x["set"]).map(said))).toEqual(sorted(sets));
    // a session with no exercise is still there
    expect(new Set(rows.map((x) => x["giorno"]))).toEqual(
      new Set(sessions.map((e) => e.day)),
    );
  });
});
