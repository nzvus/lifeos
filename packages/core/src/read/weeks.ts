/**
 * core/read/weeks.ts — some days' entries read week by week, on a device that remembers its reads
 * (W-237 A1; `db/kept.ts` `remembers`). Oggi's reads end on the day drawn (its 15 days, its 28),
 * so on another day each was a new statement over nearly the same rows. Asked by whole weeks
 * (Monday to Sunday) the statements of two days are the same but for the weeks at the ends, and
 * a write asks again its own week alone. The server asks as before: one statement.
 *
 * The rows are those of the one statement, in its order — argued from: (P1) a week's statement is
 * the spec with its frames set to that week, so it holds every row of the frame whose day (a
 * child's: its parent's day) is in the week; (P2) the frame's rows are then those whose own day is
 * in it, told by the row's type when the spec has two frames; a child's day must be its parent's,
 * and is looked at: one that is not, or whose parent is not there, and the one statement is
 * asked instead; (P3) the statement lists by day first, so the weeks one after the other are in
 * its order.
 *
 * A long frame (`LONG` days: a gym session's months, the creatine's window) is asked by blocks of
 * eight weeks: each narrow statement cost more to send than to answer. P1–P3 hold for any
 * run of days cut at fixed Mondays, a block as a week.
 */
import type { Db } from "../db/db";
import { kept, remembers } from "../db/kept";
import { addDays, daysBetween, isoWeekday, type IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import type { AskedRow, LineRow, Narrow, RowSpec } from "./rows";

/** The most weeks, or blocks, asked one by one: a longer frame is one statement. */
const MOST = 14;
/** What tells a row's place, read beside what was asked. */
const PLACE = ["id", "day", "kind", "status", "parentId"] as const;
type Place = Pick<AskedRow, (typeof PLACE)[number]>;

const WEEK = 7;
const BLOCK = 8 * WEEK;
/** A frame of so many days is asked by blocks. */
const LONG = 28;
/** The Monday the blocks are counted from. */
const FIRST_BLOCK: IsoDate = "2024-01-01";
/** The first day of the week, or the block, a day is in. */
const startOf = (d: IsoDate, step: number) =>
  step === WEEK
    ? addDays(d, 1 - isoWeekday(d))
    : addDays(FIRST_BLOCK, Math.floor(daysBetween(FIRST_BLOCK, d) / step) * step);

function freeze<T>(v: T): T {
  if (v !== null && typeof v === "object" && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) freeze(x);
  }
  return v;
}

/**
 * Rows of some days that each name their day, asked by whole weeks on a device that remembers (P1
 * and P2 above), in one statement elsewhere. Their order is not the statement's: a caller that
 * needs one sorts them. `name`: the read's own; `ask` depends on its days alone. `by` blocks: for
 * a statement that costs more to send than to answer.
 */
export async function daysByWeek<R extends { day: IsoDate }>(
  db: Db,
  owner: Owner,
  name: string,
  days: { from: IsoDate; to: IsoDate },
  ask: (days: { from: IsoDate; to: IsoDate }) => Promise<R[]>,
  by: "weeks" | "blocks" = "weeks",
): Promise<R[]> {
  if (!remembers(db)) return ask(days);
  const out: R[] = [];
  const step = by === "weeks" ? WEEK : BLOCK;
  for (let from = startOf(days.from, step); from <= days.to; from = addDays(from, step)) {
    const week = { from, to: addDays(from, step - 1) };
    const rows = await kept(
      db,
      owner,
      name,
      { week },
      async () => freeze(await ask(week)),
      60,
    );
    for (const r of rows) if (r.day >= days.from && r.day <= days.to) out.push(r);
  }
  return out;
}

/** The spec's rows, or null: not to be asked by weeks. */
export async function byWeeks<K extends keyof AskedRow, L extends keyof LineRow>(
  db: Db,
  owner: Owner,
  spec: RowSpec<K, L>,
  all: readonly K[],
  ask: (spec: RowSpec<K, L>) => Promise<{ entries: Narrow<K, L>[] }>,
): Promise<Narrow<K, L>[] | null> {
  const { frame, also, types } = spec;
  if (spec.clock || "session" in frame || !frame.from || !frame.to) return null;
  const main = { from: frame.from, to: frame.to };
  if (also && (!also.frame.from || !also.frame.to)) return null;
  const other = also ? { from: also.frame.from!, to: also.frame.to! } : null;
  const under = spec.children ?? [];
  // a row's type must say by which frame it came
  const own = (t: string) => types === "all" || types.includes(t) || under.includes(t);
  if (types !== "all" && under.some((t) => types.includes(t))) return null;
  if (types === "all" && (under.length > 0 || (also && spec.only))) return null;
  // … or both frames keep the same rows of it: nothing asked but the state, and that the same
  const { status, ...more } = spec.only ?? {};
  const alike =
    Object.values(more).every((x) => x === undefined) &&
    String(status) === String(also?.status);
  if (also && types !== "all" && also.types.some(own) && !alike) return null;

  const step = spec.blocks || daysBetween(main.from, main.to) >= LONG ? BLOCK : WEEK;
  const starts = new Set<IsoDate>();
  for (const f of other ? [main, other] : [main])
    for (let m = startOf(f.from, step); m <= f.to; m = addDays(m, step)) {
      starts.add(m);
      if (starts.size > MOST) return null;
    }
  const columns = [...new Set([...all, ...PLACE])] as K[];
  const extra = PLACE.filter((c) => !(all as readonly string[]).includes(c));
  const out: Narrow<K, L>[] = [];
  const { also: _also, ...rest } = spec;
  for (const from of [...starts].sort()) {
    const week = { from, to: addDays(from, step - 1) };
    const one: RowSpec<K, L> = {
      ...rest,
      columns,
      frame: week,
      // every type of the week holds the other frame's: the one statement of a week whole
      ...(also && types !== "all" && { also: { ...also, frame: week } }),
    };
    // one after the other: read at once, each would hang on what the others read (`kept`)
    const rows = await kept(
      db,
      owner,
      "entryWeek",
      { one },
      // handed out again and again: a caller that changes one throws
      async () => freeze((await ask(one)).entries),
      300,
    );
    const places = rows as unknown as readonly Place[];
    const days = under.length ? new Map(places.map((p) => [p.id, p.day])) : null;
    for (const [i, p] of places.entries()) {
      if (p.day < week.from || p.day > week.to) return null;
      if (days && under.includes(p.kind) && days.get(p.parentId ?? "") !== p.day)
        return null;
      const inMain = own(p.kind) && p.day >= main.from && p.day <= main.to;
      const inOther =
        other !== null &&
        also!.types.includes(p.kind) &&
        p.day >= other.from &&
        p.day <= other.to &&
        (!also!.status || also!.status.includes(p.status));
      if (!inMain && !inOther) continue;
      const mine = { ...rows[i]! } as Record<string, unknown>;
      for (const c of extra) delete mine[c];
      out.push(mine as Narrow<K, L>);
    }
  }
  return out;
}
