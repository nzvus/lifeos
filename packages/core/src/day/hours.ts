/**
 * core/day/hours.ts — his hours for a thing, the band behind the one clock (Q-493 C3, VIS-86;
 * W-133 «range di fasce orarie… più probabili»): how often he did it at each hour of the day,
 * over the last 90 days. An entry's band is its own thing's (the same meal, the same food) when
 * he did it at least 5 times, else its kind's. Counted in SQL by hour (Neon bills the bytes: 24
 * rows at most come back), read when the clock opens, never with the page (the reads ceiling).
 */
import { and, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { DEVICE, SEAL } from "../band/said";
import { sleepRead } from "../band/which";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { addDays, type DayClock, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";

export const BAND_DAYS = 90;
/** Fewer uses than this of one thing: its kind's hours instead. */
export const BAND_OWN_MIN = 5;

export type Band = number[];

/** Counts by hour → 24 shares of the busiest hour (0 … 1); none counted: null. Pure. */
export function bandOf(rows: readonly { hour: number; n: number }[]): Band | null {
  const h = Array.from({ length: 24 }, () => 0);
  for (const r of rows) if (r.hour >= 0 && r.hour < 24) h[r.hour]! += r.n;
  const top = Math.max(...h);
  return top > 0 ? h.map((x) => x / top) : null;
}

/**
 * The band for one entry's time: `which` "time" or "start" reads the hours it began, "end" the
 * hours it ended (a night's wake). Only his own done entries, not deleted, in the 90 days to `today`.
 */
export async function readEntryBand(
  db: Db,
  owner: Owner,
  entryId: string,
  which: "time" | "start" | "end",
  clock: DayClock,
  today: IsoDate,
): Promise<Band | null> {
  const [me] = await db
    .select({ kind: entries.kind, itemId: entries.itemId })
    .from(entries)
    .where(and(ownedBy(entries, owner), eq(entries.id, entryId)));
  if (!me) return null;
  const at = which === "end" ? entries.endAt : entries.startAt;
  const hour = sql<number>`extract(hour from ${at} at time zone ${clock.timeZone})::int`;
  const same = me.itemId
    ? sql<boolean>`coalesce(${entries.itemId} = ${me.itemId}, false)`
    : sql<boolean>`false`;
  const rows = await db
    .select({ hour, same, n: sql<number>`count(*)::int` })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, me.kind),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(at),
        gte(entries.day, addDays(today, -BAND_DAYS)),
        // a night typed and the band's counts once, at the typed hour (`band/which.ts`: when the
        // band's is read instead, the two are within half an hour)
        sql`not (${entries.source} = ${DEVICE} and exists (select 1 from entries t
          where t.user_id = ${owner.id} and t.kind = "entries"."kind" and t.source <> ${DEVICE}
            and t.status = 'done' and t.deleted_at is null
            and t.start_at < "entries"."end_at" and t.end_at > "entries"."start_at"))`,
      ),
    )
    // by position: the same expressions bound twice would not match (their parameters differ)
    .groupBy(sql`1`, sql`2`);
  const own = rows.filter((r) => r.same);
  const ownCount = own.reduce((a, r) => a + Number(r.n), 0);
  const use = ownCount >= BAND_OWN_MIN ? own : rows;
  return bandOf(use.map((r) => ({ hour: Number(r.hour), n: Number(r.n) })));
}

/**
 * The day's start (Profile «La giornata inizia alle»): the share of his nights he was asleep at
 * each hour — where the day's line can fall without cutting a night. `kinds`: the sleep kinds.
 */
export async function readAsleepBand(
  db: Db,
  owner: Owner,
  kinds: readonly string[],
  clock: DayClock,
  today: IsoDate,
): Promise<Band | null> {
  const nights = await db
    .select({
      start: entries.startAt,
      end: entries.endAt,
      band: sql<string | null>`(select v.text from entry_values v
        where v.entry_id = "entries"."id" and v.user_id = ${owner.id} and v.field = ${SEAL})`,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, [...kinds]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(entries.startAt),
        isNotNull(entries.endAt),
        gte(entries.day, addDays(today, -BAND_DAYS)),
      ),
    );
  return asleepBand(sleepRead(nights as Night[]), clock.timeZone);
}

type Night = { start: Date; end: Date; band: string | null };

/** Pure: each night counts once in each local hour it touches; shares of the nights. */
export function asleepBand(
  nights: readonly { start: Date; end: Date }[],
  timeZone: string,
): Band | null {
  const long = nights.filter((n) => n.end.getTime() - n.start.getTime() >= 3 * 3_600_000);
  if (long.length === 0) return null;
  const hourOf = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  });
  const h = Array.from({ length: 24 }, () => 0);
  for (const n of long) {
    const seen = new Set<number>();
    const t = new Date(n.start);
    t.setUTCMinutes(0, 0, 0);
    for (; t < n.end; t.setUTCHours(t.getUTCHours() + 1))
      seen.add(Number(hourOf.format(t)));
    for (const x of seen) h[x]! += 1;
  }
  return h.map((x) => x / long.length);
}
