/**
 * core/entries/times.ts — a live entry's times changed where it shows: «Sposta» (start and end
 * together), its minute in its day, one end of a span. Each a verb through the door (PAT-24),
 * its writes through the Writer; the clock and «now» are in the input, so a command replays the
 * same row.
 */
import { and, eq, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { readClock } from "../day/read";
import { entries, entryValues } from "../db/schema";
import { instantAt, localParts, type DayClock, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, mealRoleAt } from "../kinds";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { DEVICE } from "../band/said";
import { deviceField } from "./beside";
import { dayClock, time } from "./inputs";
import { stateOf, TIMING_DEFAULTS } from "./timing";

const thisEntry = (id: string) => eq(entries.id, id);

/**
 * A pasto's ruolo follows its hour while the hour gave it (FD-10: «from the time when not chosen»,
 * `roleSource` «auto»); one the user chose, or whose source is not said, stays.
 */
async function roleFollows(w: Writer, id: string, kind: string, at: Date) {
  const { fields } = kindRegistry().get(kind);
  if (!fields.some((f) => f.key === "roleSource")) return;
  const of = (field: string) =>
    and(eq(entryValues.entryId, id), eq(entryValues.field, field))!;
  const [source] = await w.db
    .select({ text: entryValues.text })
    .from(entryValues)
    .where(and(ownedBy(entryValues, w.owner), of("roleSource")));
  if (source?.text !== "auto") return;
  const { clock, roleBounds } = await readClock(w.db, w.owner);
  const text = mealRoleAt(localParts(at, clock.timeZone).minute, roleBounds);
  await w.change(entryValues, of("role"), { text });
}

/** «Sposta»: a planned entry at another time (start and end together); false when not a live planned one. */
export const moveEntryVerb = defineVerb({
  name: "moveEntry",
  input: z.object({ id: z.string(), startAt: time, endAt: time.nullable() }),
  write: async (w, { id, startAt, endAt }) => {
    const rows = await w.change(
      entries,
      and(thisEntry(id), eq(entries.status, "planned"), isNull(entries.deletedAt))!,
      { startAt, endAt },
    );
    if (rows[0]) await roleFollows(w, id, rows[0].kind, startAt);
    return rows.length > 0;
  },
});

export function moveEntry(
  db: Db,
  owner: Owner,
  id: string,
  startAt: Date,
  endAt: Date | null,
): Promise<boolean> {
  return call(db, owner, moveEntryVerb, { id, startAt, endAt });
}

const wallMinute = (m: number) => Number.isInteger(m) && m >= 0 && m < 1440;

/** A live entry's day, times and status, locked for the change (the owner's, else none). */
async function timesOf(db: Db, owner: Owner, id: string) {
  const [row] = await db
    .select({
      day: entries.day,
      startAt: entries.startAt,
      endAt: entries.endAt,
      status: entries.status,
      kind: entries.kind,
      source: entries.source,
    })
    .from(entries)
    .where(and(ownedBy(entries, owner), thisEntry(id), isNull(entries.deletedAt)))
    .for("update");
  return row;
}

/** A device's time said again at its own minute: its seconds stay, the row is still its own. */
const unmoved = (
  row: { source: string },
  at: Date | null,
  minute: number | null,
  clock: DayClock,
) =>
  row.source === DEVICE &&
  at !== null &&
  localParts(at, clock.timeZone).minute === minute;

/**
 * A live entry at another minute of its own day (his §241 (j): «nella timeline devi avere modo di
 * modificare l'orario»; ACT on OBJ entry, PAT-13), `minute` its wall clock 0…1439, or with no
 * time (null: «Senza orario»). Its
 * end moves with it, its day stays; the time decides the state again (MOD-15), skipped kept, and
 * a planned one its blocco wrote (PL-40): moved to an hour gone by, only its tick says done. A
 * pasto's ruolo follows (FD-10). A kind the rail shows at its end (`anchor`: a night's waking,
 * VIS-60) has that end typed, as on its tile (`setEntryEnd`): its bed stays.
 * Answers the minute it had (null: none), for «Annulla»; undefined when there is no such entry.
 */
export const setEntryTimeVerb = defineVerb({
  name: "setEntryTime",
  input: z.object({
    id: z.string(),
    minute: z.number().nullable(),
    clock: dayClock,
    now: time,
  }),
  write: async (w, { id, minute, clock, now }) => {
    if (minute !== null && !wallMinute(minute)) return undefined;
    const row = await timesOf(w.db, w.owner, id);
    // a day a device counts has no hour of its own (`beside.ts`)
    if (!row || deviceField(row)) return undefined;
    const atEnd = row.endAt !== null && kindRegistry().get(row.kind).anchor === "end";
    if (atEnd && minute !== null) return moveEnd(w, id, row, "end", minute, clock);
    if (unmoved(row, row.startAt, minute, clock)) return minute;
    const day = row.day as IsoDate;
    // a wall time before the day's boundary is the night after (a DayMin past 1440)
    const dayMin =
      minute === null ? null : minute < clock.boundaryMin ? minute + 1440 : minute;
    const startAt = dayMin === null ? null : instantAt(day, dayMin, clock);
    const endAt =
      startAt && row.startAt && row.endAt
        ? new Date(row.endAt.getTime() + startAt.getTime() - row.startAt.getTime())
        : null;
    await w.change(entries, thisEntry(id), {
      startAt,
      endAt,
      status:
        row.source === "template" && row.status === "planned"
          ? row.status
          : stateOf(
              kindRegistry().get(row.kind),
              row.status,
              startAt,
              TIMING_DEFAULTS.slackMin,
              now,
            ),
    });
    if (startAt) await roleFollows(w, id, row.kind, startAt);
    const was = atEnd ? row.endAt : row.startAt;
    return was ? localParts(was, clock.timeZone).minute : null;
  },
});

export async function setEntryTime(
  db: Db,
  owner: Owner,
  id: string,
  minute: number | null,
  clock: DayClock,
  now: Date = new Date(),
  /** The rows it wrote are added here (`call`'s `into`): a device's «Annulla» (acqua-local slice 8). */
  into?: Change[],
): Promise<number | null | undefined> {
  if (minute !== null && !wallMinute(minute)) return undefined;
  return call(db, owner, setEntryTimeVerb, { id, minute, clock, now }, into);
}

/** One end of a span at a wall minute, against its other end; the minute it had. */
async function moveEnd(
  w: Writer,
  id: string,
  row: NonNullable<Awaited<ReturnType<typeof timesOf>>>,
  end: "start" | "end",
  minute: number,
  clock: DayClock,
): Promise<number | undefined> {
  if (!row.startAt || !row.endAt) return undefined;
  const was = end === "start" ? row.startAt : row.endAt;
  if (unmoved(row, was, minute, clock)) return minute;
  const other = (end === "start" ? row.endAt : row.startAt).getTime();
  const at = [-2, -1, 0, 1, 2]
    .map((k) => instantAt(row.day as IsoDate, minute + 1440 * k, clock).getTime())
    .filter((t) => (end === "start" ? t < other : t > other));
  if (at.length === 0) return undefined;
  const t = new Date(end === "start" ? Math.max(...at) : Math.min(...at));
  await w.change(entries, thisEntry(id), end === "start" ? { startAt: t } : { endAt: t });
  return localParts(was, clock.timeZone).minute;
}

/**
 * One end of a span (a sleep's bed or wake, Q-387 (a) «sleep's times as the rail's time»): its
 * wall-clock minute (0…1439) placed against the other end — a bed the latest instant before the
 * wake, a wake the first after the bed — so a span is always under a day and a night crosses
 * midnight by itself. Its day stays. Answers the minute it had, for «Annulla»; undefined when
 * it is not a live span of the owner's or the minute is not one.
 */
export const setEntryEndVerb = defineVerb({
  name: "setEntryEnd",
  input: z.object({
    id: z.string(),
    end: z.enum(["start", "end"]),
    minute: z.number(),
    clock: dayClock,
  }),
  write: async (w, { id, end, minute, clock }) => {
    if (!wallMinute(minute)) return undefined;
    const row = await timesOf(w.db, w.owner, id);
    return row && moveEnd(w, id, row, end, minute, clock);
  },
});

export async function setEntryEnd(
  db: Db,
  owner: Owner,
  id: string,
  end: "start" | "end",
  minute: number,
  clock: DayClock,
): Promise<number | undefined> {
  if (!wallMinute(minute)) return undefined;
  return call(db, owner, setEntryEndVerb, { id, end, minute, clock });
}
