/**
 * core/catalog/keep-past.ts — no change of a food moves a number a past day showed (MOD-11, W-286,
 * Q-691 (a)). A line's label is its own snapshot (ADR-0007), but its kinds, micros, compounds, water and
 * group are read from its food on each view (`lineEstimates`). What each line reads before a write is
 * compared with what it would read after, and what would move is written on the line
 * (`food/kept-line.ts`); nothing is copied where nothing moves. In the write's own transaction, so its
 * «Annulla» takes it off again. Only a line eaten keeps anything: one planned is of its food as it is,
 * until its tick. Its doors:
 * - `keepPast`, a join: a line that would say something else says all of it itself from then on, so
 *   nothing of the other food is ever filled in; `keepJoined`, the same for one that read them itself;
 * - `keepSaid`, a food or a marca changed, made, archived, given back, deleted: a line keeps the
 *   values that move, and still reads the others there: one that was missing is filled in;
 *   `keepLater`, the same for a verb that read them in its own read (`past-read.ts`);
 * - `keepDrift`, a line written, and `keepStatus`, one ticked: a food whose marche differ reads their
 *   mean by use (ADR-0068), which moves by eating one of them or by time alone, with no write to hold
 *   it: kept from the start;
 * - `keepUndone`, an «Annulla» (`verbs/writer.ts` `revert`): what a later change left unwritten, as this
 *   one's rows held it already, is written as they go; `undoing`, the same by its one read and one write.
 */
import { and, eq, isNotNull, notInArray, sql } from "drizzle-orm";
import { entryLines, entryLineValues } from "../db/schema";
import type { Asked } from "../db/together";
import { Stale } from "../db/whole";
import type { IsoDate } from "../engines/time";
import { ESTIMATE_FIELDS } from "../food/catalog";
import { EDIBLE_FIELD } from "../food/edible";
import { isKept, KEPT, READ_BY, saysAll } from "../food/kept-line";
import { ownedBy } from "../identity/owner";
import { levelOf } from "../kinds/traits";
import type { Change, Writer } from "../verbs/writer";
import {
  asPast,
  driftOf,
  idsIn,
  keptRow,
  pastAsked,
  pastOf,
  pastOfLines,
  pastTicked,
  pastToBe,
  pastUndone,
  readersOf,
  readPast,
  written,
  type Line,
  type Past,
  type Readers,
  type Said,
} from "./past-read";

// for a join's own read (`merge.ts`): taken from `past-read.ts` there, that one would run before the
// fields it is made of (`food/catalog.ts`, which comes back to it) and hold none of them
export { asPast, pastAsked, pastOf };

/** Rows a statement adds at once: five values a row, and PGlite takes 32.767 in one (Postgres 65.535). */
const AT_ONCE = 5_000;

/** Whether writing these fields of a food or a marca may move what its lines read. */
export const isRead = (fields: readonly string[]): boolean =>
  fields.some((f) => ESTIMATE_FIELDS.includes(f));

/** Whether a line may read a thing of this catalog: an ingrediente, or a marca (`readFrom`). */
export const isReadFrom = (catalog: string) => [0, 1].includes(levelOf(catalog) ?? -1);

/** The foods whose lines read this thing: an ingrediente its own, a marca its ingrediente's. */
export const readFrom = (i: {
  id: string;
  catalog: string;
  parentId: string | null;
}): string[] => {
  const level = levelOf(i.catalog);
  if (level === 0) return [i.id];
  return level === 1 && i.parentId ? [i.parentId] : [];
};

const withoutKept = (values: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(values).filter(([f]) => !isKept(f)));

const same = (a: Said, b: Said, unit: string) =>
  JSON.stringify(a.get(unit)) === JSON.stringify(b.get(unit));

/** The rows of what `said` holds and one of `is` would not say the same: what moves, no other. */
const moving = (said: Said, is: readonly Said[]): Record<string, string> =>
  Object.assign(
    {},
    ...[...said].flatMap(([unit, rows]) =>
      is.every((x) => same(said, x, unit)) ? [] : [rows],
    ),
  );

/**
 * The rows a line writes to say itself what may move, over what it says already: `said` of what it
 * read before a change (none: it is written now), a value filled in now as those it had. First what
 * its food is read by, then what still moves read so.
 */
function rowsOver(l: Line, said: Said | null, is: Readers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const by of [true, false]) {
    const at = { ...l, values: { ...l.values, ...out } };
    const now = is.now(at);
    const all = [...now, ...(said ?? [])].filter(
      ([u]) => READ_BY.includes(u as never) === by,
    );
    Object.assign(out, moving(new Map(all), [now, ...is.later.map((x) => x(at))]));
  }
  return Object.fromEntries(
    Object.entries(out).filter(([f]) => l.values[f] === undefined),
  );
}

type LineRows = readonly (readonly [string, Record<string, string>])[];
const rowsOf = (of: LineRows) =>
  of.flatMap(([lineId, put]) =>
    Object.entries(put).map(([field, num]) => ({ lineId, field, num })),
  );

async function addRows(w: Writer, of: LineRows) {
  const rows = rowsOf(of);
  for (let i = 0; i < rows.length; i += AT_ONCE)
    await w.add(entryLineValues, rows.slice(i, i + AT_ONCE));
}

/** `addRows` with the verb's writes that wait, unless they are more than a statement takes. */
async function addRowsLater(w: Writer, of: LineRows) {
  const rows = rowsOf(of);
  if (rows.length > AT_ONCE) await addRows(w, of);
  else await w.addLater(entryLineValues, rows);
}

/** What each of these lines writes to say what it said, `is` what they read after a change. */
const held = (past: Past, then: Past) => {
  const [was, is] = [readersOf(past).now, readersOf(then)];
  return past.lines
    .filter((l) => !saysAll(l.values))
    .map((l) => [l.id, rowsOver(l, was(l), is)] as const);
};

/** What the lines read after a change: worked out from its rows, or read again, as the test asks to compare. */
type Way = "worked out" | "read again";

/**
 * `change`, which may move what the lines eaten of `foods` say. `join`: they go to another food or
 * marca, and a line that would say anything else says all of it from now on. The owner's lock first:
 * of two changes at once the second reads what the first kept, and adds no row twice.
 */
async function keep<T>(
  w: Writer,
  foods: readonly string[],
  today: IsoDate | null,
  change: () => Promise<T>,
  { join = false, way = "worked out" }: { join?: boolean; way?: Way } = {},
): Promise<T> {
  if (foods.length === 0) return change();
  const read = await w.underLock({ past: pastAsked(w, pastOf(w, foods, today)) });
  const past = asPast(read.past[0]!.past);
  const lines = past.lines.filter((l) => !saysAll(l.values));
  if (lines.length === 0) return change();
  const from = w.changes.length;
  const done = await change();
  await w.send();
  const ids = lines.map((l) => l.id);
  const then =
    (way === "worked out" ? written(past, w.changes.slice(from)) : null) ??
    (await readPast(w, pastOfLines(w, ids, today)));
  if (!join) {
    await addRows(w, held(past, then));
    return done;
  }
  await addRows(w, joined(lines, past, then));
  return done;
}

/** What each of these lines writes once its food or marca is another's: nothing, what moves, or all. */
function joined(lines: readonly Line[], past: Past, then: Past): LineRows {
  const [was, is] = [readersOf(past).now, readersOf(then)];
  const now = new Map(then.lines.map((l) => [l.id, l]));
  return lines.map((l) => {
    const to = now.get(l.id);
    // its tick taken off, or the line, by a command that came between
    if (!to) throw new Stale("joined: a line is no more eaten");
    // what the other food says, whatever the line keeps itself already
    const [said, other] = [was(l), is.now({ ...to, values: withoutKept(to.values) })];
    const units = [...said.keys(), ...other.keys()].filter((u) => u !== EDIBLE_FIELD);
    if (units.every((u) => same(said, other, u)))
      return [l.id, rowsOver(to, null, is)] as const;
    const { [KEPT + "." + EDIBLE_FIELD]: _, ...all } = Object.assign(
      {},
      ...said.values(),
    );
    const put = Object.entries({ [KEPT]: "1", ...all } as Record<string, string>);
    return [
      l.id,
      Object.fromEntries(put.filter(([f]) => l.values[f] === undefined)),
    ] as const;
  });
}

/**
 * `keepPast` for a join that read all it asks in one read (`merge.ts`), and worked out what its lines
 * read after it: the rows they keep go with its writes (`addLater`).
 */
export const keepJoined = (w: Writer, past: Past, then: Past) =>
  addRowsLater(
    w,
    joined(
      past.lines.filter((l) => !saysAll(l.values)),
      past,
      then,
    ),
  );

/** `join`, which moves the lines of `foods` to another food or marca, or changes what these say. */
export const keepPast = <T>(
  w: Writer,
  foods: readonly string[],
  today: IsoDate,
  join: () => Promise<T>,
): Promise<T> => keep(w, foods, today, join, { join: true });

/** `change` of `foods` (`readFrom`), or of a marca of theirs: what was eaten of them says what it said. */
export const keepSaid = <T>(
  w: Writer,
  foods: readonly string[],
  change: () => Promise<T>,
  way?: Way,
): Promise<T> => keep(w, foods, null, change, way ? { way } : {});

/**
 * `keepSaid` for a verb that read what was eaten in a read of its own (`pastOf`, `Writer.underLock`),
 * before its writes: `rows`, what these write of the food, as a change says them. The rows the lines
 * keep go with them (`addLater`).
 */
export async function keepLater(w: Writer, past: Past, rows: readonly Change[]) {
  const then = written(past, rows);
  if (!then) throw new Error("keepLater: rows only the database can judge, use keepSaid");
  await addRowsLater(w, held(past, then));
}

/**
 * The foods whose lines move with no write on them: two marche that differ on a value, so their mean is
 * by use; or an archived one with a marca, whole only while a pasto holds it.
 */
export async function drifting(w: Writer): Promise<string[]> {
  return (await driftOf(w)).map((r) => r.id);
}

type LineToBe = Pick<Line, "itemId" | "productId">;
type Written = LineToBe & { per100: Readonly<Record<string, string>> };
/** The entry there already some lines go on; `off`, the line of it one takes the place of; `anew`: it is
 *  to be done that day with these lines alone. */
export type OnEntry = { entry: string; off?: LineToBe; anew?: string };

const ofFood = (lines: readonly Written[]) =>
  lines.filter((l) => l.itemId !== null && !saysAll(l.per100));
/**
 * What `keepDrift` looks at, to be asked with a verb's own read under the lock: a food archived, or a
 * marca of it made, meanwhile would leave what neither order does. None for lines of no food.
 */
export function driftAsked(w: Writer, lines: readonly Written[], on?: OnEntry) {
  const ask = ofFood(lines);
  return { ...(ask.length > 0 && { drift: pastAsked(w, pastToBe(w, ask, on)) }) };
}

/**
 * What each line about to be written keeps of its food from the start (`keepDrift`, above): the rows
 * beside its snapshot, by the line's place. Their uses count as if they were written. `read`: what the
 * verb read of them (`driftAsked`); else one read here.
 */
export async function keepDrift(
  w: Writer,
  lines: readonly Written[],
  on?: OnEntry,
  read?: { drift?: { past: Past }[] },
): Promise<Record<string, string>[]> {
  if (ofFood(lines).length === 0) return lines.map(() => ({}));
  const { drift: got } = read ?? (await w.underLock(driftAsked(w, lines, on)));
  const past = asPast(got![0]!.past);
  const drift = new Set(past.drift);
  if (drift.size === 0) return lines.map(() => ({}));
  const uses = (l: LineToBe | undefined, id: string, food: string | null) =>
    past.counts && l?.productId === id && l.itemId === food ? 1 : 0;
  const things = past.things.map((t) => ({
    ...t,
    uses: lines.reduce(
      (n, l) => n + uses(l, t.id, t.parentId),
      t.uses - uses(on?.off, t.id, t.parentId),
    ),
  }));
  const is = readersOf({ things });
  return lines.map((l) =>
    l.itemId !== null && drift.has(l.itemId) && !saysAll(l.per100)
      ? rowsOver({ ...l, id: "", values: { ...l.per100 } }, null, is)
      : {},
  );
}

/** What `keepStatus` looks at of an entry to be done: its lines of a food that drifts; else whether one kept a row. */
type Tick = { past: Past | null; kept: boolean };
/** The same, to be asked with a verb's own read under the lock (`Writer.underLock`). */
export const tickAsked = (w: Writer, id: string, is: string) =>
  w.db
    .select({
      past: is === "done" ? pastTicked(w, id) : sql<Past | null>`null`,
      kept: sql<boolean>`${is === "done" ? sql`false` : sql`exists (select 1 from ${entryLineValues} where ${ownedBy(entryLineValues, w.owner)} and ${keptOn(w, id)})`}`,
    })
    .from(sql`(select 1) as "one"`);
/** Whether a status moved is a tick, or one taken off. */
export const isTick = (was: string, is: string) => (was === "done") !== (is === "done");

/** The rows the lines of this entry keep (a line of no food is its own, whatever its entry). */
const keptOn = (w: Writer, id: string) =>
  and(
    sql`${entryLineValues.lineId} in (select ${entryLines.id} from ${entryLines} where ${and(
      ownedBy(entryLines, w.owner),
      eq(entryLines.entryId, id),
      isNotNull(entryLines.itemId),
    )})`,
    keptRow(),
  )!;

/**
 * An entry's status moved: done, its lines keep the mean they would drift from; no more done, they are
 * of their foods again. Before its own write or after it: its lines count as uses once it is done.
 * `read`: what the verb read of it (`tickAsked`), else read here. Its rows wait for the verb's other writes;
 * those it takes off go at once: before the others wait.
 */
export async function keepStatus(
  w: Writer,
  id: string,
  was: string,
  is: string,
  read?: Tick,
) {
  if (!isTick(was, is)) return;
  const it = read ?? (await w.underLock({ tick: tickAsked(w, id, is) })).tick[0]!;
  if (is !== "done") {
    // sent now: the guard of what a verb deletes reads `drop` alone (`verbs/deletes.test.ts`)
    if (it.kept) await w.dropLater(entryLineValues, keptOn(w, id));
    return;
  }
  const past = asPast(it.past!);
  const by = readersOf(past);
  const rows = past.lines
    .filter((l) => !saysAll(l.values))
    .map((l) => [l.id, rowsOver(l, null, by)] as const);
  await addRowsLater(w, rows);
}

type KeptRow = { lineId: string; field: string };

/**
 * The lines these changes wrote on: `held`, those they wrote only what they keep on; `leaving`, those
 * they put on another food or marca, and wrote the numbers of: each with what it keeps by their rows.
 */
function touched(changes: readonly Change[]) {
  const [held, own] = [new Set<string>(), new Set<string>()];
  const named = new Map<string, string[]>();
  for (const c of changes)
    if (c.table === "entry_line_values")
      for (const [rows, there] of [
        [c.after, true],
        [c.before, false],
      ] as const)
        for (const { lineId, field } of rows as KeptRow[])
          if (!isKept(field)) own.add(lineId);
          else if (there) {
            held.add(lineId);
            named.set(lineId, [...(named.get(lineId) ?? []), field]);
          }
  const leaving = new Map<string, string[]>();
  for (const c of changes) {
    if (c.table !== "entry_lines") continue;
    const was = new Map((c.before as Line[]).map((l) => [l.id, l]));
    for (const { id, itemId, productId } of c.after as Line[]) {
      const l = was.get(id);
      if (l && own.has(id) && (l.itemId !== itemId || l.productId !== productId))
        leaving.set(id, named.get(id) ?? []);
    }
  }
  return { held: [...held].filter((id) => !own.has(id)), leaving };
}

/** What each line eaten before an «Annulla» and after it writes, to say what it said. */
function saidStill(past: Past, then: Past): LineRows {
  const read = readersOf(past).now;
  const was = new Map(past.lines.map((l) => [l.id, l]));
  // what moves by this undo alone: it is no write of the lines, that keeps a mean from the start
  const is = { ...readersOf(then), later: [] };
  return then.lines
    .filter((l) => was.has(l.id) && !saysAll(l.values))
    .map((l) => [l.id, rowsOver(l, read(was.get(l.id)!), is)] as const);
}

/**
 * Before an «Annulla» of `changes` writes; what it answers, once it has. A line eaten before them keeps
 * what they wrote on it alone: a later change that found those rows there added none of its own, so with
 * them gone the line would follow that one. It says again what it said, written where its foods do not.
 * A line whose own numbers they wrote (made, or put on another marca) is no past one: put back, it lets
 * go of what it kept of the food it leaves. One eaten since them has none of their rows, and goes back
 * with its food (ADR-0068).
 */
export async function keepUndone(
  w: Writer,
  changes: readonly Change[],
): Promise<() => Promise<void>> {
  const { held, leaving } = touched(changes);
  for (const [id, theirs] of leaving)
    await w.drop(
      entryLineValues,
      and(
        eq(entryLineValues.lineId, id),
        keptRow(),
        theirs.length > 0 ? notInArray(entryLineValues.field, theirs) : undefined,
      )!,
    );
  if (held.length === 0) return async () => {};
  const past = await readPast(w, pastOfLines(w, held));
  if (past.lines.length === 0) return async () => {};
  const from = w.changes.length;
  return async () => {
    const then =
      written(past, w.changes.slice(from)) ?? (await readPast(w, pastOfLines(w, held)));
    await addRows(w, saidStill(past, then));
  };
}

/** `keepUndone` for an «Annulla» of one read and one write (`verbs/revert.ts` `revertAtOnce`). */
export type Undoing = {
  /** What it looks at, for the undo's own read under the lock. */
  asked: Record<string, Asked>;
  /** From that read: the rows that go with those the undo deletes. */
  letGo: (read: Record<string, unknown[]>) => KeptRow[];
  /**
   * The rows the lines keep, with the undo's writes, all of them waiting: `rows`, what these write.
   * Where only the database can judge what is read after them (`written`), they are sent first.
   */
  keep: (read: Record<string, unknown[]>, rows: readonly Change[]) => Promise<void>;
};

export function undoing(w: Writer, changes: readonly Change[]): Undoing {
  const { held, leaving } = touched(changes);
  const kept = () =>
    w.db
      .select({ lineId: entryLineValues.lineId, field: entryLineValues.field })
      .from(entryLineValues)
      .where(
        and(
          ownedBy(entryLineValues, w.owner),
          sql`${entryLineValues.lineId} in ${idsIn([...leaving.keys()])}`,
          keptRow(),
        ),
      );
  return {
    asked: {
      ...(leaving.size > 0 && { kept: kept() }),
      ...(held.length > 0 && { past: pastAsked(w, pastUndone(w, held, changes)) }),
    },
    letGo: (read) =>
      ((read["kept"] ?? []) as KeptRow[]).filter(
        (r) => !leaving.get(r.lineId)!.includes(r.field),
      ),
    keep: async (read, rows) => {
      const [got] = (read["past"] ?? []) as { past: Past }[];
      if (!got) return;
      const past = asPast(got.past);
      if (past.lines.length === 0) return;
      const then = written(past, rows);
      if (then) return addRowsLater(w, saidStill(past, then));
      await w.send();
      await addRows(w, saidStill(past, await readPast(w, pastOfLines(w, held))));
    },
  };
}
