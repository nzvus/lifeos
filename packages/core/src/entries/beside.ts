/**
 * core/entries/beside.ts — the user's hand on a row a device wrote (W-233).
 *
 * **A day it counted** (steps, BD-40): the row stays the device's and goes on through the day;
 * the correction is a reading of the user's own beside it, at the moment it is made (its minute),
 * or with no hour on another day (its last minute, where a typed reading holds as much). A day that has a typed count with no hour already: the
 * correction changes that count, theirs too. Said again for the same minute it replaces itself,
 * as any reading (ACT-19).
 *
 * **A night** (BD-44): the correction stays on the row, which is then the user's (`plan.ts`).
 * Beside it, one of under half an hour would lose to the band's own times (Q-657 (a)). A time
 * said again at its own minute is no correction: the sheet knows minutes, the band seconds.
 */
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { DEVICE } from "../band/said";
import { readClock } from "../day/read";
import { entries, entryValues } from "../db/schema";
import { totalByDay } from "../engines/signals";
import { instantAt, logicalDay, type IsoDate } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { kindRegistry } from "../kinds";
import type { Writer } from "../verbs/writer";

/** The field a device counts through the day on this row; undefined on any other row. */
export const deviceField = (row: { kind: string; source: string }): string | undefined =>
  row.source === DEVICE && kindRegistry().has(row.kind)
    ? kindRegistry()
        .get(row.kind)
        .fields.find((f) => f.running)?.key
    : undefined;

const minuteOf = (t: Date) => Math.floor(t.getTime() / 60_000);
/** The time said for one of a device's: its own, seconds and all, when the minute is the same. */
export const sameMinute = (said: Date | null, was: Date | null): Date | null =>
  said && was && minuteOf(said) === minuteOf(was) ? was : said;

/** The count typed beside a device's row; `id`: the id its new row is given (ADR-0070). */
export async function putBeside(
  w: Writer,
  row: { kind: string; day: string; field: string },
  num: number,
  now: Date,
  id: string | null,
): Promise<void> {
  const { clock } = await readClock(w.db, w.owner);
  const own = await w.db
    .select({ id: entries.id, startAt: entries.startAt, num: entryValues.num })
    .from(entries)
    .innerJoin(
      entryValues,
      and(
        eq(entryValues.entryId, entries.id),
        eq(entryValues.userId, entries.userId),
        eq(entryValues.field, row.field),
      ),
    )
    .where(
      and(
        ownedBy(entries, w.owner),
        eq(entries.kind, row.kind),
        eq(entries.day, row.day),
        eq(entries.status, "done"),
        ne(entries.source, DEVICE),
        isNull(entries.deletedAt),
      ),
    );
  const closing = own.filter((r) => r.startAt === null);
  // a reading typed at an hour speaks for the day while it holds as much: the correction then
  // needs an hour after it (on a day gone by, the day's last minute)
  const placed = own.flatMap((r) =>
    r.startAt ? [{ day: row.day, n: Number(r.num), at: r.startAt.getTime() }] : [],
  );
  const speaks = (totalByDay(placed)[0]?.n ?? -1) >= num;
  const startAt =
    row.day === logicalDay(now, clock)
      ? new Date(minuteOf(now) * 60_000)
      : speaks
        ? instantAt(row.day as IsoDate, clock.boundaryMin + 1439, clock)
        : null;
  const again = own.filter(
    (r) => r.startAt && r.startAt.getTime() === startAt?.getTime(),
  );
  // with a count of no hour there, it is the one changed
  const put = !closing.length || speaks;
  const changed = [...closing, ...(put ? again : [])].map((r) => r.id);
  if (changed.length)
    await w.change(
      entryValues,
      and(inArray(entryValues.entryId, changed), eq(entryValues.field, row.field))!,
      { num: String(num) },
    );
  if (!put || again.length) return;
  const [made] = await w.add(entries, [
    { ...(id ? { id } : {}), kind: row.kind, day: row.day, status: "done", startAt },
  ]);
  await w.add(entryValues, [{ entryId: made!.id, field: row.field, num: String(num) }]);
}
