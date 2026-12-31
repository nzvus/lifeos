/**
 * core/catalog/keep-past.ts — a join of two foods, or of two marche, never moves a number a past day
 * showed (MOD-11, W-286). A line's label is its own snapshot (ADR-0007), but its kinds, micros,
 * compounds, water and group are read from its food on each view (`lineEstimates`): what each line
 * reads before the join is compared with what it would read after, and a line that would say
 * something else keeps what it said, written on it (`food/kept-line.ts`). Nothing is copied where
 * nothing moves. In the join's own transaction, so its «Annulla» takes it off again.
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
} from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import { estimatesFrom, ESTIMATE_FIELDS, LINE_ENTRY, USED_IN } from "../food/catalog";
import { USE_DAYS } from "../food/choices";
import { COMPOUND_FIELDS } from "../food/compounds";
import { isKept, keptValues } from "../food/kept-line";
import { FIBRE_TYPES, KIND_FIELDS, lineEstimates } from "../food/kinds";
import { MICRO_FIELDS } from "../food/micros";
import { NAME_FIELD, PREP_PREFIX } from "../food/states";
import { TYPED_KINDS } from "../food/typed-kinds";
import { WATER_FIELD } from "../food/water";
import { ownedBy } from "../identity/owner";
import type { Writer } from "../verbs/writer";

/** What a line says of its food: numbers per 100 g, and texts. */
const NUMBERS = [...KIND_FIELDS, ...MICRO_FIELDS, ...COMPOUND_FIELDS, WATER_FIELD];
const TEXTS = ["group", FIBRE_TYPES, TYPED_KINDS];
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

/** The past lines on these foods, or on a marca of theirs, that still read them. */
async function linesOn(w: Writer, foods: readonly string[]): Promise<Line[]> {
  const marche = w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(ownedBy(catalogItems, w.owner), inArray(catalogItems.parentId, [...foods])),
    );
  const rows = await w.db
    .select({
      id: entryLines.id,
      itemId: entryLines.itemId,
      productId: entryLines.productId,
      // what decides how it reads them: its stati, and whether it says its own already
      values: sql<Record<string, string> | null>`(
        select json_object_agg(${entryLineValues.field}, ${entryLineValues.num}::text)
        from ${entryLineValues}
        where ${ownedBy(entryLineValues, w.owner)}
          and ${entryLineValues.lineId} = "entry_lines"."id"
          and (${entryLineValues.field} in ('grams', 'est')
            or starts_with(${entryLineValues.field}, ${PREP_PREFIX})))`,
    })
    .from(entryLines)
    .where(
      and(
        ownedBy(entryLines, w.owner),
        or(inArray(entryLines.itemId, [...foods]), inArray(entryLines.productId, marche)),
      ),
    );
  return rows
    .map((l) => ({ ...l, values: l.values ?? {} }))
    .filter((l) => !Object.keys(l.values).some(isKept));
}

/**
 * What these lines read of their foods now, as the day reads it: `readFoodEstimates` by the page's
 * choices (a food with live marche is their mean, by his uses; ADR-0068), in one statement.
 */
async function readBy(w: Writer, lines: readonly Line[], today: IsoDate) {
  const foods = unique(lines.map((l) => l.itemId));
  const ids = unique([...foods, ...lines.map((l) => l.productId)]);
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
        sql`${entries.day} >= ${addDays(today, -USE_DAYS)}`,
      ),
    );
  const items = w.db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
      live: sql<boolean>`(${catalogItems.archivedAt} is null and ${catalogItems.deletedAt} is null)`.as(
        "live",
      ),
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
      live: items.live,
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
  const live = new Set(rows.flatMap((r) => (r.live ? [r.itemId] : [])));
  const marche = new Map(
    rows.flatMap((r) =>
      r.live && r.parentId && live.has(r.parentId)
        ? [[r.itemId, { foodId: r.parentId, productId: r.itemId, uses: r.uses }] as const]
        : [],
    ),
  );
  const { values, names } = estimatesFrom(
    rows.flatMap((r) =>
      r.field === null ? [] : [{ ...r, field: r.field, source: r.source! }],
    ),
    ids,
    [...marche.values()],
  );
  for (const [id, v] of values) v[NAME_FIELD] = names.get(id)!;
  return (l: Line) => keptValues(lineEstimates(l, values), NUMBERS, TEXTS);
}

/** `join`, which moves the lines of `foods` to another food or marca, or changes what these say. */
export async function keepPast<T>(
  w: Writer,
  foods: readonly string[],
  today: IsoDate,
  join: () => Promise<T>,
): Promise<T> {
  const lines = foods.length > 0 ? await linesOn(w, foods) : [];
  if (lines.length === 0) return join();
  const was = await readBy(w, lines, today);
  const from = w.changes.length;
  const done = await join();
  const now = new Map(lines.map((l) => [l.id, l]));
  for (const c of w.changes.slice(from))
    if (c.table === "entry_lines")
      for (const r of c.after as Omit<Line, "values">[]) {
        const l = now.get(r.id);
        if (l) now.set(r.id, { ...l, itemId: r.itemId, productId: r.productId });
      }
  const is = await readBy(w, [...now.values()], today);
  const rows = lines.flatMap((l) => {
    const said = was(l);
    return JSON.stringify(said) === JSON.stringify(is(now.get(l.id)!))
      ? []
      : Object.entries(said).map(([field, num]) => ({ lineId: l.id, field, num }));
  });
  for (let i = 0; i < rows.length; i += AT_ONCE)
    await w.add(entryLineValues, rows.slice(i, i + AT_ONCE));
  return done;
}
