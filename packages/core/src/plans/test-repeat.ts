/**
 * core/plans/test-repeat.ts — what the tests of a repeat acted on from a day share: oats put on a
 * day by hand, eaten and repeated, and a scheda. `at` answers the database, the user and their
 * food as they are when asked: a test may take another.
 */
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry } from "../entries";
import type { Owner } from "../identity/owner";
import { repeatEntry, type RepeatWhen } from "./repeat";

export const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
export const TODAY = "2026-11-11" as IsoDate; // a Wednesday
export const on = (n: number) => addDays(TODAY, n);
export const NOW = instantAt(TODAY, 1200, clock); // 20:00
export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
export const at8: RepeatWhen = { days: EVERY_DAY, at: { minute: 480 } };
export const p = { today: TODAY, clock, at: NOW };

export function repeatBed(at: () => { db: Db; a: Owner; food: string }) {
  const item = async (catalog: string, name: string) => {
    const [r] = await at()
      .db.insert(s.catalogItems)
      .values({ userId: at().a.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    return r!.id;
  };
  /** These oats put by hand on a day; planned today, they are at 22:00, still to come. */
  const put = (
    day: IsoDate,
    status: "done" | "planned" = "planned",
    itemId = at().food,
    minute = day === TODAY && status === "planned" ? 1320 : 480,
  ) =>
    createEntry(
      at().db,
      at().a,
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
            itemId,
            productId: null,
            name: "Avena",
            quantity: "60",
            unit: "g",
            per100: { kcal: "370" },
          },
        ],
      },
      NOW,
    );
  /** Eaten on `day` and repeated from the day after it; the blocco. */
  const repeated = async (day = TODAY, when = at8) => {
    const minute = "minute" in when.at ? when.at.minute : 480;
    const id = await put(day, day > TODAY ? "planned" : "done", at().food, minute);
    const r = await repeatEntry(at().db, at().a, {
      id,
      when,
      amounts: false,
      ...p,
      today: day,
    });
    return r.ok ? r.blockId : "";
  };
  const routine = async () => {
    const push = await item("routine", "Push");
    const lift = await item("exercise", "Panca");
    await at()
      .db.insert(s.catalogParts)
      .values({ userId: at().a.id, itemId: push, partItemId: lift, position: 0 });
    return push;
  };
  const rows = (day: IsoDate, owner = at().a) =>
    at()
      .db.select()
      .from(s.entries)
      .where(
        and(
          eq(s.entries.userId, owner.id),
          eq(s.entries.day, day),
          isNull(s.entries.parentId),
          isNull(s.entries.deletedAt),
        ),
      );
  return { item, put, repeated, routine, rows };
}
