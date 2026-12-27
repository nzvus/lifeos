/**
 * core/entries/said.ts — a number, a choice or a note typed on a reminder with nothing said yet
 * (W-283, MOD-12): what only the user can measure or say is measured by typing it, so the entry is
 * done at that moment, as by its tick (`setEntryStatusVerb`), in the command that writes the value.
 * On a day to come nothing has happened yet, and a note may be written before its hour: planned
 * till then (MOD-15).
 */
import { and, eq, isNull } from "drizzle-orm";
import { readClock } from "../day/read";
import { dayMinute } from "../day/timeline";
import { entries, entryValues } from "../db/schema";
import { logicalDay, type DayClock, type IsoDate } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { kindRegistry, type RoleBounds } from "../kinds";
import { classOf } from "../kinds/kind";
import { asksFor } from "../plans/repeat-kind";
import { within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { DAY_PART, dayPartOf, partBounds } from "./day-part";
import { setEntryStatusVerb } from "./status";
import { stateAt } from "./timing";

/** Whether the hour, or the part of the day, a planned one of today is for has come. */
function hasCome(
  row: { startAt: Date | null },
  part: string | null | undefined,
  p: {
    clock: DayClock;
    roleBounds: RoleBounds;
    slackMin: number;
    today: IsoDate;
    now: Date;
  },
) {
  if (row.startAt) return stateAt("done", row.startAt, p.slackMin, p.now) === "done";
  const its = dayPartOf(part);
  if (!its) return true;
  const [from] = partBounds(p.clock.boundaryMin, p.roleBounds)[its];
  return dayMinute(p.now, p.today, p.clock) >= from;
}

/** Called once the value is written; `field`: which one was typed, none for the note. */
export async function saidNow(w: Writer, id: string, now: Date, field?: string) {
  const [row] = await w.db
    .select({
      kind: entries.kind,
      day: entries.day,
      status: entries.status,
      note: entries.note,
      startAt: entries.startAt,
    })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id), isNull(entries.deletedAt)));
  const registry = kindRegistry();
  if (row?.status !== "planned" || !registry.has(row.kind)) return;
  const kind = registry.get(row.kind);
  const held = await w.db
    .select({ field: entryValues.field, text: entryValues.text })
    .from(entryValues)
    .where(and(ownedBy(entryValues, w.owner), eq(entryValues.entryId, id)));
  const values = Object.fromEntries(
    held.flatMap((v) => (v.field === field ? [] : [[v.field, true]])),
  );
  if (!asksFor(kind, { note: field ? row.note : "", values })) return;
  const { clock, roleBounds, timing } = await readClock(w.db, w.owner);
  const today = logicalDay(now, clock);
  if (row.day > today) return;
  const part = held.find((v) => v.field === DAY_PART)?.text;
  const at = { clock, roleBounds, slackMin: timing.slackMin, today, now };
  if (classOf(kind) === "note" && row.day === today && !hasCome(row, part, at)) return;
  await within(w, setEntryStatusVerb, { id, status: "done", tick: { at: now, today } });
}
