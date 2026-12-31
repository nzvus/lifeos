// VIS-60, FD-10: an hour typed on the rail is the hour the rail shows — a night's waking, any other
// span's start — and a pasto's ruolo taken from its time follows it. Made-up rows.
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bandFacts } from "../band";
import { night, none, ROME } from "../band/test-band";
import { putBandVerb } from "../band/write";
import { loadDay } from "../day";
import type { Db } from "../db/db";
import {
  catalogItems,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
  settings,
} from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { call, type Verb } from "../verbs/door";
import { seeded, undoLoop, type Seeded } from "../verbs/property";
import { setEntryStatus, swapPlannedStart } from "./status";
import { moveEntry, setEntryEnd, setEntryTime, setEntryTimeVerb } from "./times";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
const open = async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
};
beforeAll(open);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(entries);
  await db.delete(settings);
});

const DAY = "2026-06-11";
const NOW = new Date("2026-06-11T20:00Z");
const m = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
type Row = Partial<typeof entries.$inferInsert>;
const add = async (
  kind: string,
  start: string | null,
  end: string | null,
  more: Row = {},
) => {
  const [r] = await db
    .insert(entries)
    .values({
      userId: a.id,
      kind,
      day: DAY,
      status: "done",
      startAt: start ? new Date(start) : null,
      endAt: end ? new Date(end) : null,
      ...more,
    })
    .returning({ id: entries.id });
  return r!.id;
};
const span = async (id: string) => {
  const [r] = await db.select().from(entries).where(eq(entries.id, id));
  return [r!.startAt?.toISOString() ?? null, r!.endAt?.toISOString() ?? null, r!.day];
};
/** The clock minute the day's rail shows for it. */
const shown = async (id: string) => {
  const at = (await loadDay(db, a, DAY)).timed.find((i) => i.id === id)?.minute;
  return at === undefined || at === null ? null : (at + 1440) % 1440;
};
const type = (id: string, hm: string | null) =>
  setEntryTime(db, a, id, hm === null ? null : m(hm), ROME, NOW);

describe("the hour typed on the rail is the one it shows (VIS-60)", () => {
  // 23:30 to 07:00 in Rome, and 00:30 to 07:00: the bed on either side of midnight
  it.each(["2026-06-10T21:30:00.000Z", "2026-06-10T22:30:00.000Z"])(
    "a night's is its waking; its bed stays: %s",
    async (bed) => {
      const id = await add("sleep", bed, "2026-06-11T05:00:00.000Z");
      expect(await shown(id)).toBe(m("07:00"));
      expect(await type(id, "07:10")).toBe(m("07:00"));
      expect(await span(id)).toEqual([bed, "2026-06-11T05:10:00.000Z", DAY]);
      expect(await shown(id)).toBe(m("07:10"));
      expect(await type(id, "06:20")).toBe(m("07:10"));
      expect(await span(id)).toEqual([bed, "2026-06-11T04:20:00.000Z", DAY]);
    },
  );

  it("every span: the hour typed is the hour shown after, a start takes its end with it", async () => {
    const spans = kindRegistry().all.filter((k) => k.shape === "interval" && !k.child);
    expect(spans.map((k) => k.key).sort()).toEqual([
      "activity",
      "nap",
      "reading",
      "session",
      "sleep",
      "trip",
    ]);
    for (const { key, anchor } of spans) {
      const [start, end] = ["2026-06-11T12:30:00.000Z", "2026-06-11T13:15:00.000Z"];
      const id = await add(key, start, end);
      const was = anchor === "end" ? "15:15" : "14:30";
      expect([key, await shown(id)]).toEqual([key, m(was)]);
      expect([key, await type(id, "16:00")]).toEqual([key, m(was)]);
      expect([key, await shown(id)]).toEqual([key, m("16:00")]);
      expect([key, ...(await span(id))]).toEqual(
        anchor === "end"
          ? [key, start, "2026-06-11T14:00:00.000Z", DAY]
          : [key, "2026-06-11T14:00:00.000Z", "2026-06-11T14:45:00.000Z", DAY],
      );
    }
  });

  it("a night with a bed alone shows the bed, and takes it", async () => {
    const id = await add("sleep", "2026-06-10T21:30Z", null);
    expect(await type(id, "23:00")).toBe(m("23:30"));
    expect(await shown(id)).toBe(m("23:00"));
    expect((await span(id))[1]).toBeNull();
  });

  it("a night with no hour any more answers the waking it had", async () => {
    const id = await add("sleep", "2026-06-10T21:30Z", "2026-06-11T05:00Z");
    expect(await type(id, null)).toBe(m("07:00"));
    expect(await span(id)).toEqual([null, null, DAY]);
  });

  it("a waking moved leaves a night's state: it began when it began (MOD-15)", async () => {
    const id = await add("sleep", "2026-06-11T21:30Z", "2026-06-12T05:00Z", {
      status: "planned",
      day: "2026-06-12",
    });
    await type(id, "07:10");
    const [r] = await db.select().from(entries);
    expect([r!.status, r!.startAt, r!.endAt]).toEqual([
      "planned",
      new Date("2026-06-11T21:30Z"),
      new Date("2026-06-12T05:10Z"),
    ]);
  });

  it("a night typed waking first, then bed, is the night before (time-2)", async () => {
    const id = await add("sleep", "2026-06-11T02:00Z", "2026-06-11T09:00Z"); // 04:00–11:00
    await type(id, "03:30");
    // the waking typed is this morning's, with the length it had till the bed is typed
    expect(await span(id)).toEqual([
      "2026-06-10T18:30:00.000Z",
      "2026-06-11T01:30:00.000Z",
      DAY,
    ]);
    await setEntryEnd(db, a, id, "start", m("23:00"), ROME);
    expect(await span(id)).toEqual([
      "2026-06-10T21:00:00.000Z",
      "2026-06-11T01:30:00.000Z",
      DAY,
    ]);
    // the bed typed after the waking: the same, the other way
    const nap = await add("nap", "2026-06-11T12:00Z", "2026-06-11T12:40Z"); // 14:00–14:40
    await setEntryEnd(db, a, nap, "start", m("15:00"), ROME);
    expect((await span(nap)).slice(0, 2)).toEqual([
      "2026-06-11T13:00:00.000Z",
      "2026-06-11T13:40:00.000Z",
    ]);
  });

  it("filed under another start of the day, it moves by minutes, not a day (time-3)", async () => {
    // 02:00 of the 12th, filed on the 11th while the day began at 04:00
    const id = await add("water", "2026-06-12T00:00Z", null);
    const midnight = { ...ROME, boundaryMin: 0 };
    await setEntryTime(db, a, id, m("02:10"), midnight, new Date("2026-06-12T10:00Z"));
    expect(await span(id)).toEqual(["2026-06-12T00:10:00.000Z", null, DAY]);
  });

  it("back to «previsto» is the planned hour, whatever was swapped or moved (undo-1)", async () => {
    const plan = "2026-06-11T18:00:00.000Z"; // 20:00
    const tick = new Date("2026-06-11T18:40Z");
    const on = (id: string, at = tick) =>
      setEntryStatus(db, a, id, "done", { at, today: DAY });
    const off = (id: string) => setEntryStatus(db, a, id, "planned");
    const start = async (id: string) => (await span(id))[0];
    const id = await add("water", plan, null, { status: "planned" });
    for (const swaps of [0, 1, 2, 3]) {
      await on(id);
      for (let i = 0; i < swaps; i++) await swapPlannedStart(db, a, id);
      expect([swaps, await start(id)]).toEqual([
        swaps,
        swaps % 2 ? plan : tick.toISOString(),
      ]);
      await off(id);
      expect([swaps, await start(id)]).toEqual([swaps, plan]);
    }
    // ticked, moved to 21:00 (planned again), ticked again: «tieni le 21:00» is 21:00
    await on(id);
    await setEntryTime(db, a, id, m("21:00"), ROME, new Date("2026-06-11T18:35Z"));
    await on(id, new Date("2026-06-11T19:05Z"));
    expect(await swapPlannedStart(db, a, id)).toBe("2026-06-11T19:00:00.000Z");
  });

  it("the band's night: its waking corrected wins, its bed keeps the band's seconds (BD-44)", async () => {
    const put = (wake: string) =>
      call(db, a, putBandVerb, {
        facts: bandFacts(
          { ...none, nights: [night("2026-06-10T21:30:41Z", wake, { ended: 1 })] },
          { owner: a.id, clock: ROME },
        ),
        now: new Date("2026-06-11T12:00Z"),
      });
    await put("2026-06-11T05:00:17Z");
    const [row] = await db.select().from(entries);
    // said again at its own minute: no correction, still the band's
    expect(await type(row!.id, "07:00")).toBe(m("07:00"));
    expect((await db.select().from(entries))[0]).toEqual(row);
    await type(row!.id, "07:10");
    const corrected = ["2026-06-10T21:30:41.000Z", "2026-06-11T05:10:00.000Z", DAY];
    expect(await span(row!.id)).toEqual(corrected);
    expect(await put("2026-06-11T05:00:17Z")).toMatchObject({ changed: 0, left: 1 });
    expect(await span(row!.id)).toEqual(corrected);
  });
});

describe("an hour moved never says a thing was done (MOD-15)", () => {
  const now = new Date("2026-06-11T18:00:30Z"); // 20:00:30
  const move = async (hm: string, status: "planned" | "done") => {
    const id = await add("water", "2026-06-11T19:30:00.000Z", null, { status });
    await setEntryTime(db, a, id, m(hm), ROME, now);
    const [r] = await db.select().from(entries).where(eq(entries.id, id));
    return r!.status;
  };

  it("a planned one moved to now, or up to 20 minutes ahead, is still planned", async () => {
    for (const hm of ["20:00", "20:01", "20:20", "20:21", "22:00"])
      expect([hm, await move(hm, "planned")]).toEqual([hm, "planned"]);
  });

  it("nor one moved to an hour gone by: planned till its tick (the user's 27 Dec)", async () => {
    for (const hm of ["19:59", "19:00", "08:00"])
      expect([hm, await move(hm, "planned")]).toEqual([hm, "planned"]);
  });

  it("one done stays done moved back or within the slack, and is planned after it", async () => {
    expect(await move("19:00", "done")).toBe("done");
    expect(await move("20:20", "done")).toBe("done");
    expect(await move("20:30", "done")).toBe("planned");
  });
});

describe("a pasto's ruolo follows its hour when the hour gave it (FD-10)", () => {
  const meal = async (role: string | null, source: string | null) => {
    const id = await add("meal", "2026-06-11T11:00Z", null); // 13:00
    for (const [field, text] of [
      ["role", role],
      ["roleSource", source],
    ] as const)
      if (text)
        await db.insert(entryValues).values({ userId: a.id, entryId: id, field, text });
    return id;
  };
  const ruolo = async (id: string) => {
    const d = await loadDay(db, a, DAY);
    const i = [...d.timed, ...d.untimed].find((x) => x.id === id)!;
    return [i.subcategory, i.values["roleSource"] ?? null];
  };

  it("one taken from the time takes the new time's", async () => {
    const id = await meal("lunch", "auto");
    for (const [hm, role] of [
      ["20:30", "dinner"],
      ["16:00", "snack"],
      ["08:10", "breakfast"],
      ["01:30", "snack"],
      ["13:00", "lunch"],
    ] as const) {
      await type(id, hm);
      expect([hm, ...(await ruolo(id))]).toEqual([hm, role, "auto"]);
    }
  });

  it("one the user chose stays, and so does one whose source is not said", async () => {
    const chosen = await meal("lunch", "manual");
    const unsaid = await meal("lunch", null);
    await type(chosen, "20:30");
    await type(unsaid, "20:30");
    expect(await ruolo(chosen)).toEqual(["lunch", "manual"]);
    expect(await ruolo(unsaid)).toEqual(["lunch", null]);
  });

  it("the user's own bounds decide", async () => {
    await db.insert(settings).values({ userId: a.id, prefs: { dinnerFrom: m("21:00") } });
    const id = await meal("lunch", "auto");
    await type(id, "20:30");
    expect(await ruolo(id)).toEqual(["snack", "auto"]);
  });

  it("with no hour it keeps its ruolo, and follows the next hour", async () => {
    const id = await meal("lunch", "auto");
    await type(id, null);
    expect(await ruolo(id)).toEqual(["lunch", "auto"]);
    await type(id, "20:30");
    expect(await ruolo(id)).toEqual(["dinner", "auto"]);
  });

  it("«Sposta» on a planned one too", async () => {
    const id = await meal("lunch", "auto");
    await db.update(entries).set({ status: "planned" });
    await moveEntry(db, a, id, new Date("2026-06-11T18:30Z"), null);
    expect(await ruolo(id)).toEqual(["dinner", "auto"]);
  });
});

it("«Annulla» after it gives every row back equal (PAT-21)", async () => {
  // a database of its own: each read checks again every answer its database gave before
  // (`db/conditional.ts`, `sweep`), so this loop paid for all the tests above
  await close();
  await open();
  const id = await add("sleep", "2026-06-10T21:30Z", "2026-06-11T05:00Z");
  const meal = await add("meal", "2026-06-11T11:00Z", null);
  await db.insert(entryValues).values([
    { userId: a.id, entryId: meal, field: "role", text: "lunch" },
    { userId: a.id, entryId: meal, field: "roleSource", text: "auto" },
  ]);
  // eaten of a food changed since: moved ahead of now it lets go of what it kept (W-286)
  const [food] = await db
    .insert(catalogItems)
    .values({ userId: a.id, catalog: "food", name: "Kiwi" })
    .returning({ id: catalogItems.id });
  const [line] = await db
    .insert(entryLines)
    .values({
      ...{ userId: a.id, entryId: meal, position: 0, itemId: food!.id },
      ...{ name: "Kiwi", quantity: "100", unit: "g" },
    })
    .returning({ id: entryLines.id });
  await db
    .insert(entryLineValues)
    .values({ userId: a.id, lineId: line!.id, field: "est.vitC", num: "4" });
  // planned for a part of the day: given an hour it stays planned, its part kept (PL-44)
  const part = await add("meal", null, null, { status: "planned" });
  await db
    .insert(entryValues)
    .values({ userId: a.id, entryId: part, field: "dayPart", text: "evening" });
  const input = (r: Seeded) => ({
    id: r.pick([id, meal, part]),
    minute: r.pick([null, r.int(0, 1439)]),
    clock: ROME,
    now: NOW,
  });
  const r = seeded(24);
  await undoLoop(
    { db, a, b },
    [],
    setEntryTimeVerb as unknown as Verb<unknown, unknown>,
    r,
    () => input(r),
    {
      keep: async () => undefined,
    },
  );
});

it("an hour moved across midnight and the day's start keeps its day (MOD-15)", async () => {
  const rome = { ...ROME, boundaryMin: 240 };
  const at = (minute: number) => instantAt(DAY, minute, rome);
  const move = async (now: number, to: number) => {
    const more = { status: "planned", startAt: at(1435) } as const;
    const id = await add("meal", null, null, more);
    await setEntryTime(db, a, id, to, rome, at(now));
    const [r] = await db.select().from(entries).where(eq(entries.id, id));
    return [r!.day, (r!.startAt!.getTime() - at(0).getTime()) / 60_000, r!.status];
  };
  // 23:50 now, moved to 00:05: tonight, planned; 00:30 now: to 00:30, 00:40, 00:20, 04:00
  // (the last two gone by): planned
  expect(await move(1430, 5)).toEqual([DAY, 1445, "planned"]);
  expect(await move(1470, 30)).toEqual([DAY, 1470, "planned"]);
  expect(await move(1470, 40)).toEqual([DAY, 1480, "planned"]);
  expect(await move(1470, 20)).toEqual([DAY, 1460, "planned"]);
  expect(await move(1470, 240)).toEqual([DAY, 240, "planned"]);
});
