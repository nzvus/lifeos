// A thing planned by hand over a repeat stands for it on a day to come as on today; taken out,
// both are gone from that day (PL-40, PL-44).
import { afterAll, beforeAll, expect, it } from "vitest";
import { loadDay } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { addDays, instantAt, type IsoDate } from "@lifeos/core/engines/time";
import { createEntry, trashEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { repeatEntry } from "@lifeos/core/plans/repeat";
import { planRows } from "./plan-rows";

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
  await trashEntry(db, a, own);
  expect(await rows()).toBe(0);
});
