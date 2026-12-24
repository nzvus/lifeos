/**
 * The band's file read by the phone app's hand (DT-67) into facts (`core/band`, BD-44). Nothing
 * is sent. The columns are asked in the same call: SQLite takes a quoted name it does not know as
 * a text, so a column gone from the file would read as its own name, not as an error.
 */
import {
  BAND_DAYS_BACK,
  BAND_TABLES,
  bandFacts,
  bandMissing,
  bandQuery,
  type BandRows,
  type Fact,
} from "@lifeos/core/band";
import {
  addDays,
  instantAt,
  logicalDay,
  type DayClock,
  type IsoDate,
} from "@lifeos/core/engines/time";
import type { BandHand, BandList, NoRows } from "@lifeos/app/device/band";

/** `mark`: which writing of the file it was; null when its keeper does not say. */
export type Read =
  { ok: true; facts: Fact[]; mark: string | null } | { ok: false; reason: NoRows };

type Name = keyof typeof BAND_TABLES;
const LISTS = Object.keys(BAND_TABLES) as Name[];
const colsOf = (table: string) => "columns of " + table;

/**
 * The first day sent. One short of what the server takes: its clock may already be in the next
 * day, and one fact too old refuses them all.
 */
const firstDay = (now: Date, clock: DayClock): IsoDate =>
  addDays(logicalDay(now, clock), 1 - BAND_DAYS_BACK);

/** The questions, from a stretch before the first day: its own count and its night are whole. */
export function bandQueries(first: IsoDate, clock: DayClock): Record<string, string> {
  const from = instantAt(addDays(first, -1), 0, { ...clock, boundaryMin: 0 }).getTime();
  const since: Record<Name, string> = {
    devices: "",
    minutes: ` where "TIMESTAMP" >= ${from / 1000}`,
    days: ` where "TIMESTAMP" >= ${from}`,
    nights: ` where "TIMESTAMP" >= ${from}`,
  };
  return Object.fromEntries(
    LISTS.flatMap((name) => {
      const { table } = BAND_TABLES[name];
      return [
        [name, bandQuery(name) + since[name]],
        [colsOf(table), `select name from pragma_table_info('${table}')`],
      ];
    }),
  );
}

/** A list's rows by their columns' names; null when its query went wrong. */
function rowsIn(list: BandList | undefined): Record<string, unknown>[] | null {
  if (!list || "error" in list) return null;
  return list.rows.map((r) => Object.fromEntries(list.columns.map((c, i) => [c, r[i]])));
}

/** What the file holds of the last days, oldest first; or why not. */
export async function factsOfFile(
  hand: BandHand,
  ctx: { owner: string; clock: DayClock },
  now: Date,
): Promise<Read> {
  const first = firstDay(now, ctx.clock);
  const got = await hand
    .rows({ queries: bandQueries(first, ctx.clock) })
    .catch(() => ({ ok: false, reason: "unreadable" }) as const);
  if (!got.ok) return got;
  const missing = bandMissing((table) =>
    (rowsIn(got.lists[colsOf(table)]) ?? []).map((r) => String(r["name"])),
  );
  const lists = LISTS.map((name) => [name, rowsIn(got.lists[name])] as const);
  // a list not read would make days of what is left: none is read then
  if (missing.length || lists.some(([, rows]) => !rows))
    return { ok: false, reason: "unreadable" };
  const facts = bandFacts(Object.fromEntries(lists) as unknown as BandRows, ctx);
  return { ok: true, facts: facts.filter((f) => f.day >= first), mark: markOf(got) };
}

const markOf = ({ at, size }: { at: number | null; size: number | null }) =>
  at === null ? null : at + ":" + size;

/**
 * Whether the file was written again since `mark`. No question is asked of it, so no row crosses
 * to the page. One that cannot be read is news too: the reading says why. Of a keeper that gives
 * no hour nothing is known, and it is no news.
 */
export async function fileIsNew(hand: BandHand, mark: string | null): Promise<boolean> {
  const got = await hand.rows({ queries: {} }).catch(() => null);
  if (!got?.ok) return true;
  const now = markOf(got);
  return now !== null && now !== mark;
}
