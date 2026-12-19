/**
 * core/read/rows.ts — a request's rows in one statement (PAT-114; the floors' row «one request
 * to the door»: 1). One row an entry of the types asked inside the frame, live as `readDays`
 * reads it (`day/read.ts`), carrying as JSON what hangs from it and the request names: its own
 * numbers, its lines with their snapshot, its sets, whether a live entry fulfils it, and the
 * clock that says what today is. Every table is `ownedBy` the owner, children included (DT-30).
 * Numbers leave the database as its own text: exact (DT-10).
 */
import { and, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogItems,
  entries,
  entryLines,
  entryLineValues,
  entryLinks,
  entryValues,
  settings,
  trainingSets,
} from "../db/schema";
import { isoWeek, type DayClock, type IsoDate, type Window } from "../engines/time";
import { timingOf, type PastPlanned } from "../entries/timing";
import { ownedBy, type Owner } from "../identity/owner";
import type { ReadFrame, ReadRequest } from "./request";

/**
 * What a session's exercise adds up from its sets, as its day box counts them
 * (`features/day/boxes.ts` `sessionPills`; TR-25 «tonnage is work done»): the working sets
 * done, and their reps × load.
 */
export const SET_FIELDS = ["workingSets", "tonnageKg"] as const;

export type LineRow = {
  id: string;
  name: string;
  itemId: string | null;
  quantity: string;
  /** The snapshot per 100 (ADR-0007), the fields asked only. */
  values: Record<string, string>;
};
export type SetRow = {
  position: number;
  side: "left" | "right" | null;
  warmup: boolean;
  done: boolean;
  reps: number | null;
  loadKg: string | null;
};
export type EntryRow = {
  id: string;
  kind: string;
  day: IsoDate;
  status: "planned" | "done" | "skipped";
  startAt: Date | null;
  parentId: string | null;
  itemId: string | null;
  itemName: string | null;
  /** Its own numbers: the fields asked, and `servings`. */
  values: Record<string, string>;
  lines: LineRow[];
  sets: SetRow[];
  /** A live entry of its day fulfils it: the day shows that one (`composeDay`). */
  fulfilled: boolean;
};
export type Rows = {
  entries: EntryRow[];
  clock: DayClock;
  pastPlanned: PastPlanned;
};

/** The frame's days; a session has no days of its own: its rows say them. */
export function windowOf(frame: ReadFrame): Window | null {
  if ("from" in frame) return frame;
  if ("day" in frame) return { from: frame.day, to: frame.day };
  return "week" in frame ? isoWeek(frame.week) : null;
}

/** The row the select is on, named whole: inside a subquery a bare column is the inner table's. */
const outer = (column: string) => sql.raw(`"entries"."${column}"`);
/** A live entry `e`: not in the trash, nor its parent (`readDays`' own rule). */
const live = (e: string) =>
  sql.raw(
    `${e}.deleted_at is null and not exists (select 1 from entries p where p.id = ${e}.parent_id and p.user_id = ${e}.user_id and p.deleted_at is not null)`,
  );

export async function rowsOf(db: Db, owner: Owner, req: ReadRequest): Promise<Rows> {
  const w = windowOf(req.frame);
  const numbers = (field: unknown, num: unknown) =>
    sql`coalesce(jsonb_object_agg(${field}, ${num}::text), '{}'::jsonb)`;
  const lineFields = req.fields.filter((f) => !SET_FIELDS.includes(f as never));
  const wantsSets = lineFields.length < req.fields.length;
  // a count reads no line, unless it is cut per thing: a line's thing is its ingredient
  const wantsLines = lineFields.length > 0 || req.per === "thing";
  const rows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      day: entries.day,
      status: entries.status,
      startAt: entries.startAt,
      parentId: entries.parentId,
      itemId: entries.itemId,
      itemName: sql<string | null>`(select ${catalogItems.name} from ${catalogItems}
        where ${catalogItems.id} = ${outer("item_id")} and ${ownedBy(catalogItems, owner)})`,
      values: sql<
        Record<string, string>
      >`(select ${numbers(entryValues.field, entryValues.num)}
        from ${entryValues}
        where ${entryValues.entryId} = ${outer("id")} and ${ownedBy(entryValues, owner)}
          and ${entryValues.num} is not null
          and ${inArray(entryValues.field, [...lineFields, "servings"])})`,
      lines: !wantsLines
        ? sql<LineRow[]>`'[]'::jsonb`
        : sql<LineRow[]>`(select coalesce(jsonb_agg(jsonb_build_object(
          'id', ${entryLines.id}, 'name', ${entryLines.name}, 'itemId', ${entryLines.itemId},
          'quantity', ${entryLines.quantity}::text,
          'values', (select ${numbers(entryLineValues.field, entryLineValues.num)}
            from ${entryLineValues}
            where ${entryLineValues.lineId} = ${entryLines.id}
              and ${ownedBy(entryLineValues, owner)}
              and ${inArray(entryLineValues.field, lineFields)})
        ) order by ${entryLines.position}), '[]'::jsonb)
        from ${entryLines}
        where ${entryLines.entryId} = ${outer("id")} and ${ownedBy(entryLines, owner)})`,
      sets: wantsSets
        ? sql<SetRow[]>`(select coalesce(jsonb_agg(jsonb_build_object(
            'position', ${trainingSets.position}, 'side', ${trainingSets.side},
            'warmup', ${trainingSets.warmup}, 'done', ${trainingSets.done},
            'reps', ${trainingSets.reps}, 'loadKg', ${trainingSets.loadKg}::text
          ) order by ${trainingSets.position}), '[]'::jsonb)
          from ${trainingSets}
          where ${trainingSets.entryId} = ${outer("id")} and ${ownedBy(trainingSets, owner)})`
        : sql<SetRow[]>`'[]'::jsonb`,
      fulfilled: sql<boolean>`exists (select 1 from ${entryLinks}
        join entries f on f.id = ${entryLinks.fromId} and f.user_id = ${entryLinks.userId}
        where ${entryLinks.toId} = ${outer("id")} and ${ownedBy(entryLinks, owner)}
          and ${entryLinks.relation} = 'fulfils' and ${live("f")} and f.day = ${outer("day")})`,
      timeZone: settings.timezone,
      boundaryMin: settings.dayBoundaryMin,
      timing: sql<unknown>`${settings.prefs} -> 'timing'`,
    })
    .from(entries)
    .leftJoin(
      settings,
      and(eq(settings.userId, entries.userId), ownedBy(settings, owner)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, req.types),
        "session" in req.frame
          ? or(eq(entries.id, req.frame.session), eq(entries.parentId, req.frame.session))
          : and(gte(entries.day, w!.from), lte(entries.day, w!.to)),
        live('"entries"'),
      ),
    )
    .orderBy(entries.day, entries.startAt, entries.id);
  const [first] = rows;
  return {
    entries: rows.map(({ timeZone: _z, boundaryMin: _b, timing: _t, ...e }) => e),
    // no settings row: the schema's own defaults, as `readClock` answers
    clock: {
      timeZone: first?.timeZone ?? (settings.timezone.default as string),
      boundaryMin: first?.boundaryMin ?? (settings.dayBoundaryMin.default as number),
    },
    pastPlanned: timingOf({ timing: first?.timing }).pastPlanned,
  };
}
