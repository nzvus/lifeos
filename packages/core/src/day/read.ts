/**
 * core/day/read.ts — the repository of one logical day (V-01): every live
 * entry whose `day` is that day, with what hangs off it (values, lines and
 * their snapshots, sets, links, money) and the names of the items it points
 * at. Every query is `ownedBy` the owner, children included (ADR-0057).
 * The entries whole come from the read door's rows in one statement
 * (`read/rows.ts`, `read/whole.ts`; PAT-114), then the names of their items:
 * never one query per entry.
 */
import { notTwinsOf } from "../account/not-twins";
import { placeOf, type Place } from "../account/place";
import { dockOf, type Dock } from "../account/dock-row";
import { SEAL } from "../band/said";
import { and, inArray, sql } from "drizzle-orm";
import { addDays, logicalDay, type DayClock, type IsoDate } from "../engines/time";
import { pastState, timingOf, type Timing } from "../entries/timing";
import type { Db } from "../db/db";
import { kept, remembers } from "../db/kept";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryLinks,
  entryValues,
  kinds,
  moneyMovements,
  settings,
  trainingSets,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import {
  DEFAULT_ROLE_BOUNDS,
  kindRegistry,
  type KindRegistry,
  type RoleBounds,
  type UserKindRow,
} from "../kinds";
import { weightsOf, type WeightBook } from "../account/weights";
import { useRuleOf, type UseRule } from "../catalog/disused";
import { rackOf } from "../account/rack";
import { entryRows } from "../read/rows";
import type { Whole } from "../read/whole";
import type { Rack } from "../engines/training/equipment";

/** A day's rows leave out their owner: it is the reader, and its id on every row was transfer. */
type Own<T> = Omit<T, "userId">;
export type EntryRow = Own<typeof entries.$inferSelect>;
type ValueRow = Own<typeof entryValues.$inferSelect>;
type LineRow = Own<typeof entryLines.$inferSelect>;
type LineValueRow = Own<typeof entryLineValues.$inferSelect>;
export type SetRow = Own<typeof trainingSets.$inferSelect>;
type LinkRow = Own<typeof entryLinks.$inferSelect>;
export type MoneyRow = Own<typeof moneyMovements.$inferSelect>;

export type DayRows = {
  day: IsoDate;
  clock: DayClock;
  roleBounds: RoleBounds;
  entries: EntryRow[];
  values: ValueRow[];
  lines: LineRow[];
  lineValues: LineValueRow[];
  sets: SetRow[];
  links: LinkRow[];
  money: MoneyRow[];
  /** Names of the catalog items the entries, values and lines point at. */
  items: { id: string; catalog: string; name: string }[];
  /** Those items' values that choose a drawing (icons.md §2): movement, equipment, group, dish. */
  itemValues: { itemId: string; field: string; text: string | null }[];
  userKinds: UserKindRow[];
};

/** The catalog fields Glyph reads to pick an item's drawing (icons.md §2). */
export const DRAWING_FIELDS = ["pattern", "equipment", "group", "dish"] as const;

const DEFAULT_CLOCK: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };

/** The meal-role bounds kept in prefs (v1's lunchFrom…), each only if it is a clock minute. */
function roleBoundsOf(prefs: Record<string, unknown>): RoleBounds {
  const pick = (k: keyof RoleBounds) => {
    const v = prefs[k];
    return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1440
      ? v
      : DEFAULT_ROLE_BOUNDS[k];
  };
  return {
    lunchFrom: pick("lunchFrom"),
    snackFrom: pick("snackFrom"),
    dinnerFrom: pick("dinnerFrom"),
  };
}

/**
 * The day clock and the bounds of a settings row, asked in another read's own statement: as JSON
 * (`clockFrom` reads it), only what those two need. The table is in the statement by its name.
 */
export const clockJson = sql<ClockJson>`json_build_object(
  'timeZone', ${settings.timezone}, 'boundaryMin', ${settings.dayBoundaryMin},
  'prefs', json_build_object(${sql.join(
    Object.keys(DEFAULT_ROLE_BOUNDS).map(
      (k) => sql`${sql.raw(`'${k}'`)}, ${settings.prefs} -> ${sql.raw(`'${k}'`)}`,
    ),
    sql`, `,
  )}))`;
export type ClockJson = DayClock & { prefs: Record<string, unknown> };

/** `clockJson` as `readClock` answers it; the defaults when there is no row. */
export const clockFrom = (set: ClockJson | null | undefined) => ({
  clock: set ? { timeZone: set.timeZone, boundaryMin: set.boundaryMin } : DEFAULT_CLOCK,
  roleBounds: roleBoundsOf(set?.prefs ?? {}),
});

/** His body as the settings hold it (the micros' targets, E5's burn): `readClock`'s row. */
export type Body = {
  sex: "male" | "female" | null;
  birthYear: number | null;
  heightCm: string | null;
};

/** The person's day clock (zone, boundary) and meal-role bounds; defaults when unset. */
export async function readClock(
  db: Db,
  owner: Owner,
): Promise<{
  clock: DayClock;
  roleBounds: RoleBounds;
  weights: WeightBook;
  timing: Timing;
  use: UseRule;
  rack: Rack | null;
  notTwins: Set<string>;
  sex: "male" | "female" | null;
  body: Body;
  place: Place | null;
  dock: Dock;
}> {
  const [set] = await db
    .select({
      timeZone: settings.timezone,
      boundaryMin: settings.dayBoundaryMin,
      prefs: settings.prefs,
      sex: settings.sex,
      birthYear: settings.birthYear,
      heightCm: settings.heightCm,
    })
    .from(settings)
    .where(ownedBy(settings, owner));
  return {
    clock: set ? { timeZone: set.timeZone, boundaryMin: set.boundaryMin } : DEFAULT_CLOCK,
    roleBounds: roleBoundsOf(set?.prefs ?? {}),
    // The person's weights for the scores (V-16), read with the rest of prefs.
    weights: weightsOf(set?.prefs ?? {}),
    // The slack and what a past planned becomes (reframe §11).
    timing: timingOf(set?.prefs),
    // His numbers of «preferito» and «disusato» (Q-315 (a)).
    use: useRuleOf(set?.prefs),
    // His gym's dumbbells (Q-361 (a)).
    rack: rackOf(set?.prefs),
    // The pairs he said are not duplicates (ADR-0060 f): the Library's count, no second read.
    notTwins: notTwinsOf(set?.prefs),
    // His sex, for the water's need (FD-70) and the box's voto: the same row, no second read.
    sex: set?.sex ?? null,
    // His sex, birth year and height for the micros' targets and E5's burn; his city and his
    // dock: the same row, no read of their own (read-door 5e, Q-614 (a); PRD-31).
    body: {
      sex: set?.sex ?? null,
      birthYear: set?.birthYear ?? null,
      heightCm: set?.heightCm ?? null,
    },
    place: placeOf(set?.prefs),
    dock: dockOf(set?.prefs),
  };
}

/** The person's own kinds as stored, for `kindRegistry`. */
export function readUserKinds(db: Db, owner: Owner): Promise<UserKindRow[]> {
  return db
    .select({
      key: kinds.key,
      name: kinds.name,
      domain: kinds.domain,
      shape: kinds.shape,
      entryMode: kinds.entryMode,
      definition: kinds.definition,
      archivedAt: kinds.archivedAt,
    })
    .from(kinds)
    .where(ownedBy(kinds, owner));
}

export type ClockRead = { clock: DayClock; roleBounds: RoleBounds; timing: Timing };

export async function readDay(
  db: Db,
  owner: Owner,
  day: IsoDate,
  known?: ClockRead,
): Promise<DayRows> {
  return (await readDays(db, owner, day, day, known))[0]!;
}

/**
 * Every day from `from` to `to` (inclusive) with one set of queries, each
 * day's rows as `readDay` gives them: Progress's ranges read 30 or 90 days
 * without 90 round trips. The clock, when the caller already read it in
 * this request, is not read again; else it is read beside the entries.
 */
export async function readDays(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
): Promise<DayRows[]> {
  return (await readDaysAnd(db, owner, from, to, known)).days;
}

/** What `readDaysAnd` reads beside the days: rows of these types and states in another frame. */
export type Also = {
  types: readonly string[];
  from: IsoDate;
  to: IsoDate;
  status: readonly EntryRow["status"][];
};

/** A row of `also`; `plain` the band's text of it, on a row of the band's (`goals` `spansOf`). */
type AlsoRow = EntryRow & { plain?: Record<string, string> };

/**
 * The types a place draws of its days, chosen from his registry (Q-613 (a): the water box's
 * water, sessions and every state): the days then hold only the voci of those types the day
 * whole shows as its own (`composeDay`'s roots, each whole), never one inside another voce.
 */
export type Only = (registry: KindRegistry) => readonly string[];

/**
 * `readDays`, and in the same statement the entries `also` names, whole (slice 4: the water
 * box's sleep pieces from before its week). A row of both is in both. With `only`, his kinds
 * are read first (they say the types), then the days of those types.
 */
export async function readDaysAnd(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
  also?: Also,
  only?: Only,
  /** His kinds as the page already reads them (Oggi, for the add too): not read again (5e). */
  given?: Promise<UserKindRow[]>,
): Promise<{ days: DayRows[]; also: AlsoRow[] }> {
  const kinds = only ? await (given ?? readUserKinds(db, owner)) : null;
  const types = only && kinds ? only(kindRegistry(kinds)) : "all";
  // Every live entry of the days whole, with what hangs from it, in one statement (PAT-114,
  // slice 3d): live as before — not in the trash, nor its parent (a session's exercises).
  const [{ clock, roleBounds, timing }, { entries: rows }, userKinds] = await Promise.all(
    [
      known ?? readClock(db, owner),
      entryRows(db, owner, {
        types,
        frame: { from, to },
        fields: [],
        columns: only ? ["whole", "shown"] : ["whole"],
        ...(also
          ? {
              also: {
                types: also.types,
                frame: { from: also.from, to: also.to },
                status: also.status,
              },
            }
          : {}),
      }),
      kinds ?? given ?? readUserKinds(db, owner),
    ],
  );
  const read = rows.map((r) => r.whole);
  const alsoRows = also
    ? read
        .map((w): AlsoRow => {
          const band = w.values.find((v) => v.field === SEAL)?.text;
          return band ? { ...w.entry, plain: { [SEAL]: band } } : w.entry;
        })
        .filter(
          (e) =>
            also.types.includes(e.kind) &&
            also.status.includes(e.status) &&
            e.day >= also.from &&
            e.day <= also.to,
        )
    : [];
  // shortcut: `also`'s types must be among `only`'s (the box's sleep pieces are states), else
  // its rows inside the days would be drawn; a caller with others filters them by kind too
  const shown = new Set(
    only ? rows.flatMap((r) => (r.shown ? [r.whole.entry.id] : [])) : [],
  );
  const whole =
    also || only
      ? read.filter(
          (w) =>
            w.entry.day >= from && w.entry.day <= to && (!only || shown.has(w.entry.id)),
        )
      : read;
  return {
    days: await daysOf(
      db,
      owner,
      from,
      to,
      { clock, roleBounds, timing },
      whole,
      userKinds,
    ),
    also: alsoRows,
  };
}

/** The days' rows out of their entries whole, with the names of their items. */
async function daysOf(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  { clock, roleBounds, timing }: ClockRead,
  whole: Whole[],
  userKinds: UserKindRow[],
): Promise<DayRows[]> {
  // A planned whose day is over and was never done shows as his setting says (skipped by
  // default · da confermare · confermato): derived here, never stored (reframe §11, §14).
  const today = logicalDay(new Date(), clock);
  const policy = timing.pastPlanned;
  const dayEntries = whole.map(({ entry: e }) => ({
    ...e,
    status: pastState(e.status, e.day, today, policy),
  }));
  const days: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const empty: DayRows = {
    day: from,
    clock,
    roleBounds,
    entries: [],
    values: [],
    lines: [],
    lineValues: [],
    sets: [],
    links: [],
    money: [],
    items: [],
    itemValues: [],
    userKinds,
  };
  if (dayEntries.length === 0) return days.map((day) => ({ ...empty, day }));

  const values = whole.flatMap((w) => w.values);
  const lines = whole.flatMap((w) => w.lines.map(({ values: _v, ...l }) => l));
  const lineValues = whole.flatMap((w) => w.lines.flatMap((l) => l.values));
  const sets = whole.flatMap((w) => w.sets);
  const links = whole.flatMap((w) => w.links);
  const money = whole.flatMap((w) => (w.money ? [w.money] : []));

  const itemIds = [
    ...new Set(
      [
        ...dayEntries.map((e) => e.itemId),
        ...values.map((v) => v.refItemId),
        ...lines.map((l) => l.itemId),
        ...money.map((m) => m.categoryId),
      ].filter((x): x is string => x !== null),
    ),
  ];
  const [items, itemValues] =
    itemIds.length === 0 ? [[], []] : await namesOf(db, owner, itemIds);

  const all = {
    ...empty,
    entries: dayEntries,
    values,
    lines,
    lineValues,
    sets,
    links,
    money,
    items,
    itemValues,
  };
  return days.length === 1
    ? [{ ...all, day: from }]
    : days.map((day) => splitDay(all, day));
}

/**
 * The names and the drawing's words of these things. A device that remembers reads all of his
 * once (W-237 A1): the things of another day are among them.
 */
async function namesOf(db: Db, owner: Owner, ids: string[]) {
  if (!remembers(db)) return askNames(db, owner, ids);
  const [items, values] = await kept(db, owner, "names", {}, () =>
    askNames(db, owner, null),
  );
  const wanted = new Set(ids);
  return [
    items.filter((x) => wanted.has(x.id)),
    values.filter((x) => wanted.has(x.itemId)),
  ] as const;
}
/** The two statements; `ids` null: all of his. */
const askNames = (db: Db, owner: Owner, ids: string[] | null) =>
  Promise.all([
    db
      .select({
        id: catalogItems.id,
        catalog: catalogItems.catalog,
        name: catalogItems.name,
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          ids ? inArray(catalogItems.id, ids) : undefined,
        ),
      ),
    db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        text: catalogValues.text,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          ids ? inArray(catalogValues.itemId, ids) : undefined,
          inArray(catalogValues.field, [...DRAWING_FIELDS]),
        ),
      ),
  ]);

/** One day's rows out of a range's: its entries and what hangs from them. */
function splitDay(all: DayRows, day: IsoDate): DayRows {
  const es = all.entries.filter((e) => e.day === day);
  const ids = new Set(es.map((e) => e.id));
  const lines = all.lines.filter((l) => ids.has(l.entryId));
  const lineIds = new Set(lines.map((l) => l.id));
  return {
    ...all,
    day,
    entries: es,
    values: all.values.filter((v) => ids.has(v.entryId)),
    lines,
    lineValues: all.lineValues.filter((v) => lineIds.has(v.lineId)),
    sets: all.sets.filter((x) => ids.has(x.entryId)),
    links: all.links.filter((x) => ids.has(x.fromId)),
    money: all.money.filter((x) => ids.has(x.entryId)),
  };
}
