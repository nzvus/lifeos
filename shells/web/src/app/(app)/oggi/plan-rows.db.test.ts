// A thing planned by hand over a repeat stands for it on a day to come as on today; taken out,
// both are gone from that day (PL-40, PL-44).
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { loadDay } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { addDays, instantAt, type IsoDate } from "@lifeos/core/engines/time";
import { createEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { repeatEntry } from "@lifeos/core/plans/repeat";
import { undo } from "@lifeos/core/verbs";
import { recorded } from "@lifeos/core/verbs/undo";
import type { Change } from "@lifeos/core/verbs/writer";
import { removeEntry, type Place } from "./day-acts";
import { planRows } from "./plan-rows";

vi.mock("server-only", () => ({}));

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate;
const LATER = addDays(TODAY, 3);

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());

it("the repeat's row gives way to the one planned by hand, and does not come back after it", async () => {
  const [food] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "food", name: "Avena" })
    .returning({ id: s.catalogItems.id });
  const oats = (day: IsoDate, minute: number, status: "done" | "planned") =>
    createEntry(
      db,
      a,
      {
        kind: "meal",
        day,
        status,
        startAt: instantAt(day, minute, clock),
        endAt: null,
        note: "",
        values: [],
        lines: [
          {
            itemId: food!.id,
            productId: null,
            name: "Avena",
            quantity: "60",
            unit: "g",
            per100: { kcal: "370" },
          },
        ],
      },
      instantAt(TODAY, 600, clock),
    );
  const rows = async () => {
    const { timed, untimed } = await loadDay(db, a, LATER);
    const entries = [...timed, ...untimed];
    const p = { day: LATER, clock, entries, cycles: [], nowMinute: null };
    return (await planRows(db, a, p)).length;
  };
  const made = await repeatEntry(db, a, {
    id: await oats(TODAY, 480, "done"),
    when: { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 480 } },
    amounts: false,
    today: TODAY,
    clock,
    at: instantAt(TODAY, 600, clock),
  });
  expect(made.ok).toBe(true);
  expect(await rows()).toBe(1);
  const own = await oats(LATER, 540, "planned");
  expect(await rows()).toBe(0);
  // the timeline's own «Elimina», and its «Annulla»
  let wrote: Change[] = [];
  const place: Place = {
    ...{ db, owner: a, now: instantAt(TODAY, 700, clock), clock: async () => clock },
    keep: async (write) => {
      const { value, changes } = await recorded(write);
      wrote = changes;
      return { value, undo: "kept" };
    },
    landed: () => {},
  };
  expect(await removeEntry(place, own)).toMatchObject({ undo: "kept" });
  expect(await rows()).toBe(0);
  expect((await loadDay(db, a, LATER)).timed).toEqual([]);
  expect((await undo(db, a, wrote)).ok).toBe(true);
  expect((await loadDay(db, a, LATER)).timed).toMatchObject([{ id: own, blockId: null }]);
  expect(await rows()).toBe(0);
});
