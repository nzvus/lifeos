/**
 * core/food/portion-read.ts — the kcal he ate by day and ruolo, for his usual share (FD-55,
 * MOD-51): one grouped query, a row per meal (Neon bills the bytes). Done meals only; a meal
 * saved without its ruolo takes it from its time (FD-10), as the day does.
 */
import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { entries, entryLines, entryLineValues, entryValues } from "../db/schema";
import { clockMin } from "../engines/planning";
import { addDays, type DayClock, type IsoDate } from "../engines/time";
import { dayMinute } from "../day/timeline";
import { mealRoleAt } from "../kinds";
import { ownedBy, type Owner } from "../identity/owner";
import { daysByWeek } from "../read/weeks";
import { usualShares, type RoleDay } from "./portion";

/** The days read before a day: enough for 8 days of a ruolo eaten most days. */
export const SHARE_DAYS = 35;

export async function readRoleKcal(
  db: Db,
  owner: Owner,
  before: IsoDate,
  clock: DayClock,
): Promise<RoleDay[]> {
  const role = alias(entryValues, "role_v");
  const servings = alias(entryValues, "servings_v");
  const asked = { from: addDays(before, -SHARE_DAYS), to: addDays(before, -1) };
  const rows = await daysByWeek(db, owner, "roleKcal", asked, (days) =>
    db
      .select({
        day: entries.day,
        startAt: entries.startAt,
        role: role.text,
        kcal: sql<string>`sum(${entryLineValues.num} * ${entryLines.quantity} / 100 * coalesce(${servings.num}, 1))`,
      })
      .from(entries)
      .innerJoin(
        entryLines,
        and(eq(entryLines.entryId, entries.id), eq(entryLines.userId, entries.userId)),
      )
      .innerJoin(
        entryLineValues,
        and(
          eq(entryLineValues.lineId, entryLines.id),
          eq(entryLineValues.userId, entries.userId),
          eq(entryLineValues.field, "kcal"),
        ),
      )
      .leftJoin(
        role,
        and(
          eq(role.entryId, entries.id),
          eq(role.userId, entries.userId),
          eq(role.field, "role"),
        ),
      )
      .leftJoin(
        servings,
        and(
          eq(servings.entryId, entries.id),
          eq(servings.userId, entries.userId),
          eq(servings.field, "servings"),
        ),
      )
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.kind, "meal"),
          eq(entries.status, "done"),
          isNull(entries.deletedAt),
          gte(entries.day, days.from),
          lt(entries.day, addDays(days.to, 1)),
        ),
      )
      .groupBy(entries.id, entries.day, entries.startAt, role.text),
  );
  return rows.map((r) => ({
    day: r.day,
    role:
      r.role ??
      (r.startAt ? mealRoleAt(clockMin(dayMinute(r.startAt, r.day, clock))) : null),
    kcal: Number(r.kcal),
  }));
}

/** His usual share of the day's kcal by ruolo, from the days before `day` (FD-55). */
export const readUsualShares = async (
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
) => usualShares(await readRoleKcal(db, owner, day, clock), day);
