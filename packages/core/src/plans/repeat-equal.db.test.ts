// «Ripeti» reads all it needs in one statement (W-280 (5), `repeat-read.ts`): held here to the path
// it had before, kept whole below for this comparison only. On random days of two users, blocchi of
// every kind live, archived, moved and deleted: the same answers, and the same rows left by a save
// and a stop.
import { and, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { NAME_MAX } from "../catalog/family";
import { liveTwin } from "../catalog/live";
import { readClock } from "../day";
import { dayMinute } from "../day/timeline";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { createTestDb } from "../db/test-db";
import {
  addDays,
  instantAt,
  isoWeekday,
  wallToDay,
  type DayClock,
  type IsoDate,
} from "../engines/time";
import { DAY_PART, DAY_PARTS, partBounds, type DayPart } from "../entries/day-part";
import { trashPlannedVerb } from "../entries/trash";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { typeOfItem } from "../kinds/catalog";
import { parseRecurrence } from "../kinds/recurrence";
import { hasLines } from "../kinds/traits";
import { wroteBy } from "../sync/list";
import { defineVerb, run, within } from "../verbs/door";
import { ownerTables, seeded, strayId } from "../verbs/property";
import type { Change, Writer } from "../verbs/writer";
import {
  blocksOn,
  blockWhen,
  entryHead,
  FROM,
  INTO,
  OF,
  PART,
  readBlocks,
  TITLE,
  type Block,
} from "./blocks";
import {
  coveredBy,
  covers,
  runningOn,
  writtenOn,
  type DayBlocksInput,
  type PlanEntry,
} from "./day-blocks";
import { clockText } from "./day-type";
import {
  namesIn,
  readRepeat,
  repeatEntryVerb,
  stopRepeatVerb,
  type Asked,
  type Repeated,
  type RepeatNow,
  type RepeatWhen,
} from "./repeat";
import { clock, days, MINUTES, NOW, plain, TODAY } from "./test-repeat-days";
import { readThing, repeatsOf as newRepeatsOf } from "./repeat-read";
import {
  keptLines,
  LOOSE,
  repeatLine,
  storedLines,
  type RepeatLine,
} from "./repeat-lines";

const DAYS = [1, 2, 3, 4, 5, 6, 7];

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());

const said = (p: Promise<unknown>) => p.catch((e: Error) => "threw " + e.name);
class Back extends Error {}
/** What `verb` answers and the rows it leaves; unless `keep`, all is then put back. */
async function ran(
  verb: { name: string },
  owner: Owner,
  input: { asked: Asked },
  id: string,
  keep: boolean,
) {
  let got: unknown;
  const go = async (on: Db) => {
    const opts = { id, changeId: input.asked.id };
    const r = await run(on, owner, verb as typeof oldStop, input, opts).catch(
      (e: Error) => ({ ok: false as const, threw: String(e.cause ?? e) }),
    );
    const { changes: _, ...tables } = await ownerTables(on, owner);
    got = { answer: r.ok ? r.value : r, tables: plain(tables) };
  };
  if (keep) await go(db);
  else
    await db
      .transaction(async (tx) => {
        await go(tx as unknown as Db);
        throw new Back();
      })
      .catch((e: unknown) => {
        if (!(e instanceof Back)) throw e;
      });
  return got as { answer: unknown; tables: Record<string, string[]> };
}

const WORLDS = 400;
it("one read answers as the six did, and a save and a stop leave the same rows, on random days", async () => {
  const r = seeded(20261226);
  const seen: Record<string, number> = {};
  const count = (k: string) => (seen[k] = (seen[k] ?? 0) + 1);
  let n = 0;
  const uuid = () => `00000000-0000-4000-9000-${String((n += 1)).padStart(12, "0")}`;
  for (let i = 0; i < WORLDS; i += 1) {
    const two = [await days(db, r, `a${i}`), await days(db, r, `b${i}`)];
    for (const { owner } of two) {
      for (const id of [...two.flatMap((x) => x.ids), strayId(r)]) {
        const at = await said(oldRead(db, owner, id, clock));
        (globalThis as any).PIN = false;
        const loose = await said(oldRead(db, owner, id, clock));
        (globalThis as any).PIN = true;
        count(JSON.stringify(loose) === JSON.stringify(at) ? "no order named: same" : "no order named: OTHER");
        expect(await said(readRepeat(db, owner, id, clock)), id).toEqual(at);
        count(at === null ? "panel: no repeat" : "panel: a repeat");
        const e = await readThing(db, owner, id, { always: true, holds: false });
        const head = await entryRow(db, owner, id);
        expect(e?.day).toBe(head?.day);
        if (!e || !head) continue;
        const was = await oldRepeatsOf(db, owner, id, head.day as IsoDate, clock);
        const now = await newRepeatsOf(db, owner, e, clock);
        const places = [
          ...MINUTES.map((minute) => ({ minute: minute % 1440 })),
          ...DAY_PARTS.map((part) => ({ part })),
        ];
        expect([now.id, places.map(now.at)]).toEqual([was.id, places.map(was.at)]);
        count(was.id ? "search: found" : "search: none");
      }
    }
    const lost: string[] = [];
    for (let k = 0; k < 6; k += 1) {
      const { owner } = r.pick(two);
      const theirs = two.find((x) => x.owner === owner)!.ids;
      const id = r.next() < 0.1 ? r.pick(two.flatMap((x) => x.ids)) : r.pick(theirs);
      const before = await Promise.all(two.map((x) => ownerTables(db, x.owner)));
      const input = {
        ...{ id, clock, at: NOW, today: r.pick([TODAY, addDays(TODAY, 1)]) },
        asked: {
          id: lost.length && r.next() < 0.15 ? r.pick(lost) : uuid(),
          lost: lost.filter(() => r.next() < 0.2),
        },
      };
      const save = {
        ...input,
        when: {
          days: r.pick([[1, 2, 3, 4, 5, 6, 7], [3], [4, 7]]),
          at: r.pick([
            { minute: 480 },
            { minute: 480 },
            { minute: 120 },
            { part: "morning" },
          ]),
        },
        amounts: r.next() < 0.5,
      };
      const block = uuid();
      const [old, now, given] =
        r.next() < 0.7
          ? ([oldRepeat, repeatEntryVerb, save] as const)
          : ([oldStop, stopRepeatVerb, input] as const);
      const was = await ran(old, owner, given, block, false);
      const is = await ran(now, owner, given, block, true);
      expect(is, JSON.stringify(given)).toEqual(was);
      const answer = was.answer as Partial<Repeated & { did: string }> | false;
      const did = Array.isArray(answer) ? "stopped" : answer && answer.did;
      count(`${now.name}: ${did || "nothing"}`);
      if (Object.values(was.tables).flat().join().includes('"into"')) count("moved into");
      const other = two.findIndex((x) => x.owner !== owner);
      expect(await ownerTables(db, two[other]!.owner)).toEqual(before[other]);
      lost.push(given.asked.id);
    }
  }
  console.log(seen);
  // each kind of answer came up: the equality is of something
  for (const k of [
    ...["panel: no repeat", "panel: a repeat", "search: found", "search: none"],
    ...["repeatEntry: made", "repeatEntry: changed", "stopRepeat: stopped"],
  ])
    expect(seen[k], k).toBeGreaterThan(9);
}, 580_000);

// --- the path before (3b48ea22: `repeat.ts`, and `repeatsOf` of `write-day.ts`), as it was ---

async function readDayEntries(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
): Promise<PlanEntry[]> {
  const rows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      itemId: entries.itemId,
      startAt: entries.startAt,
      status: entries.status,
      blockId: entries.blockId,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.day, day),
        isNull(entries.parentId),
        isNull(entries.deletedAt),
      ),
    )
    // the one line not as it was: it named no order, so of two entries alike the database chose
    // which stands for the blocco; both paths are given the new one's order here
    .orderBy(...((globalThis as any).PIN === false ? [] : [sql`"entries".ctid`]));
  return rows.map((r) => ({
    id: r.id,
    day,
    kind: r.kind,
    itemId: r.itemId,
    category: null,
    minute: r.startAt ? dayMinute(r.startAt, day, clock) : null,
    status: r.status,
    blockId: r.blockId,
  }));
}
type Place = { minute: number } | { part: DayPart };
type RepeatsOf = { id: string | null; at: (place: Place) => string | null };
async function oldRepeatsOf(
  db: Db,
  owner: Owner,
  id: string,
  day: IsoDate,
  clock: DayClock,
): Promise<RepeatsOf> {
  const none: RepeatsOf = { id: null, at: () => null };
  const blocks = await readBlocks(db, owner);
  const oneThing = (b: Block) =>
    (b.recurrence.type === "daily" || b.recurrence.type === "weekdays") &&
    (!!b.lines || (b.kind === null && b.items.length === 1));
  if (!blocks.some(oneThing)) return none;
  const dayEntries = (await readDayEntries(db, owner, day, clock)).map((v) =>
    v.id === id ? { ...v, blockId: null } : v,
  );
  const known = await foodsOf(db, owner, await categories(db, owner, dayEntries), {
    blocks,
  });
  const entry = known.find((v) => v.id === id);
  const its = entry ? blocks.filter((b) => oneThing(b) && covers(b, entry)) : [];
  if (!entry || !its.length) return none;
  const at = (place: Place) =>
    its.find(({ when: w }) =>
      "part" in place
        ? w.kind === "part" && w.part === place.part
        : w.kind === "time" && w.atMin % 1440 === place.minute,
    )?.id ?? null;
  if (entry.minute !== null) {
    const minute = entry.minute;
    let same = at({ minute: ((minute % 1440) + 1440) % 1440 });
    if (!same && its.some((b) => b.when.kind === "part")) {
      const { roleBounds } = await readClock(db, owner);
      const bounds = partBounds(clock.boundaryMin, roleBounds);
      const part = DAY_PARTS.find((p) => minute >= bounds[p][0] && minute < bounds[p][1]);
      same = part ? at({ part }) : null;
    }
    if (same) return { id: same, at };
  }
  const written = await writtenOn(db, owner, day);
  const due = blocksOn(blocks, day).flatMap(({ block }) =>
    written.has(block.id) ? [] : [block],
  );
  const stands = coveredBy(known, due, runningOn(blocks, day)).get(id);
  return { id: its.find((b) => b.id === stands)?.id ?? null, at };
}
async function foodsOf(
  db: Db,
  owner: Owner,
  dayEntries: PlanEntry[],
  { blocks }: Pick<DayBlocksInput, "blocks">,
): Promise<PlanEntry[]> {
  const kinds = new Set(blocks.flatMap((b) => (b.lines ? [b.kind] : [])));
  if (kinds.size === 0) return dayEntries;
  const ids = dayEntries.flatMap((v) =>
    kinds.has(v.kind) && !(v.blockId && runningOn(blocks, v.day).has(v.blockId))
      ? [v.id]
      : [],
  );
  if (ids.length === 0) return dayEntries;
  const rows = await db
    .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
    .from(entryLines)
    .where(and(ownedBy(entryLines, owner), inArray(entryLines.entryId, ids)));
  const foods = (id: string) =>
    rows.flatMap((r) => (r.entryId === id && r.itemId ? [r.itemId] : []));
  return dayEntries.map((v) => (ids.includes(v.id) ? { ...v, foods: foods(v.id) } : v));
}
async function categories(
  db: Db,
  owner: Owner,
  dayEntries: readonly PlanEntry[],
): Promise<PlanEntry[]> {
  if (dayEntries.length === 0) return [];
  const rows = await db
    .select({ entryId: entryValues.entryId, text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, owner),
        eq(entryValues.field, "category"),
        isNotNull(entryValues.text),
        inArray(
          entryValues.entryId,
          dayEntries.map((v) => v.id),
        ),
      ),
    );
  const of = new Map(rows.map((r) => [r.entryId, r.text]));
  return dayEntries.map((v) => ({ ...v, category: of.get(v.id) ?? null }));
}
type What = {
  names: string[];
  area: string;
  kind: string | null;
  of: string | null;
  values: Record<string, string>;
  lines: RepeatLine[];
};

const registry = kindRegistry();
const NOT_KEPT = new Set(["roleSource"]);
async function entryRow(db: Db, owner: Owner, id: string) {
  const e = await entryHead(db, owner, id);
  return e?.parentId === null ? e : undefined;
}
type EntryRow = NonNullable<Awaited<ReturnType<typeof entryRow>>>;
async function linesOf(db: Db, owner: Owner, id: string): Promise<RepeatLine[]> {
  const rows = await db
    .select({
      line: entryLines,
      field: entryLineValues.field,
      num: entryLineValues.num,
      source: entryLineValues.source,
    })
    .from(entryLines)
    .leftJoin(
      entryLineValues,
      and(ownedBy(entryLineValues, owner), eq(entryLineValues.lineId, entryLines.id)),
    )
    .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)))
    .orderBy(entryLines.position);
  const lines = new Map<string, Parameters<typeof repeatLine>[0]>();
  for (const { line, field, num, source } of rows) {
    const { itemId, productId, formatId, name, quantity, unit } = line;
    const l = lines.get(line.id) ?? {
      ...{ itemId, productId, formatId, name, quantity, unit },
      values: {},
    };
    if (field !== null) l.values[field] = String(num);
    if (field !== null && source !== null) l.sources = { ...l.sources, [field]: source };
    lines.set(line.id, l);
  }
  return [...lines.values()].map(repeatLine);
}
async function whatOf(
  db: Db,
  owner: Owner,
  id: string,
  e: EntryRow,
): Promise<What | null> {
  if (!registry.has(e.kind)) return null;
  const kind = registry.get(e.kind);
  if (!hasLines(kind)) {
    const t = e.catalog ? typeOfItem(e.catalog) : undefined;
    return e.itemId && t?.savedFrom?.kind === e.kind && t.savedFrom.parts === "children"
      ? {
          names: [e.name ?? kind.name ?? ""],
          area: t.area,
          kind: null,
          of: e.itemId,
          values: {},
          lines: [],
        }
      : null;
  }
  const [lines, rows] = await Promise.all([
    linesOf(db, owner, id),
    db
      .select({
        field: entryValues.field,
        num: entryValues.num,
        text: entryValues.text,
        bool: entryValues.bool,
      })
      .from(entryValues)
      .where(and(ownedBy(entryValues, owner), eq(entryValues.entryId, id))),
  ]);
  if (!lines.some((l) => Number(l.quantity) > 0)) return null;
  const known = new Set(kind.fields.map((f) => f.key));
  const values: Record<string, string> = {};
  for (const r of rows) {
    const v =
      r.num !== null
        ? String(Number(r.num))
        : (r.text ?? (r.bool === null ? null : String(r.bool)));
    if (v !== null && known.has(r.field) && !NOT_KEPT.has(r.field)) values[r.field] = v;
  }
  return {
    names:
      values["label"] || e.name
        ? [values["label"] || e.name!]
        : lines.map((l) => l.name).filter(Boolean),
    area: "Cibo",
    kind: e.kind,
    of: e.itemId,
    values,
    lines,
  };
}
async function writeWhat(w: Writer, blockId: string, what: What) {
  await w.drop(catalogParts, eq(catalogParts.itemId, blockId));
  await w.drop(
    catalogValues,
    and(
      eq(catalogValues.itemId, blockId),
      inArray(catalogValues.field, ["kind", "defaults", OF]),
    )!,
  );
  if (what.kind === null) {
    await w.add(catalogParts, [{ itemId: blockId, position: 0, partItemId: what.of! }]);
    return;
  }
  const { parts, loose } = storedLines(what.lines);
  await w.add(
    catalogParts,
    parts.map((p) => ({ itemId: blockId, ...p })),
  );
  await w.add(catalogValues, [
    { itemId: blockId, field: "kind", text: what.kind },
    {
      itemId: blockId,
      field: "defaults",
      text: JSON.stringify({
        ...what.values,
        ...(loose.length ? { [LOOSE]: loose } : {}),
      }),
    },
    ...(what.of ? [{ itemId: blockId, field: OF, refItemId: what.of }] : []),
  ]);
}

const WHEN_FIELDS = ["when", "at", PART, "anchor", "offsetMin", "recurrence", FROM, INTO];
async function writeWhen(
  w: Writer,
  blockId: string,
  { days, at }: RepeatWhen,
  from: string,
) {
  const set = DAYS.filter((d) => days.includes(d));
  await w.drop(
    catalogValues,
    and(eq(catalogValues.itemId, blockId), inArray(catalogValues.field, WHEN_FIELDS))!,
  );
  const text = (field: string, value: string) => ({
    itemId: blockId,
    field,
    text: value,
  });
  await w.add(catalogValues, [
    text(
      "recurrence",
      JSON.stringify(
        set.length === 7 ? { type: "daily" } : { type: "weekdays", days: set },
      ),
    ),
    text(FROM, from),
    ...("part" in at
      ? [text(PART, at.part)]
      : [text("when", "time"), text("at", clockText(at.minute))]),
  ]);
}
async function freeName(w: Writer, names: readonly string[]) {
  const title = namesIn(names, NAME_MAX);
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? "" : " " + n;
    const name = namesIn(names, NAME_MAX - end.length) + end;
    if (!(await liveTwin(w.db, w.owner, "block", name)))
      return { name, title: n === 1 ? null : title };
  }
}
async function blockRow(db: Db, owner: Owner, id: string) {
  const [row] = await db
    .select({ name: catalogItems.name, archivedAt: catalogItems.archivedAt })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, "block"),
        isNull(catalogItems.deletedAt),
      ),
    );
  if (!row) return null;
  const rows = await db
    .select({
      field: catalogValues.field,
      text: catalogValues.text,
      ref: catalogValues.refItemId,
    })
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, id)));
  const values = Object.fromEntries(
    rows.map((r) => [r.field, r.text ?? r.ref ?? undefined]),
  );
  const recurrence = parseRecurrence(values["recurrence"]);
  return recurrence?.type === "inCycle"
    ? null
    : { ...row, live: row.archivedAt === null, values, recurrence };
}
const stillPlanned = (blockId: string, today: string) =>
  and(
    eq(entries.blockId, blockId),
    eq(entries.source, "template"),
    eq(entries.status, "planned"),
    gte(entries.day, today),
    isNull(entries.deletedAt),
  )!;
async function moveRows(
  w: Writer,
  blockId: string,
  today: string,
  { days, at }: RepeatWhen,
  clock: DayClock,
  now: Date,
) {
  const planned = await w.db
    .select({ id: entries.id, day: entries.day })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)))
    .for("update");
  const stays = (r: { day: string }) => days.includes(isoWeekday(r.day as IsoDate));
  const off = planned.filter((r) => !stays(r));
  await within(w, trashPlannedVerb, { ids: off.map((r) => r.id), at: now });
  for (const { id, day } of planned.filter(stays)) {
    await w.drop(
      entryValues,
      and(eq(entryValues.entryId, id), eq(entryValues.field, DAY_PART))!,
    );
    if ("part" in at)
      await w.add(entryValues, [{ entryId: id, field: DAY_PART, text: at.part }]);
    const minute = "part" in at ? null : wallToDay(at.minute, clock.boundaryMin);
    await w.change(entries, eq(entries.id, id), {
      startAt: minute === null ? null : instantAt(day as IsoDate, minute, clock),
      endAt: null,
    });
  }
}
async function found(
  w: Writer,
  p: { id: string; clock: DayClock; asked?: Asked | undefined },
) {
  await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, p.id)))
    .for("update");
  const e = await entryRow(w.db, w.owner, p.id);
  if (!e) return null;
  const { asked: ask } = p;
  const lost = ask ? await wroteBy(w.db, w.owner, [...ask.lost, ask.id]) : [];
  return {
    ...{ e, ...(await itsBlock(w.db, w.owner, p.id, e, p.clock)) },
    before: lost.flatMap((l) => l.rows),
    done: lost.some((l) => l.id === ask?.id),
  };
}
async function standing(db: Db, owner: Owner, id: string) {
  const seen = new Set<string>();
  let at = { blockId: id, old: await blockRow(db, owner, id) };
  for (;;) {
    seen.add(at.blockId);
    const into = at.old?.live ? undefined : at.old?.values[INTO];
    const old = into && !seen.has(into) ? await blockRow(db, owner, into) : null;
    if (!into || !old) return at;
    at = { blockId: into, old };
  }
}
async function itsBlock(db: Db, owner: Owner, id: string, e: EntryRow, clock: DayClock) {
  const its = e.blockId ? await standing(db, owner, e.blockId) : null;
  if (its && (its.old?.live || its.blockId !== e.blockId)) return { ...its, same: null };
  const own = its?.old ?? null;
  const same = await oldRepeatsOf(db, owner, id, e.day as IsoDate, clock);
  return same.id
    ? { blockId: same.id, old: await blockRow(db, owner, same.id), same }
    : { blockId: e.blockId, old: own, same };
}
async function link(w: Writer, id: string, e: EntryRow, blockId: string) {
  if (
    e.blockId !== blockId &&
    !(await writtenOn(w.db, w.owner, e.day as IsoDate)).has(blockId)
  )
    await w.change(entries, eq(entries.id, id), { blockId });
}
async function end(w: Writer, blockId: string, today: string, at: Date) {
  await w.change(catalogItems, eq(catalogItems.id, blockId), { archivedAt: at });
  const rows = await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)));
  await within(w, trashPlannedVerb, { ids: rows.map((r) => r.id), at });
}
async function moveInto(
  w: Writer,
  blockId: string,
  into: string,
  today: string,
  at: Date,
) {
  const rows = await w.db
    .select({ id: entries.id, day: entries.day })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)));
  for (const { id, day } of rows)
    if (!(await writtenOn(w.db, w.owner, day as IsoDate)).has(into))
      await w.change(entries, eq(entries.id, id), { blockId: into });
  await end(w, blockId, today, at);
  await w.add(catalogValues, [{ itemId: blockId, field: INTO, text: into }]);
}

const daysOf = (b: { recurrence: ReturnType<typeof parseRecurrence> }) =>
  b.recurrence?.type === "weekdays" ? b.recurrence.days : DAYS;

const madeOne = (rows: readonly Change[]) =>
  rows.some((c) => c.table === "catalog_items" && !c.before.length);

const oldRepeat = defineVerb({
  name: "repeatEntry",
  input: repeatEntryVerb.input,
  write: async (w, p, given): Promise<Repeated> => {
    const it = await found(w, p);
    if (!it) return { ok: false, refused: "gone" };
    const { e, before } = it;
    let { blockId: its, old } = it;
    const today = p.today as IsoDate;
    let when = p.when;
    if (!it.done) {
      const same =
        it.same ?? (await oldRepeatsOf(w.db, w.owner, p.id, e.day as IsoDate, p.clock));
      const there = same.at(p.when.at);
      if (there && there !== its) {
        if (its && old?.live) await moveInto(w, its, there, today, p.at);
        its = there;
        old = await blockRow(w.db, w.owner, there);
        const both = [...when.days, ...(old ? daysOf(old) : [])];
        when = { ...when, days: DAYS.filter((d) => both.includes(d)) };
      }
    }
    if (its && old) {
      const did = madeOne(before) ? "made" : "changed";
      const said = { ok: true, did, blockId: its, name: old.name, before } as const;
      if (it.done) return { ...said, days: daysOf(old) };
      if (p.amounts || !old.live) {
        const what = await whatOf(w.db, w.owner, p.id, e);
        if (!what) return { ok: false, refused: "cannot" };
        await writeWhat(w, its, what);
      }
      if (!old.live)
        await w.change(catalogItems, eq(catalogItems.id, its), { archivedAt: null });
      await writeWhen(w, its, when, addDays(today, 1));
      await moveRows(w, its, today, when, p.clock, p.at);
      await link(w, p.id, e, its);
      return { ...said, days: when.days };
    }
    if (it.done) return { ok: false, refused: "gone" };
    const what = await whatOf(w.db, w.owner, p.id, e);
    if (!what) return { ok: false, refused: "cannot" };
    const { name, title } = await freeName(w, what.names);
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "block", name },
    ]);
    const blockId = row!.id;
    await w.add(catalogValues, [
      { itemId: blockId, field: "area", text: what.area },
      ...(title ? [{ itemId: blockId, field: TITLE, text: title }] : []),
    ]);
    await writeWhat(w, blockId, what);
    await writeWhen(
      w,
      blockId,
      p.when,
      addDays(e.day > today ? (e.day as IsoDate) : today, 1),
    );
    await link(w, p.id, e, blockId);
    return { ok: true, did: "made", blockId, name, days: when.days, before };
  },
});

const oldStop = defineVerb({
  name: "stopRepeat",
  input: stopRepeatVerb.input,
  write: async (w, p): Promise<Change[] | false> => {
    const { today, at } = p;
    const it = await found(w, p);
    if (it?.done) return it.before;
    if (!it?.blockId || !it.old?.live) return false;
    await link(w, p.id, it.e, it.blockId);
    await end(w, it.blockId, today, at);
    return it.before;
  },
});

async function oldRead(
  db: Db,
  owner: Owner,
  id: string,
  clock: DayClock,
): Promise<RepeatNow | null> {
  const e = await entryRow(db, owner, id);
  if (!e) return null;
  const { blockId, old: b } = await itsBlock(db, owner, id, e, clock);
  if (!blockId || !b?.live) return null;
  const when = blockWhen(b.values);
  return {
    days: daysOf(b),
    at:
      when.kind === "time"
        ? { minute: when.atMin % 1440 }
        : when.kind === "part"
          ? { part: when.part }
          : null,
    differs: b.values["kind"]
      ? await changed(db, owner, blockId, b.values["defaults"], id)
      : false,
  };
}
async function changed(
  db: Db,
  owner: Owner,
  blockId: string,
  stored: string | undefined,
  id: string,
): Promise<boolean> {
  const defaults = JSON.parse(stored ?? "{}") as Record<string, unknown>;
  const [parts, lines, servings] = await Promise.all([
    db
      .select({
        position: catalogParts.position,
        partItemId: catalogParts.partItemId,
        quantity: catalogParts.quantity,
        unit: catalogParts.unit,
        defaults: catalogParts.defaults,
      })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, blockId))),
    linesOf(db, owner, id),
    db
      .select({ num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, "servings"),
        ),
      ),
  ]);
  const kept = keptLines(parts, defaults);
  if (!kept) return false;
  const said = (ls: readonly RepeatLine[], n: unknown) =>
    JSON.stringify([
      Number(n ?? 1),
      ls
        .filter((l) => Number(l.quantity) > 0)
        .map((l) => [l.itemId ?? l.name, Number(l.quantity)]),
    ]);
  return said(kept, defaults["servings"]) !== said(lines, servings[0]?.num);
}
