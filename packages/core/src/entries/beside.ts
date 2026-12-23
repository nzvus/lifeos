/**
 * core/entries/beside.ts — the user corrects a day a device counted (BD-40, W-233): the device's
 * row stays the device's and goes on through the day; the correction is a reading of the user's
 * own beside it, at the moment it is made (its minute), or with no hour on another day, where it
 * is the day's total (`band/which.ts`). Said again for the same minute, it replaces itself, as
 * any reading (ACT-19).
 */
import { and, eq, isNull, ne } from "drizzle-orm";
import { DEVICE } from "../band/said";
import { readClock } from "../day/read";
import { entries, entryValues } from "../db/schema";
import { logicalDay } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { kindRegistry } from "../kinds";
import type { Writer } from "../verbs/writer";

/**
 * The live row, when a device wrote it and `field` is the count it keeps through the day, with
 * the count it has now (`num`).
 */
export async function deviceCount(w: Writer, id: string, field?: string) {
  const [row] = await w.db
    .select({ kind: entries.kind, day: entries.day, source: entries.source })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id), isNull(entries.deletedAt)));
  if (!row || row.source !== DEVICE || !kindRegistry().has(row.kind)) return null;
  const f = kindRegistry()
    .get(row.kind)
    .fields.find((x) => x.running && (field === undefined || x.key === field));
  if (!f) return null;
  const [had] = await w.db
    .select({ num: entryValues.num })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, w.owner),
        eq(entryValues.entryId, id),
        eq(entryValues.field, f.key),
      ),
    );
  const num = had?.num == null ? null : Number(had.num);
  return { kind: row.kind, day: row.day, field: f.key, num };
}

/** The count typed beside a device's row; `id`: the id its new row is given (ADR-0070). */
export async function putBeside(
  w: Writer,
  row: { kind: string; day: string; field: string },
  num: number,
  now: Date,
  id: string | null,
): Promise<void> {
  const { clock } = await readClock(w.db, w.owner);
  const today = logicalDay(now, clock);
  const startAt =
    row.day === today ? new Date(Math.floor(now.getTime() / 60_000) * 60_000) : null;
  const [own] = await w.db
    .select({ id: entries.id })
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
        startAt ? eq(entries.startAt, startAt) : isNull(entries.startAt),
        isNull(entries.deletedAt),
      ),
    )
    .limit(1);
  if (own) {
    await w.change(
      entryValues,
      and(eq(entryValues.entryId, own.id), eq(entryValues.field, row.field))!,
      { num: String(num) },
    );
    return;
  }
  const [made] = await w.add(entries, [
    { ...(id ? { id } : {}), kind: row.kind, day: row.day, status: "done", startAt },
  ]);
  await w.add(entryValues, [{ entryId: made!.id, field: row.field, num: String(num) }]);
}
