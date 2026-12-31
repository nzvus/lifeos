/**
 * core/catalog/keep-past.ts — no change of a food moves a number a past day showed (MOD-11, W-286,
 * Q-691 (a)). A line's label is its own snapshot (ADR-0007), but its kinds, micros, compounds, water and
 * group are read from its food on each view (`lineEstimates`). What each line reads before a write is
 * compared with what it would read after, and what would move is written on the line
 * (`food/kept-line.ts`); nothing is copied where nothing moves. In the write's own transaction, so its
 * «Annulla» takes it off again. Only a line eaten keeps anything: one planned is of its food as it is,
 * until its tick. Its doors:
 * - `keepPast`, a join: a line that would say something else says all of it itself from then on, so
 *   nothing of the other food is ever filled in;
 * - `keepSaid`, a food or a marca changed, made, archived, given back, deleted: a line keeps the
 *   values that move, and still reads the others there: one that was missing is filled in;
 * - `keepDrift`, a line written, and `keepStatus`, one ticked: a food whose marche differ reads their
 *   mean by use (ADR-0068), which moves by eating one of them or by time alone, with no write to hold
 *   it: kept from the start;
 * - `keepUndone`, an «Annulla» (`verbs/writer.ts` `revert`): what a later change left unwritten, as this
 *   one's rows held it already, is written as they go.
 */
import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
} from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import {
  estimatesFrom,
  ESTIMATE_FIELDS,
  LINE_ENTRY,
  OVER_BRANDS,
  USED_IN,
} from "../food/catalog";
import { USE_DAYS } from "../food/choices";
import { COMPOUND_FIELDS } from "../food/compounds";
import { EDIBLE_FIELD, edibleShare } from "../food/edible";
import { isKept, KEPT, keptRows, READ_BY, saysAll } from "../food/kept-line";
import { FIBRE_TYPES, KIND_FIELDS, lineEstimates } from "../food/kinds";
import { MICRO_FIELDS } from "../food/micros";
import { hasLinePreps, NAME_FIELD, PREP_PREFIX } from "../food/states";
import { WATER_FIELD } from "../food/water";
import { ownedBy } from "../identity/owner";
import { levelOf } from "../kinds/traits";
import { lockOwner } from "../sync/list";
import type { Change, Writer } from "../verbs/writer";

/** What a line says of its food: numbers per 100 g, and texts. */
const NUMBERS = [...KIND_FIELDS, ...MICRO_FIELDS, ...COMPOUND_FIELDS, WATER_FIELD];
const TEXTS = ["group", FIBRE_TYPES];
/** Rows a statement adds at once: five values a row, and PGlite takes 32.767 in one (Postgres 65.535). */
const AT_ONCE = 5_000;

type Line = {
  id: string;
  itemId: string | null;
  productId: string | null;
  values: Record<string, string>;
};

const unique = (ids: readonly (string | null)[]) => [
  ...new Set(ids.filter((x): x is string => x !== null)),
];

/** Whether writing these fields of a food or a marca may move what its lines read. */
export const isRead = (fields: readonly string[]): boolean =>
  fields.some((f) => ESTIMATE_FIELDS.includes(f));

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

/** The lines on these foods, or on a marca of theirs. */
function ofFoods(w: Writer, foods: readonly string[]): SQL {
  const brands = w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(ownedBy(catalogItems, w.owner), inArray(catalogItems.parentId, [...foods])),
    );
  return or(
    inArray(entryLines.itemId, [...foods]),
    inArray(entryLines.productId, brands),
  )!;
}

/** The lines eaten among these: only what was eaten is past. */
async function eatenOf(w: Writer, which: SQL): Promise<Line[]> {
  const rows = await w.db
    .select({
      id: entryLines.id,
      itemId: entryLines.itemId,
      productId: entryLines.productId,
      // what decides how it reads them: its stati, and what it says its own already
      values: sql<Record<string, string> | null>`(
        select json_object_agg(${entryLineValues.field}, ${entryLineValues.num}::text)
        from ${entryLineValues}
        where ${ownedBy(entryLineValues, w.owner)}
          and ${entryLineValues.lineId} = "entry_lines"."id"
          and (${entryLineValues.field} in ('grams', ${KEPT})
            or starts_with(${entryLineValues.field}, ${KEPT + "."})
            or starts_with(${entryLineValues.field}, ${PREP_PREFIX})))`,
    })
    .from(entryLines)
    .innerJoin(entries, LINE_ENTRY)
    .where(and(ownedBy(entryLines, w.owner), eq(entries.status, "done"), which));
  return rows.map((l) => ({ ...l, values: l.values ?? {} }));
}

/** A row a line keeps (`isKept`). */
const keptRow = () =>
  or(
    eq(entryLineValues.field, KEPT),
    sql`starts_with(${entryLineValues.field}, ${KEPT + "."})`,
  )!;

/** The row of a share eaten: 100 where none is said, as it reads. */
const shareRow = (edible: string | undefined) => ({
  [KEPT + "." + EDIBLE_FIELD]: edibleShare(edible)?.times(100).toString() ?? "100",
});

type Said = ReturnType<typeof keptRows>;
type Reader = (l: Pick<Line, "itemId" | "productId" | "values">) => Said;

/** A weight no use reaches: that marca alone makes the mean. */
const ALONE = 1e12;

/**
 * What these lines read of their foods, as the day reads it: `readFoodEstimates` by the page's
 * choices (a food with live marche is their mean, by his uses; ADR-0068), in one statement. `now`,
 * and `later`: what no write would stop them from reading, each marca the only one eaten, an archived
 * food held by a pasto (its marche still read) or by none.
 */
async function readBy(
  w: Writer,
  lines: readonly Pick<Line, "itemId" | "productId">[],
  today: IsoDate | null,
): Promise<{ now: Reader; later: Reader[] }> {
  const foods = unique(lines.map((l) => l.itemId));
  const ids = unique([...foods, ...lines.map((l) => l.productId)]);
  const since: SQL = today
    ? sql`${addDays(today, -USE_DAYS)}`
    : sql`(now() at time zone 'UTC')::date - ${sql.raw(String(USE_DAYS))}`;
  const uses = w.db
    .select({ n: sql<number>`count(*)::int` })
    .from(entryLines)
    .innerJoin(entries, LINE_ENTRY)
    .where(
      and(
        ownedBy(entryLines, w.owner),
        // the outer row's, named by hand: a column in a subquery binds to the inner table
        sql`${entryLines.productId} = "catalog_items"."id"`,
        sql`${entryLines.itemId} = "catalog_items"."parent_id"`,
        USED_IN,
        sql`${entries.day} >= ${since}`,
      ),
    );
  const items = w.db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
      // as `readFoodChoices` gives them: an archived food is read whole while a pasto holds it
      state: sql<"live" | "held" | "away" | "gone">`case
        when ${catalogItems.deletedAt} is not null then 'gone'
        when ${catalogItems.archivedAt} is null then 'live'
        when exists (select 1 from ${catalogParts} where ${ownedBy(catalogParts, w.owner)}
          and ${catalogParts.partItemId} = "catalog_items"."id") then 'held'
        else 'away' end`.as("state"),
      uses: sql<number>`(${uses})`.as("uses"),
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        or(inArray(catalogItems.id, ids), inArray(catalogItems.parentId, foods)),
      ),
    )
    .as("i");
  const rows = await w.db
    .select({
      itemId: items.id,
      name: items.name,
      parentId: items.parentId,
      state: items.state,
      uses: items.uses,
      field: catalogValues.field,
      num: catalogValues.num,
      text: catalogValues.text,
      source: catalogValues.source,
    })
    .from(items)
    .leftJoin(
      catalogValues,
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, items.id),
        inArray(catalogValues.field, [...ESTIMATE_FIELDS]),
      ),
    );
  const states = new Map(rows.map((r) => [r.itemId, r.state]));
  const values = rows.flatMap((r) =>
    r.field === null ? [] : [{ ...r, field: r.field, source: r.source! }],
  );
  const brands = [...new Map(rows.map((r) => [r.itemId, r])).values()].flatMap((r) =>
    r.state === "live" && r.parentId
      ? [{ foodId: r.parentId, productId: r.itemId, uses: r.uses }]
      : [],
  );
  const reader = (of: readonly string[], alone?: number): Reader => {
    const nth = new Map<string, number>();
    const choices = brands.flatMap((b) => {
      if (!of.includes(states.get(b.foodId) ?? "gone")) return [];
      const n = nth.get(b.foodId) ?? 0;
      nth.set(b.foodId, n + 1);
      return [n === alone ? { ...b, uses: ALONE } : b];
    });
    const { values: est, names } = estimatesFrom(values, ids, choices);
    for (const [id, v] of est) {
      v[NAME_FIELD] = names.get(id)!;
      Object.freeze(v);
    }
    // the same food, marca, stati and kept values read once, on however many days
    const had = new Map<string, Said>();
    return (l) => {
      const key = JSON.stringify([l.itemId, l.productId, l.values]);
      let said = had.get(key);
      if (!said) {
        const of = lineEstimates(l, est);
        said = keptRows(of, NUMBERS, TEXTS);
        // the share its food is read by; one that says all, or its own stati, is read by none
        if (!saysAll(l.values) && !hasLinePreps(l.values))
          said.set(EDIBLE_FIELD, shareRow(of?.[EDIBLE_FIELD]));
        had.set(key, said);
      }
      return said;
    };
  };
  const most = Math.max(0, ...countBy(brands).values());
  const away = [...states.values()].some((x) => x === "held" || x === "away");
  return {
    now: reader(["live", "held"]),
    later: [
      ...(most > 1
        ? Array.from({ length: most }, (_, n) => reader(["live", "held"], n))
        : []),
      ...(away ? [reader(["live"]), reader(["live", "held", "away"])] : []),
    ],
  };
}

function countBy(brands: readonly { foodId: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of brands) out.set(b.foodId, (out.get(b.foodId) ?? 0) + 1);
  return out;
}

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
function rowsOver(
  l: Line,
  said: Said | null,
  is: { now: Reader; later: Reader[] },
): Record<string, string> {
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

async function addRows(
  w: Writer,
  of: readonly (readonly [string, Record<string, string>])[],
) {
  const rows = of.flatMap(([lineId, put]) =>
    Object.entries(put).map(([field, num]) => ({ lineId, field, num })),
  );
  for (let i = 0; i < rows.length; i += AT_ONCE)
    await w.add(entryLineValues, rows.slice(i, i + AT_ONCE));
}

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
  join: boolean,
): Promise<T> {
  if (foods.length === 0) return change();
  await lockOwner(w.db, w.owner);
  const lines = (await eatenOf(w, ofFoods(w, foods))).filter((l) => !saysAll(l.values));
  if (lines.length === 0) return change();
  const was = (await readBy(w, lines, today)).now;
  const from = w.changes.length;
  const done = await change();
  const now = new Map(lines.map((l) => [l.id, l]));
  for (const c of w.changes.slice(from))
    if (c.table === "entry_lines")
      for (const r of c.after as Pick<Line, "id" | "itemId" | "productId">[]) {
        const l = now.get(r.id);
        if (l) now.set(r.id, { ...l, itemId: r.itemId, productId: r.productId });
      }
  const is = await readBy(w, [...now.values()], today);
  const rows = lines.map((l) => {
    const to = now.get(l.id)!;
    if (!join) return [l.id, rowsOver(to, was(l), is)] as const;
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
  await addRows(w, rows);
  return done;
}

/** `join`, which moves the lines of `foods` to another food or marca, or changes what these say. */
export const keepPast = <T>(
  w: Writer,
  foods: readonly string[],
  today: IsoDate,
  join: () => Promise<T>,
): Promise<T> => keep(w, foods, today, join, true);

/** `change` of `foods` (`readFrom`), or of a marca of theirs: what was eaten of them says what it said. */
export const keepSaid = <T>(
  w: Writer,
  foods: readonly string[],
  change: () => Promise<T>,
): Promise<T> => keep(w, foods, null, change, false);

/**
 * The foods, of these or of all, whose lines move with no write on them: two marche that differ on a
 * value, so their mean is by use; or an archived one with a marca, whole only while a pasto holds it.
 */
export async function drifting(
  w: Writer,
  foods?: readonly string[] | SQLWrapper,
): Promise<string[]> {
  const food = alias(catalogItems, "f");
  const rows = await w.db
    .selectDistinct({ id: sql<string>`${catalogItems.parentId}` })
    .from(catalogItems)
    .innerJoin(food, and(ownedBy(food, w.owner), eq(food.id, catalogItems.parentId)))
    .innerJoin(
      catalogValues,
      and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, catalogItems.id)),
    )
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.catalog, "product"),
        foods ? inArray(catalogItems.parentId, foods as string[]) : undefined,
        isNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
        inArray(catalogValues.field, [...OVER_BRANDS]),
      ),
    )
    .groupBy(catalogItems.parentId, catalogValues.field)
    .having(
      sql`count(distinct ${catalogValues.num}) > 1 or bool_or(${food.archivedAt} is not null)`,
    );
  return rows.map((r) => r.id);
}

/**
 * What each line about to be written keeps of its food from the start (`keepDrift`, above): the rows
 * beside its snapshot, by the line's place. One read, and a second only for a food that drifts.
 */
export async function keepDrift(
  w: Writer,
  lines: readonly {
    itemId: string | null;
    productId: string | null;
    per100: Readonly<Record<string, string>>;
  }[],
): Promise<Record<string, string>[]> {
  const foods = unique(lines.map((l) => (saysAll(l.per100) ? null : l.itemId)));
  const drift = new Set(foods.length > 0 ? await drifting(w, foods) : []);
  const at = lines.map((l) => ({ ...l, values: { ...l.per100 } }));
  const of = at.filter((l) => l.itemId !== null && drift.has(l.itemId));
  if (of.length === 0) return lines.map(() => ({}));
  const is = await readBy(w, of, null);
  return at.map((l) =>
    of.includes(l) && !saysAll(l.values) ? rowsOver({ ...l, id: "" }, null, is) : {},
  );
}

/**
 * An entry's status moved, once it is written: done, its lines keep the mean they would drift from;
 * no more done, they are of their foods again (a line of no food is its own, whatever its entry).
 */
export async function keepStatus(w: Writer, id: string, was: string, is: string) {
  if ((was === "done") === (is === "done")) return;
  const ofEntry = and(eq(entryLines.entryId, id), isNotNull(entryLines.itemId))!;
  const of = (column: typeof entryLines.id | typeof entryLines.itemId) =>
    w.db
      .select({ id: column })
      .from(entryLines)
      .where(and(ownedBy(entryLines, w.owner), ofEntry));
  if (is !== "done") {
    await w.drop(
      entryLineValues,
      and(inArray(entryLineValues.lineId, of(entryLines.id)), keptRow())!,
    );
    return;
  }
  const foods = await drifting(w, of(entryLines.itemId));
  if (foods.length === 0) return;
  const lines = await eatenOf(w, and(ofEntry, inArray(entryLines.itemId, foods))!);
  const rows = await keepDrift(
    w,
    lines.map((l) => ({ ...l, per100: l.values })),
  );
  await addRows(
    w,
    lines.map((l, i) => [l.id, rows[i]!] as const),
  );
}

/** The lines these changes put on another food or marca (`own`): what they kept there since, taken off. */
async function letGo(w: Writer, changes: readonly Change[], own: ReadonlySet<string>) {
  const named = changes.flatMap((c) =>
    c.table === "entry_line_values"
      ? (c.after as { lineId: string; field: string }[]).filter((r) => isKept(r.field))
      : [],
  );
  for (const c of changes) {
    if (c.table !== "entry_lines") continue;
    const was = new Map((c.before as Line[]).map((l) => [l.id, l]));
    for (const { id, itemId, productId } of c.after as Line[]) {
      const l = was.get(id);
      if (!l || !own.has(id) || (l.itemId === itemId && l.productId === productId))
        continue;
      const theirs = named.filter((r) => r.lineId === id).map((r) => r.field);
      await w.drop(
        entryLineValues,
        and(
          eq(entryLineValues.lineId, id),
          keptRow(),
          theirs.length > 0 ? notInArray(entryLineValues.field, theirs) : undefined,
        )!,
      );
    }
  }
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
  const [held, own] = [new Set<string>(), new Set<string>()];
  for (const c of changes)
    if (c.table === "entry_line_values")
      for (const [rows, past] of [
        [c.after, held],
        [c.before, null],
      ] as const)
        for (const r of rows as { lineId: string; field: string }[])
          if (!isKept(r.field)) own.add(r.lineId);
          else past?.add(r.lineId);
  await letGo(w, changes, own);
  const ids = [...held].filter((id) => !own.has(id));
  if (ids.length === 0) return async () => {};
  const past = async () => {
    const out: Line[] = [];
    for (let i = 0; i < ids.length; i += AT_ONCE)
      out.push(...(await eatenOf(w, inArray(entryLines.id, ids.slice(i, i + AT_ONCE)))));
    return out;
  };
  const before = await past();
  if (before.length === 0) return async () => {};
  const read = (await readBy(w, before, null)).now;
  const was = new Map(before.map((l) => [l.id, read(l)]));
  return async () => {
    const lines = (await past()).filter((l) => was.has(l.id) && !saysAll(l.values));
    if (lines.length === 0) return;
    // what moves by this undo alone: it is no write of the lines, that keeps a mean from the start
    const is = { ...(await readBy(w, lines, null)), later: [] };
    await addRows(
      w,
      lines.map((l) => [l.id, rowsOver(l, was.get(l.id)!, is)] as const),
    );
  };
}
