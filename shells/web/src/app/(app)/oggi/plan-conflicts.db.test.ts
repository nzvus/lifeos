// Two things that meet on Oggi, each with its answer (the change 2026-12-26-front-map,
// `calendar.md`, «The conflicts»; PL-44, PL-40, MOD-15): planned by hand and repeated, put twice,
// changed, stopped, taken out. The two places say the same after each (`stands`).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { restoreEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { EVERY_DAY, on, TODAY } from "@lifeos/core/plans/test-repeat";
import { undo } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { logPick, removeEntry, removePlanned, setTime } from "./day-acts";
import { loadDay as openDay } from "./day-load";
import { saveEntryRepeat, skipRepeat, stopEntryRepeat } from "./repeat-acts";
import {
  asks,
  BY_HAND,
  EVENING,
  NIGHT,
  NOW,
  planBed,
  stands,
  THINGS,
} from "./test-planned";

vi.mock("server-only", () => ({}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
const bed = planBed(() => ({ db, a }));
const { thing, repeat, both, inDays, place, kept, written, entriesOn } = bed;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  const user = await createTestUser(db as never, `meet${(n += 1)}@example.test`);
  a = ownerFromVerifiedSession(user);
});

const D = on(3);
const NEXT = on(4);
const by = asks;
const every = (minute: number, days = EVERY_DAY) => ({ days, at: { minute } });

describe.each(THINGS)("a %s", (kind) => {
  const pick = async (id: string, minute: number, tap?: string) =>
    logPick(place(), "item:" + id, D, minute, undefined, tap ? { id: tap } : undefined);

  it("put where it stands already: a second one; the same tap asked again: none", async () => {
    const t = await thing(kind);
    await pick(t.id, BY_HAND);
    const tap = crypto.randomUUID();
    await pick(t.id, EVENING, tap);
    await pick(t.id, EVENING, tap);
    expect(await both(t, D)).toEqual(stands(BY_HAND, EVENING));
  });

  it("put where a repeat fills the day: it stands for it, one and not two; again, a second", async () => {
    const t = await thing(kind);
    await repeat(t, EVENING);
    await pick(t.id, BY_HAND);
    expect(await both(t, D)).toEqual(stands(BY_HAND));
    expect(await both(t, NEXT)).toEqual(stands(EVENING));
    await pick(t.id, NIGHT);
    expect(await both(t, D)).toEqual(stands(BY_HAND, NIGHT));
  });

  it("the repeat's days or hour changed: the one put by hand stays where it is", async () => {
    const t = await thing(kind);
    const [first] = [await written(await repeat(t, EVENING), TODAY, EVENING)];
    await t.put(D, BY_HAND);
    expect(await saveEntryRepeat(place(), first, every(NIGHT), false, by())).toBeTruthy();
    expect(await both(t, D)).toEqual(stands(BY_HAND));
    expect(await both(t, NEXT)).toEqual(stands(NIGHT));
    // D is a Saturday: taken off its days
    const but = every(NIGHT, [1, 2, 3, 4, 5, 7]);
    expect(await saveEntryRepeat(place(), first, but, false, by())).toBeTruthy();
    expect(await both(t, D)).toEqual(stands(BY_HAND));
  });

  it("the hour moved on one day stays, whatever the repeat becomes", async () => {
    const t = await thing(kind);
    const blockId = await repeat(t, EVENING);
    const first = await written(blockId, TODAY, EVENING);
    const id = await written(blockId, D, EVENING);
    expect(await setTime(place(), id, BY_HAND)).toBeTruthy();
    await saveEntryRepeat(place(), first, every(NIGHT), false, by());
    expect(await both(t, D)).toEqual(stands(BY_HAND));
    expect(await both(t, NEXT)).toEqual(stands(NIGHT));
  });

  it("moved to this minute it is still planned: only its tick says done", async () => {
    const t = await thing(kind);
    const id = await t.put(TODAY, EVENING);
    await setTime(place(), id, 540);
    const row = await db.query.entries.findFirst({ where: (e, { eq }) => eq(e.id, id) });
    expect([row!.status, row!.startAt]).toEqual(["planned", NOW]);
  });

  it("one day taken out, the repeat stopped: two acts, that day alone and every day to come", async () => {
    const t = await thing(kind);
    const blockId = await repeat(t, EVENING);
    await removeEntry(place(), await written(blockId, D, EVENING));
    expect(await both(t, D)).toEqual(stands());
    expect(await both(t, NEXT)).toEqual(stands(EVENING));
    const row = await written(blockId, TODAY, EVENING);
    const before = await ownerTables(db, a);
    const stopped = await stopEntryRepeat(place(), row, by());
    for (const day of [TODAY, D, NEXT]) expect(await both(t, day)).toEqual(stands());
    // its row and the repeat, one «Annulla»
    expect(await undo(db, a, kept(stopped))).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("a day only the repeat fills, taken out twice, asked again, gone by or not its own", async () => {
    const t = await thing(kind);
    const blockId = await repeat(t, EVENING);
    const ask = by();
    const out = await skipRepeat(place(), blockId, D, ask);
    const again = await skipRepeat(place(), blockId, D, ask);
    expect(await both(t, D)).toEqual(stands());
    expect(await both(t, NEXT)).toEqual(stands(EVENING));
    // its answer lost, the «Annulla» of the second is the first's
    expect(kept(again)).toHaveLength(kept(out).length);
    expect(await undo(db, a, kept(out))).toMatchObject({ ok: true });
    expect(await both(t, D)).toEqual(stands(EVENING));
    const before = await ownerTables(db, a);
    for (const [block, day] of [
      [blockId, on(-1)],
      [t.id, D],
      ["x", D],
      [blockId, "x"],
    ] as const)
      expect(await skipRepeat(place(), block, day, by())).toBeNull();
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("a day taken out, then the repeat joined to another: that day stays without the first", async () => {
    const t = await thing(kind);
    const first = await repeat(t, EVENING);
    const second = await repeat(t, NIGHT);
    await removeEntry(place(), await written(first, D, EVENING));
    await removeEntry(place(), await written(second, D, NIGHT));
    const row = await written(first, TODAY, EVENING);
    expect(await saveEntryRepeat(place(), row, every(NIGHT), false, by())).toBeTruthy();
    expect(await both(t, D)).toEqual(stands());
    expect(await both(t, NEXT)).toEqual(stands(NIGHT));
  });

  it("planned and repeated from it, then stopped: the days after go, the one by hand stays", async () => {
    const t = await thing(kind);
    const id = await t.put(D, BY_HAND);
    await saveEntryRepeat(place(), id, every(BY_HAND), false, by());
    expect(await both(t, on(2))).toEqual(stands());
    expect(await both(t, NEXT)).toEqual(stands(BY_HAND));
    await stopEntryRepeat(place(), id, by());
    expect(await both(t, D)).toEqual(stands(BY_HAND));
    expect(await both(t, NEXT)).toEqual(stands());
  });

  it("planned and repeated from it, then taken out: the repeat stays, from the next of its days", async () => {
    const t = await thing(kind);
    const id = await t.put(D, BY_HAND);
    await saveEntryRepeat(place(), id, every(BY_HAND), false, by());
    await removeEntry(place(), id);
    expect(await both(t, D)).toEqual(stands());
    expect(await both(t, NEXT)).toEqual(stands(BY_HAND));
  });

  it("«Annulla» after one of its rows changed elsewhere: refused, nothing half undone", async () => {
    const t = await thing(kind);
    const ids = [await t.put(D, BY_HAND), await t.put(D, EVENING)];
    const out = await removePlanned(place(), ids);
    await restoreEntry(db, a, ids[0]!);
    const before = await ownerTables(db, a);
    expect(await undo(db, a, kept(out))).toMatchObject({ ok: false });
    expect(await ownerTables(db, a)).toEqual(before);
    expect(await both(t, D)).toEqual(stands(BY_HAND));
  });

  it("taken out by two fast taps: the second writes nothing, the first's «Annulla» still works", async () => {
    const t = await thing(kind);
    const id = await t.put(D, BY_HAND);
    const out = await removeEntry(place(), id);
    expect(await removeEntry(place(), id)).toBeNull();
    expect(await undo(db, a, kept(out))).toMatchObject({ ok: true });
    expect(await both(t, D)).toEqual(stands(BY_HAND));
  });

  it("today not opened yet: what repeats is worked out; a day gone never opened is empty", async () => {
    const t = await thing(kind);
    await repeat(t, EVENING);
    expect(await entriesOn(TODAY)).toEqual([]);
    expect(await both(t, TODAY)).toEqual(stands(EVENING));
    // Oggi's own page, opened on yesterday two days later: nothing written, nothing said missed
    const [known, now] = [await readClock(db, a), new Date(+NOW + 2 * 86_400_000)];
    const gone = { date: on(1), now, area: "oggi", known, write: true } as const;
    const { planned, rows, untimed } = await openDay(db, a, gone);
    expect([planned, rows, untimed]).toEqual([[], [], []]);
    expect(await entriesOn(on(1))).toEqual([]);
  });
});

// the days of the Elenco read an entry's own item alone (`thing-days.ts`): turned green, the mark
// `behind` goes (`test-planned.ts`), and every case above asks both places
it.fails.each(["exercise", "run"] as const)(
  "a %s by hand over its repeat, in the Elenco: one, not two (W-283)",
  async (kind) => {
    const t = await thing(kind);
    await repeat(t, EVENING);
    await t.put(D, BY_HAND);
    expect(await inDays(t, D)).toEqual([BY_HAND]);
  },
);
