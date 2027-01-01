/**
 * core/entries/times.ts — a live entry's times changed where it shows: «Sposta» (start and end
 * together), its minute in its day, one end of a span. Each a verb through the door (PAT-24),
 * its writes through the Writer; the clock and «now» are in the input, so a command replays the
 * same row.
 */
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { keepStatus, tickAsked } from "../catalog/keep-past";
import type { Db } from "../db/db";
import { clockFrom, clockJson } from "../day/read";
import { entries, entryValues, settings } from "../db/schema";
import {
  instantAt,
  localParts,
  logicalDay,
  wallToDay,
  type DayClock,
  type IsoDate,
} from "../engines/time";
import { MAX_PIECE_MIN } from "../engines/sleep";
import { ownedBy, type Owner } from "../identity/owner";
import { isEaten, kindRegistry, mealRoleAt } from "../kinds";
import { lengthToCome } from "../plans/own-length";
import { spanAt } from "../plans/repeat-kind";
import { keepRepeat, manyADay, repeatAsked } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { DEVICE } from "../band/said";
import { deviceField } from "./beside";
import { dayClock, time } from "./inputs";
import { stateMoved, TIMING_DEFAULTS } from "./timing";
import { entryAsked, lockedRow } from "./values";

const thisEntry = (id: string) => eq(entries.id, id);

/**
 * A pasto's ruolo follows its hour while the hour gave it (FD-10: «from the time when not chosen»,
 * `roleSource` «auto»); one the user chose, or whose source is not said, stays.
 */
async function roleFollows(
  w: Writer,
  id: string,
  kind: string,
  at: Date,
  { source: [source], clocks: [own] }: Awaited<ReturnType<typeof readMoved>>,
) {
  const { fields } = kindRegistry().get(kind);
  if (!fields.some((f) => f.key === "roleSource") || source?.text !== "auto") return;
  const { clock, roleBounds } = clockFrom(own?.set);
  const text = mealRoleAt(localParts(at, clock.timeZone).minute, roleBounds);
  await w.changeLater(entryValues, valueOf(id, "role"), { text });
}
const valueOf = (id: string, field: string) =>
  and(eq(entryValues.entryId, id), eq(entryValues.field, field))!;

/** An entry about to be given another hour, locked, with what follows it: its ruolo, its repeat, what its lines keep. */
const readMoved = (w: Writer, id: string) =>
  w.underLock({
    entry: entryAsked(w.db, w.owner, id),
    source: w.db
      .select({ text: entryValues.text })
      .from(entryValues)
      .where(and(ownedBy(entryValues, w.owner), valueOf(id, "roleSource"))),
    clocks: w.db
      .select({ set: clockJson })
      .from(settings)
      .where(ownedBy(settings, w.owner)),
    repeat: repeatAsked(w, id),
    // a move takes a tick off, never gives one (`stateMoved`)
    tick: tickAsked(w, id, "planned"),
  });

/** «Sposta»: a planned entry at another time (start and end together); false when not a live planned one. */
export const moveEntryVerb = defineVerb({
  name: "moveEntry",
  input: z.object({ id: z.string(), startAt: time, endAt: time.nullable() }),
  write: async (w, { id, startAt, endAt }) => {
    const read = await readMoved(w, id);
    const [row] = read.entry;
    if (row?.status !== "planned") return false;
    if (manyADay(row.kind)) await keepRepeat(w, id, undefined, read.repeat);
    await w.changeLater(entries, thisEntry(id), { startAt, endAt });
    await roleFollows(w, id, row.kind, startAt, read);
    return true;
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
 * end moves with it, its day stays; a planned one stays planned, even at an hour gone by, till its
 * tick, and one done is judged by its new time (MOD-15, `stateMoved`), skipped kept. A pasto's ruolo
 * follows (FD-10). A kind the rail shows at its end (`anchor`: a night's waking, VIS-60) has that
 * end typed, as on its tile (`setEntryEnd`): its bed stays.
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
    const read = await readMoved(w, id);
    const [row] = read.entry;
    // a day a device counts has no hour of its own (`beside.ts`)
    if (!row || deviceField(row)) return undefined;
    const atEnd = row.endAt !== null && kindRegistry().get(row.kind).anchor === "end";
    if (atEnd && minute !== null) return moveEnd(w, id, row, "end", minute, clock);
    if (unmoved(row, row.startAt, minute, clock)) return minute;
    const day = row.day as IsoDate;
    // a wall time before the day's boundary is the night after (a DayMin past 1440)
    const dayMin = minute === null ? null : wallToDay(minute, clock.boundaryMin);
    // filed under another day's start or time zone than today's: its hour moves from where it
    // is, never a day away (its day stays)
    const filed = !row.startAt || logicalDay(row.startAt, clock) === day;
    const at =
      dayMin === null
        ? null
        : filed
          ? instantAt(day, dayMin, clock)
          : nearest(row.startAt!, minute!, day, clock);
    // a night, a nap or a percorso planned with no hour yet lasts as its blocco says (W-283)
    const its = at && (await lengthToCome(w.db, w.owner, row));
    const { startAt, endAt } = its
      ? spanAt(its.kind, at, its.minutes)
      : {
          startAt: at,
          endAt:
            at && row.startAt && row.endAt
              ? new Date(row.endAt.getTime() + at.getTime() - row.startAt.getTime())
              : null,
        };
    const status = stateMoved(row.status, startAt, TIMING_DEFAULTS.slackMin, now);
    // it stands for its repeat by the hour it leaves
    if (row.status === "planned" && manyADay(row.kind))
      await keepRepeat(w, id, undefined, read.repeat);
    if (isEaten(row.kind)) {
      await keepStatus(w, id, row.status, status, read.tick[0]);
      await w.changeLater(entries, thisEntry(id), { startAt, endAt, status });
      if (startAt) await roleFollows(w, id, row.kind, startAt, read);
      // the others' count is held as it was (`statements.db.test.ts`)
    } else await w.change(entries, thisEntry(id), { startAt, endAt, status });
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

/** The instants a wall minute has around a day. */
const around = (day: IsoDate, minute: number, clock: DayClock) =>
  [-2, -1, 0, 1, 2].map((k) => instantAt(day, minute + 1440 * k, clock));

/** The instant of a wall minute nearest to where the entry was. */
const nearest = (was: Date, minute: number, day: IsoDate, clock: DayClock) =>
  around(day, minute, clock).reduce((a, b) =>
    Math.abs(b.getTime() - was.getTime()) < Math.abs(a.getTime() - was.getTime()) ? b : a,
  );

/**
 * One end of a span at a wall minute, against its other end; the minute it had. Where the two
 * would hold more than a sleep can (`MAX_PIECE_MIN`), the hour is of the other side: a waking
 * typed before the bed is a night that began the evening before, its bed still to be typed. The
 * whole span moves there with its length, never into the day after.
 */
async function moveEnd(
  w: Writer,
  id: string,
  row: NonNullable<Awaited<ReturnType<typeof lockedRow>>>,
  end: "start" | "end",
  minute: number,
  clock: DayClock,
): Promise<number | undefined> {
  if (!row.startAt || !row.endAt) return undefined;
  const was = end === "start" ? row.startAt : row.endAt;
  if (unmoved(row, was, minute, clock)) return minute;
  const other = (end === "start" ? row.endAt : row.startAt).getTime();
  const day = row.day as IsoDate;
  const at = around(day, minute, clock)
    .map((t) => t.getTime())
    .filter((t) => (end === "start" ? t < other : t > other));
  if (at.length === 0) return undefined;
  const t = end === "start" ? Math.max(...at) : Math.min(...at);
  const length = row.endAt.getTime() - row.startAt.getTime();
  const long = Math.abs(t - other);
  if (long > MAX_PIECE_MIN * 60_000 && long > length) {
    const moved = nearest(was, minute, day, clock).getTime();
    await w.change(entries, thisEntry(id), {
      startAt: new Date(end === "start" ? moved : moved - length),
      endAt: new Date(end === "start" ? moved + length : moved),
    });
  } else
    await w.change(
      entries,
      thisEntry(id),
      end === "start" ? { startAt: new Date(t) } : { endAt: new Date(t) },
    );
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
    const row = await lockedRow(w.db, w.owner, id);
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
