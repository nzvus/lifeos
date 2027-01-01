/**
 * core/catalog/past-read.ts — what some lines read of their foods, in one statement, for
 * `keep-past.ts`: the lines, the foods and marche they read with their values and uses (`Past`), and the
 * same once some rows are written, worked out here with no second read (`written`). `pastOf` and its two
 * sisters are a column a verb puts in a read of its own, once the owner's lock is held (`keep-past.ts`).
 */
import Big from "big.js";
import {
  and,
  eq,
  inArray,
  isNull,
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
import { isKept, KEPT, keptRows, saysAll } from "../food/kept-line";
import { FIBRE_TYPES, KIND_FIELDS, lineEstimates } from "../food/kinds";
import { MICRO_FIELDS } from "../food/micros";
import { hasLinePreps, NAME_FIELD, PREP_PREFIX } from "../food/states";
import { WATER_FIELD } from "../food/water";
import { ownedBy, type Owner } from "../identity/owner";
import { CATALOG_TYPES, EATEN_KINDS } from "../kinds";
import { levelOf } from "../kinds/traits";
import type { Change, Writer } from "../verbs/writer";

/** What a line says of its food: numbers per 100 g, and texts. */
const NUMBERS = [...KIND_FIELDS, ...MICRO_FIELDS, ...COMPOUND_FIELDS, WATER_FIELD];
const TEXTS = ["group", FIBRE_TYPES];
/** The values of a food its lines read. */
const READS = new Set(ESTIMATE_FIELDS);

export type Line = {
  id: string;
  itemId: string | null;
  productId: string | null;
  /** What decides how it reads them: its stati, and what it says its own already. */
  values: Record<string, string>;
};
type Value = { field: string; num: string | null; text: string | null; source: string };
/** A food or a marca as the lines read it. */
type Thing = {
  id: string;
  name: string;
  parentId: string | null;
  gone: boolean;
  archived: boolean;
  /** How many lines of a pasto hold it: one archived is read whole while any does. */
  parts: number;
  uses: number;
  says: Value[];
};
export type Past = {
  lines: Line[];
  things: Thing[];
  /** The foods, of the lines', whose marche move them with no write (`drifting`). */
  drift: string[];
  /** Whether the lines of the entry they go on count as uses (`pastToBe`). */
  counts: boolean;
  /** What `written` counts the uses by, once lines or marche move (`pastUndone`). */
  moves?: Moves | null;
};
type Moves = {
  /** The entry of each line. */
  on: Record<string, string>;
  /** Of the entries the lines that move are on, those whose lines are uses. */
  counts: string[];
  /** How many uses: of this marca, on lines of this food. */
  uses: [product: string, food: string, n: number][];
};
/** What an «Annulla» moves: the foods its lines go back to, what is read with them, the entries of these lines. */
type Moving = { foods: string[]; items: string[]; entries: string[] };

const c = alias(catalogItems, "c");
const v = alias(catalogValues, "v");
const p = alias(catalogParts, "p");

/** The rows of `entry_line_values` that decide how a line reads its food. */
const DECIDES = (field: string) =>
  field === "grams" || isKept(field) || field.startsWith(PREP_PREFIX);

/** A list of ids as one value of the statement, however many. */
export const idsIn = (ids: readonly string[]) =>
  sql`(select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid)`;

/** The food whose lines read this item: an ingrediente its own, a marca its ingrediente's; else none. */
export function foodOf(owner: Owner, id: string): SQL {
  const at = (level: number) =>
    CATALOG_TYPES.flatMap((t) =>
      t.storage.table === "catalog_items" && levelOf(t.storage.catalog) === level
        ? [t.storage.catalog]
        : [],
    );
  return sql`(select case when ${inArray(c.catalog, at(0))} then ${c.id}
      when ${inArray(c.catalog, at(1))} then ${c.parentId} end
    from ${catalogItems} as "c" where ${ownedBy(c, owner)} and ${c.id} = ${id})`;
}

/** The foods with live marche that differ on a value, so their mean is by use; or archived with one. */
export function driftOf(w: Writer, foods?: SQLWrapper) {
  const food = alias(catalogItems, "f");
  return w.db
    .selectDistinct({ id: sql<string>`${catalogItems.parentId}`.as("id") })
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
        foods ? sql`${catalogItems.parentId} in ${foods}` : undefined,
        isNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
        inArray(catalogValues.field, [...OVER_BRANDS]),
      ),
    )
    .groupBy(catalogItems.parentId, catalogValues.field)
    .having(
      sql`count(distinct ${catalogValues.num}) > 1 or bool_or(${food.archivedAt} is not null)`,
    );
}

type Asks = {
  today?: IsoDate | null;
  /** Only the lines of the foods that drift, with what these read. */
  drifting?: true;
  /** An entry about to be done: its lines are uses already. */
  ticked?: string;
  /** The entry the lines go on, there already. */
  on?: string | undefined;
  /** It is to be done on this day, these its only lines: those it has now are no uses. */
  anew?: string | undefined;
  moving?: Moving | undefined;
};

/** `Past` of the lines `l` answers (`id`, `item_id`, `product_id`, `values`), as one value. */
function whole(
  w: Writer,
  l: SQL,
  { today, drifting, ticked, on, anew, moving }: Asks,
): SQL<Past> {
  const { owner } = w;
  const since = today
    ? sql`${addDays(today, -USE_DAYS)}`
    : sql`(now() at time zone 'UTC')::date - ${sql.raw(String(USE_DAYS))}`;
  const used = ticked
    ? or(
        USED_IN,
        and(
          eq(entries.id, ticked),
          inArray(entries.kind, [...EATEN_KINDS]),
          isNull(entries.deletedAt),
        ),
      )
    : USED_IN;
  const drift = drifting
    ? sql`${driftOf(w, sql`(select "item_id" from "l" where "values" -> ${KEPT} is null)`)}`
    : sql`select null::uuid as "id" where false`;
  const isUse = sql`${used} and ${entries.day} >= ${since}`;
  const thing = sql`json_build_object('id', ${c.id}, 'name', ${c.name}, 'parentId', ${c.parentId},
    'gone', ${c.deletedAt} is not null, 'archived', ${c.archivedAt} is not null,
    'parts', (select count(*) from ${catalogParts} as "p"
      where ${ownedBy(p, owner)} and ${p.partItemId} = ${c.id}),
    'uses', (select count(*) from ${entryLines} join ${entries} on ${LINE_ENTRY}
      where ${ownedBy(entryLines, owner)} and ${entryLines.productId} = ${c.id}
        and ${entryLines.itemId} = ${c.parentId} and ${isUse}
        ${anew ? sql`and ${entries.id} <> ${on}` : sql``}),
    'says', (select coalesce(json_agg(json_build_object('field', ${v.field},
        'num', ${v.num}::text, 'text', ${v.text}, 'source', ${v.source})), '[]')
      from ${catalogValues} as "v" where ${ownedBy(v, owner)} and ${v.itemId} = ${c.id}))`;
  const moves =
    moving &&
    sql`json_build_object(
      'on', (select coalesce(json_object_agg("id", "entry_id"), '{}') from "r"),
      'counts', (select coalesce(json_agg(${entries.id}), '[]') from ${entries}
        where ${ownedBy(entries, owner)} and ${entries.id} in ${idsIn(moving.entries)} and ${isUse}),
      'uses', (select coalesce(json_agg(json_build_array("m", "f", "n")), '[]') from (
        select ${entryLines.productId} as "m", ${entryLines.itemId} as "f", count(*) as "n"
        from ${entryLines} join ${entries} on ${LINE_ENTRY}
        where ${ownedBy(entryLines, owner)} and ${entryLines.productId} in (select "id" from "t")
          and ${entryLines.itemId} is not null and ${isUse} group by 1, 2) as "u"))`;
  const all = sql`(with "l" as (${l}), "d" as (${drift}),
      "r" as (select * from "l" ${drifting ? sql`where "item_id" in (select "id" from "d")` : sql``}),
      "f" as (select "item_id" as "id" from "r"
        ${moving ? sql`union select * from ${idsIn(moving.foods)} as "i"` : sql``}),
      "t" as (select "id" from "f" union select "product_id" from "r"
        union select ${c.id} from "f" join ${catalogItems} as "c"
          on ${c.parentId} = "f"."id" and ${ownedBy(c, owner)}
        ${moving ? sql`union select * from ${idsIn(moving.items)} as "i"` : sql``})
    select json_build_object(
      'lines', (select coalesce(json_agg(json_build_object('id', "id", 'itemId', "item_id",
        'productId', "product_id", 'values', coalesce("values", '{}'))), '[]') from "r"),
      'drift', (select coalesce(json_agg("id"), '[]') from "d"),
      'counts', ${
        anew
          ? sql`${anew}::date >= ${since}`
          : on
            ? sql`exists (select 1 from ${entries} where ${ownedBy(entries, owner)}
        and ${entries.id} = ${on} and ${USED_IN} and ${entries.day} >= ${since})`
            : sql`false`
      },
      ${moves ? sql`'moves', ${moves},` : sql``}
      'things', (select coalesce(json_agg(${thing}), '[]') from ${catalogItems} as "c"
        where ${ownedBy(c, owner)} and ${c.id} in (select "id" from "t"))))`;
  // wrapped: in a select's own list Drizzle takes the table's name off a column it finds there
  return sql<Past>`${all}`.mapWith(asPast);
}

/** `Past` as the database gave it; one read with others (`together`) comes here by hand. */
export function asPast(x: Past | string): Past {
  const past = typeof x === "string" ? (JSON.parse(x) as Past) : x;
  // sorted out here: ninety names in the statement cost more to plan than the rows to send
  const things = past.things.map((t) => ({
    ...t,
    says: t.says.filter((y) => READS.has(y.field)),
  }));
  return { ...past, things };
}

/** The stored lines `which` picks, of their entries, as `whole` takes them. */
const stored = (owner: Owner, which: SQL) =>
  sql`select ${entryLines.id} as "id", ${entryLines.itemId} as "item_id",
      ${entryLines.productId} as "product_id", ${entryLines.entryId} as "entry_id",
      (select jsonb_object_agg(${entryLineValues.field}, ${entryLineValues.num}::text)
        from ${entryLineValues}
        where ${ownedBy(entryLineValues, owner)} and ${entryLineValues.lineId} = ${entryLines.id}
          and (${entryLineValues.field} = 'grams' or ${keptRow()}
            or starts_with(${entryLineValues.field}, ${PREP_PREFIX}))) as "values"
    from ${entryLines} join ${entries} on ${LINE_ENTRY}
    where ${ownedBy(entryLines, owner)} and ${which}`;

/** A row a line keeps (`isKept`). */
export const keptRow = () =>
  or(
    eq(entryLineValues.field, KEPT),
    sql`starts_with(${entryLineValues.field}, ${KEPT + "."})`,
  )!;

const DONE = eq(entries.status, "done");

/** The lines eaten of these foods (ids, or a statement's), or of a marca of theirs. */
export function pastOf(
  w: Writer,
  foods: readonly string[] | SQL,
  today: IsoDate | null = null,
) {
  const of = Array.isArray(foods) ? idsIn(foods) : sql`(${foods as SQL})`;
  const brands = sql`(select ${c.id} from ${catalogItems} as "c"
    where ${ownedBy(c, w.owner)} and ${c.parentId} in ${of})`;
  const which = sql`${DONE} and (${entryLines.itemId} in ${of} or ${entryLines.productId} in ${brands})`;
  return whole(w, stored(w.owner, which), { today });
}

/** These lines, those eaten. */
export const pastOfLines = (
  w: Writer,
  ids: readonly string[],
  today: IsoDate | null = null,
) =>
  whole(w, stored(w.owner, sql`${DONE} and ${entryLines.id} in ${idsIn(ids)}`), {
    today,
  });

/**
 * These lines, those eaten, with all `written` asks to work out what they read once `changes` are
 * undone: the foods and marche they go back to, and the uses, where lines or marche move.
 */
export function pastUndone(
  w: Writer,
  ids: readonly string[],
  changes: readonly Change[],
) {
  const rows = (table: string, side: "before" | "after") =>
    changes.flatMap((c) => (c.table === table ? c[side] : [])) as Partial<
      Record<string, string | null>
    >[];
  const lines = rows("entry_lines", "before");
  const some = (xs: (string | null | undefined)[]) => [
    ...new Set(xs.flatMap((x) => x ?? [])),
  ];
  const foods = some(lines.map((r) => r["itemId"]));
  const to = new Map(rows("catalog_items", "after").map((r) => [r["id"], r["parentId"]]));
  const back = rows("catalog_items", "before").filter(
    (r) => to.has(r["id"]) && to.get(r["id"]) !== r["parentId"],
  );
  const ofThem = back.filter((r) => foods.includes(r["parentId"] ?? ""));
  const moving = {
    foods,
    // a pack is none of these: read among them, it would be a marca of its marca
    items: some([...lines.map((r) => r["productId"]), ...ofThem.map((r) => r["id"])]),
    entries: some([...lines, ...rows("entry_lines", "after")].map((r) => r["entryId"])),
  };
  const moves = changes.some((c) => c.table === "entries" || c.table === "entry_lines");
  return whole(w, stored(w.owner, sql`${DONE} and ${entryLines.id} in ${idsIn(ids)}`), {
    moving: moves || back.length > 0 ? moving : undefined,
  });
}

/** The lines of an entry, done or about to be, whose food drifts. */
export const pastTicked = (w: Writer, id: string) =>
  whole(w, stored(w.owner, eq(entryLines.entryId, id)), { drifting: true, ticked: id });

/** Lines not written yet, whose food drifts (their ids none). */
export function pastToBe(
  w: Writer,
  lines: readonly Pick<Line, "itemId" | "productId">[],
  /** The entry they go on, when it is there already; `anew`: to be done that day with these alone. */
  on?: { entry: string; anew?: string },
) {
  const rows = lines.map((l) => ({ item_id: l.itemId, product_id: l.productId }));
  const l = sql`select null::uuid as "id", "item_id", "product_id", null::jsonb as "values"
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as "x"("item_id" uuid, "product_id" uuid)`;
  return whole(w, l, { drifting: true, on: on?.entry, anew: on?.anew });
}

/** One of the four above as a select of its own. */
export const pastAsked = (w: Writer, past: SQL<Past>) =>
  w.db.select({ past }).from(sql`(select 1) as "one"`);

/** The same, read by itself. */
export async function readPast(w: Writer, past: SQL<Past>): Promise<Past> {
  const [row] = await pastAsked(w, past);
  return row!.past;
}

/** A number as `catalog_values` stores it: four decimals. */
const asStored = (num: string | null | undefined) =>
  num == null || !Number.isFinite(Number(num)) || !num.trim()
    ? (num ?? null)
    : new Big(num.trim()).toFixed(4);

type Rows = Record<string, unknown>[];

/** What of an entry says whether its lines are eaten, and uses. */
const countedBy = (r: Record<string, unknown>) =>
  JSON.stringify([r["kind"], r["day"], r["status"], r["deletedAt"]]);

/**
 * `past` once these rows are written, or null: they move what only the database can count (a line's
 * food, a use, a marca taken from another food). A row may say only its key and what changes. Of a
 * `past` read for an «Annulla» (`pastUndone`) those are counted here, and its rows are whole; null only
 * where a line still eaten is beside an entry whose lines come to be uses, or stop.
 */
export function written(past: Past, changes: readonly Change[]): Past | null {
  const things = new Map(past.things.map((t) => [t.id, t]));
  const lines = new Map(past.lines.map((l) => [l.id, l]));
  const foods = new Set(past.lines.flatMap((l) => l.itemId ?? []));
  const parts = (rows: Rows, by: number) => {
    for (const r of rows) {
      const t = things.get(r["partItemId"] as string);
      if (t) things.set(t.id, { ...t, parts: t.parts + by });
    }
  };
  const { moves } = past;
  const uses = new Map(moves?.uses.map(([m, f, n]) => [m + f, n]));
  const counts = new Set(moves?.counts);
  let recount = false;
  if (moves)
    for (const { table, after } of changes)
      if (table === "entry_lines")
        for (const r of after) foods.add(r["itemId"] as string);
  for (const { table, before, after } of changes) {
    if (table === "entries") {
      if (!moves) return null;
      const is = new Map(after.map((r) => [r["id"], r]));
      const had = new Map(before.map((r) => [r["id"], r]));
      for (const id of new Set([...had.keys(), ...is.keys()])) {
        const [a, b] = [had.get(id), is.get(id)];
        if (a && b && countedBy(a) === countedBy(b)) continue;
        recount = true;
        if (b?.["status"] !== "done")
          for (const l of lines.keys()) if (moves.on[l] === id) lines.delete(l);
      }
    }
    if (table === "entry_lines") {
      if (!moves) return null;
      type Row = typeof entryLines.$inferSelect;
      const is = new Map((after as Row[]).map((r) => [r.id, r]));
      for (const [rows, by] of [
        [before, -1],
        [after, 1],
      ] as const)
        for (const { productId, itemId, entryId } of rows as Row[])
          if (productId && itemId && counts.has(entryId))
            uses.set(productId + itemId, (uses.get(productId + itemId) ?? 0) + by);
      for (const { id } of before as Row[]) {
        const [l, to] = [lines.get(id), is.get(id)];
        if (!l) continue;
        if (!to) lines.delete(id);
        else if (to.entryId !== moves.on[id]) return null;
        else lines.set(id, { ...l, itemId: to.itemId, productId: to.productId });
      }
    }
    if (table === "catalog_parts") {
      parts(before, -1);
      parts(after, 1);
    }
    if (table === "catalog_items") {
      const left = new Set(after.map((r) => r["id"]));
      for (const r of before) if (!left.has(r["id"])) things.delete(r["id"] as string);
      const had = new Set(before.map((r) => r["id"]));
      for (const r of after as Partial<typeof catalogItems.$inferSelect>[]) {
        const t = things.get(r.id!);
        const parentId = r.parentId === undefined ? t?.parentId : r.parentId;
        const ofOurs = foods.has(parentId ?? "");
        if (t ? !moves && parentId !== t.parentId : had.has(r.id) && ofOurs) return null;
        if (!t && !ofOurs) continue;
        things.set(r.id!, {
          ...(t ?? { id: r.id!, parts: 0, uses: 0, says: [] }),
          parentId: parentId ?? null,
          name: r.name ?? t?.name ?? "",
          gone: r.deletedAt === undefined ? !!t?.gone : r.deletedAt !== null,
          archived: r.archivedAt === undefined ? !!t?.archived : r.archivedAt !== null,
        });
      }
    }
    if (table === "catalog_values") {
      const put = (r: Partial<typeof catalogValues.$inferSelect>, to: Value[]) => {
        const t = things.get(r.itemId!);
        if (t)
          things.set(t.id, {
            ...t,
            says: [...t.says.filter((x) => x.field !== r.field), ...to],
          });
      };
      for (const r of before) put(r, []);
      for (const r of after as Partial<typeof catalogValues.$inferSelect>[])
        if (READS.has(r.field!))
          put(r, [
            {
              ...{ field: r.field!, text: r.text ?? null, source: r.source ?? "typed" },
              num: asStored(r.num),
            },
          ]);
    }
    if (table === "entry_line_values")
      for (const [rows, there] of [
        [before, false],
        [after, true],
      ] as const)
        for (const r of rows as (typeof entryLineValues.$inferSelect)[]) {
          const l = lines.get(r.lineId);
          if (!l || !DECIDES(r.field)) continue;
          const { [r.field]: _, ...values } = l.values;
          lines.set(l.id, {
            ...l,
            values: there ? { ...values, [r.field]: r.num } : values,
          });
        }
  }
  if (recount && lines.size > 0) return null;
  const all = [...things.values()];
  return {
    ...past,
    lines: [...lines.values()],
    things: moves
      ? all.map((t) => ({ ...t, uses: uses.get(t.id + t.parentId) ?? 0 }))
      : all,
  };
}

export type Said = ReturnType<typeof keptRows>;
export type Reader = (l: Pick<Line, "itemId" | "productId" | "values">) => Said;
export type Readers = { now: Reader; later: Reader[] };

/** The row of a share eaten: 100 where none is said, as it reads. */
const shareRow = (edible: string | undefined) => ({
  [KEPT + "." + EDIBLE_FIELD]: edibleShare(edible)?.times(100).toString() ?? "100",
});

/** A weight no use reaches: that marca alone makes the mean. */
const ALONE = 1e12;

/**
 * What lines read of these foods and marche, as the day reads it: `readFoodEstimates` by the page's
 * choices (a food with live marche is their mean, by his uses; ADR-0068). `now`, and `later`: what no
 * write would stop them from reading, each marca the only one eaten, an archived food held by a pasto
 * (its marche still read) or by none. Pure.
 */
export function readersOf({ things }: Pick<Past, "things">): Readers {
  type State = "live" | "held" | "away" | "gone";
  // as `readFoodChoices` gives them: an archived food is read whole while a pasto holds it
  const stateOf = (t: Thing): State =>
    t.gone ? "gone" : !t.archived ? "live" : t.parts > 0 ? "held" : "away";
  const states = new Map(things.map((t) => [t.id, stateOf(t)]));
  const ids = [...states.keys()];
  const values = things.flatMap((t) =>
    t.says.map((x) => ({ ...x, itemId: t.id, name: t.name })),
  );
  const brands = things.flatMap((t) =>
    states.get(t.id) === "live" && t.parentId
      ? [{ foodId: t.parentId, productId: t.id, uses: t.uses }]
      : [],
  );
  const reader = (of: readonly State[], alone?: number): Reader => {
    const nth = new Map<string, number>();
    const choices = brands.flatMap((b) => {
      if (!of.includes(states.get(b.foodId) ?? "gone")) return [];
      const n = nth.get(b.foodId) ?? 0;
      nth.set(b.foodId, n + 1);
      return [n === alone ? { ...b, uses: ALONE } : b];
    });
    const { values: est, names } = estimatesFrom(values, ids, choices);
    for (const [id, x] of est) {
      x[NAME_FIELD] = names.get(id)!;
      Object.freeze(x);
    }
    // the same food, marca, stati and kept values read once, on however many days
    const had = new Map<string, Said>();
    return (l) => {
      const key = JSON.stringify([l.itemId, l.productId, l.values]);
      let said = had.get(key);
      if (!said) {
        const is = lineEstimates(l, est);
        said = keptRows(is, NUMBERS, TEXTS);
        // the share its food is read by; one that says all, or its own stati, is read by none
        if (!saysAll(l.values) && !hasLinePreps(l.values))
          said.set(EDIBLE_FIELD, shareRow(is?.[EDIBLE_FIELD]));
        had.set(key, said);
      }
      return said;
    };
  };
  const count = new Map<string, number>();
  for (const b of brands) count.set(b.foodId, (count.get(b.foodId) ?? 0) + 1);
  const most = Math.max(0, ...count.values());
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
