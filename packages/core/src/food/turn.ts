/**
 * core/food/turn.ts — «Tipo» (W-56, FD-92): a typed pasto that weighs something becomes an ingrediente,
 * and goes back. Its row stays the same row under the other catalog, as a pasto joined to a dish
 * (`makeWayOf`), so its links, its aliases and its blocchi stay. Its numbers are of the portion as a
 * pasto and per 100 g as an ingrediente; the portion's weight stays on it as `grams`, and that mark is
 * what lets it go back. What was logged keeps its totals (ADR-0007): its line is weighed, its own
 * numbers per 100 g, and its `grams` (100 of each 100) says they are its own, never read from the food
 * (`lineEstimates`); what it keeps of a food changed since (`kept-line.ts`) goes with it. The pasti holding it: × k becomes k portions in grams; its repeats turn with it (`turn-repeats.ts`). Refused where
 * something would be lost, said by name. One verb through the door (PAT-24), so one «Annulla» puts all back:
 * all it looks at is one read, all it changes one write, a few more for hundreds of voci (W-286 (2)).
 */
import { and, eq, getTableColumns, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import * as z from "zod";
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
import { ownedBy, type Owner } from "../identity/owner";
import { LABEL_FIELDS } from "../kinds/catalog";
import { numberRows, type Sources } from "../entries/line-sources";
import { isTyped, sourcesOf } from "./source";
import type { Answers } from "../db/together";
import { call, defineVerb } from "../verbs/door";
import { byKeys, keyOf } from "../verbs/tables";
import type { Writer } from "../verbs/writer";
import { asWeighed, EDIBLE_FIELD } from "./edible";
import { COMPOUND_FIELDS } from "./compounds";
import { INTAKE_FIELDS } from "./intake";
import { besideKept, KEPT, keptEstimates, saysAll } from "./kept-line";
import { FIBRE_TYPES, KIND_FIELDS } from "./kinds";
import { GRAMS_FIELD, isMealEstimateField } from "./meal-estimate";
import { MICRO_FIELDS } from "./micros";
import { ESTIMATE_MARK, mealCatalogs } from "./recipes";
import { hasLinePreps, OWN_FACTOR_FIELDS } from "./states";
import { asFoodLine, asMealLine, portionsOf, scaled } from "./turn-line";
import {
  heldInTurn,
  repeatsAsked,
  repeatsOf,
  repeatsStay,
  repeatsToFood,
  repeatsToMeal,
  type Rewrite,
} from "./turn-repeats";

export type TurnTo = "food" | "recipe";
/** What each was before. */
export const WAS = { food: "recipe", recipe: "food" } as const satisfies Record<
  TurnTo,
  TurnTo
>;
/** What a thing may hold that is lost in each: a pasto its ricette, an ingrediente its marche. */
const UNDER = { food: "ways", recipe: "brands" } as const satisfies Record<
  TurnTo,
  TurnRefusal
>;
/** What the change would lose, or why it cannot be. */
export type TurnRefusal =
  | "gone"
  | "taken"
  | "weight"
  | "unsaid"
  | "ways"
  | "brands"
  | "preps"
  | "intake"
  | "values"
  | "amount"
  | "held";
export type Turned = { ok: true } | { ok: false; refused: TurnRefusal; name?: string };

const no = (refused: TurnRefusal, name?: string): Turned => ({
  ok: false,
  refused,
  ...(name ? { name } : {}),
});

/** The most a food holds per 100 of each number; the others (micros, the price) have no such bound. */
const MOST = new Map<string, number>([
  ...LABEL_FIELDS.map((f) => [f.key, f.max] as const),
  ...KIND_FIELDS.map((f) => [f, 100] as const),
]);

const LINE = {
  id: entryLines.id,
  entryId: entryLines.entryId,
  itemId: entryLines.itemId,
  name: entryLines.name,
  quantity: entryLines.quantity,
  of: entries.itemId,
  source: entries.source,
};
const ofEntry = and(
  eq(entries.id, entryLines.entryId),
  eq(entries.userId, entryLines.userId),
)!;

/** The lines' own numbers, by line, and the source each says. */
function numbersOf(rows: readonly (typeof entryLineValues.$inferSelect)[]) {
  const numbers = new Map<string, Record<string, string>>();
  const said = new Map<string, Record<string, string>>();
  const put = (to: typeof numbers, id: string, field: string, text: string) =>
    to.set(id, { ...to.get(id), [field]: text });
  for (const r of rows) {
    put(numbers, r.lineId, r.field, r.num);
    if (r.source !== null) put(said, r.lineId, r.field, r.source);
  }
  const of = (from: typeof numbers) => (id: string) => from.get(id) ?? {};
  return { numbers: of(numbers), said: of(said) };
}

type NewLine = {
  id: string;
  quantity: string;
  values: Readonly<Record<string, string>>;
  sources: Sources;
};
/** Voci turned in one statement: with every number a line can say, within what one takes (`MOST_VALUES`). */
const AT_ONCE = 100;

/** The voci's lines of another food (none: rough), each at its quantity with its numbers written again. */
async function rewriteLines(w: Writer, lines: readonly NewLine[], itemId: string | null) {
  for (let i = 0; i < lines.length; i += AT_ONCE) {
    const some = lines.slice(i, i + AT_ONCE);
    const ids = some.map((l) => l.id);
    const each = some.map((l) => sql`when ${l.id}::uuid then ${l.quantity}::numeric`);
    const quantity = sql`case ${entryLines.id} ${sql.join(each, sql` `)} end`;
    await w.changeLater(entryLines, inArray(entryLines.id, ids), {
      itemId,
      quantity: quantity as never,
    });
    await w.dropLater(entryLineValues, inArray(entryLineValues.lineId, ids));
    await w.addLater(
      entryLineValues,
      some.flatMap((l) => numberRows(l.id, l.values, l.sources)),
    );
  }
}

const holder = and(
  eq(catalogItems.id, catalogParts.itemId),
  eq(catalogItems.userId, catalogParts.userId),
)!;
const estimatedAt = (ids: readonly string[]) =>
  and(inArray(entryValues.entryId, [...ids]), eq(entryValues.field, "estimated"))!;

/** It and its pasti, straight or through another: their ids, in SQL. */
const withHolders = (w: Writer, id: string) => sql`(
  with recursive held(id) as (
    select ${id}::uuid
    union select i.id from held
      join ${catalogParts} p on p.part_item_id = held.id and p.user_id = ${w.owner.id}
      join ${catalogItems} i on i.id = p.item_id and i.user_id = p.user_id
        and i.deleted_at is null and i.catalog in ${mealCatalogs()}
      where not exists (select from ${catalogValues} v where v.user_id = i.user_id
        and v.item_id = i.id and v.field = ${ESTIMATE_MARK} and v.bool))
  select id from held)`;

type Row = typeof catalogValues.$inferSelect;
type Item = { id: string; name: string };

/** A rough pasto is told by its name in the voci of its pasti; an ingrediente's line names it. */
const HOLDERS = { food: withHolders, recipe: () => null } satisfies Record<
  TurnTo,
  (w: Writer, id: string) => SQL | null
>;

/** Its numbers × `times`, to be written again. */
function rescaled(rows: readonly Row[], times: number): Rewrite["values"] {
  const gone = rows.filter(
    (r) => r.num !== null && r.field !== GRAMS_FIELD && isMealEstimateField(r.field),
  );
  return { gone, rows: gone.map((r) => ({ ...r, num: scaled(r.num!, times) })) };
}

type Plain = Record<string, unknown>;
/** The columns a turn moves, as SQL takes each from JSON. */
const MOVES = {
  parts: { quantity: "numeric", unit: "text", defaults: "jsonb" },
  values: { num: "numeric", text: "text" },
} as const;

/**
 * The parts and the values that change, and its catalog: with the writes that wait. A row that stays is
 * changed in its place, so each is touched once and the «Annulla» takes them together (`verbs/net.ts`).
 */
async function rewrite(w: Writer, id: string, catalog: string, all: readonly Rewrite[]) {
  const plan = (
    [
      [catalogValues, "values", sql`${catalogValues.field}`],
      [catalogParts, "parts", sql`${catalogParts.position}`],
    ] as const
  ).map(([table, which, at]) => {
    const keys = keyOf(table);
    const key = (r: object) => keys.map((k) => String((r as Plain)[k])).join(" ");
    const rows = new Map(
      all.flatMap((x): object[] => x[which].rows).map((r) => [key(r), r as Plain]),
    );
    const was = all.flatMap((x): object[] => x[which].gone) as Plain[];
    const stay = new Set(was.map(key).filter((k) => rows.has(k)));
    return {
      ...{ table, which, rows, stay },
      gone: was.filter((r) => !stay.has(key(r))),
      its: sql`(${table.itemId}::text || ' ' || ${at}::text)`,
    };
  });
  // the rows that go first: a table they leave and change is written in two
  // each table by its name: the guard of the deletes reads it (`verbs/deletes.test.ts`)
  const [values, parts] = plan.map((p) => p.gone);
  if (values!.length) await w.dropLater(catalogValues, byKeys(catalogValues, values!));
  if (parts!.length) await w.dropLater(catalogParts, byKeys(catalogParts, parts!));
  for (const { table, which, rows, stay, its } of plan) {
    if (stay.size) {
      const to = JSON.stringify(
        Object.fromEntries([...stay].map((k) => [k, rows.get(k)])),
      );
      const set = Object.entries(MOVES[which]).map(([column, type]) => {
        const from = sql`${to}::jsonb -> ${its}`;
        const value =
          type === "jsonb"
            ? sql`${from} -> ${column}::text`
            : sql`(${from} ->> ${column}::text)::${sql.raw(type)}`;
        return [column, value];
      });
      const ids = [...new Set([...stay].map((k) => String(rows.get(k)!["itemId"])))];
      await w.changeLater(
        table,
        and(inArray(table.itemId, ids), sql`${to}::jsonb -> ${its} is not null`)!,
        Object.fromEntries(set) as never,
      );
    }
    const added = [...rows].filter(([k]) => !stay.has(k)).map(([, r]) => r);
    await w.addLater(table, added as never[]);
  }
  await w.changeLater(catalogItems, eq(catalogItems.id, id), { catalog });
}

/** All the turn looks at, in one statement: the thing, its voci, the pasti and the repeats of it. */
function asked(w: Writer, id: string, to: TurnTo) {
  const { db, owner } = w;
  const held = HOLDERS[to](w, id);
  // its own voci, and its line in the voci of the pasti that hold it, told by its name
  const mine: SQL | undefined = and(
    ownedBy(entryLines, owner),
    held
      ? and(isNull(entryLines.itemId), inArray(entries.itemId, held))
      : eq(entryLines.itemId, id),
  );
  const ids = (one: PgColumn) =>
    db
      .select({ one: sql`${one}` })
      .from(entryLines)
      .innerJoin(entries, ofEntry)
      .where(mine);
  return {
    item: db
      .select({ id: catalogItems.id, name: catalogItems.name })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, id),
          eq(catalogItems.catalog, WAS[to]),
          isNull(catalogItems.deletedAt),
          isNull(catalogItems.archivedAt),
        ),
      )
      .for("update"),
    rows: db
      .select()
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, id))),
    // a live one of its name among those it goes to
    twin: db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, to),
          isNull(catalogItems.parentId),
          isNull(catalogItems.deletedAt),
          sql`lower(${catalogItems.name}) = (select lower(i.name) from ${catalogItems} i
            where i.id = ${id} and i.user_id = ${owner.id})`,
        ),
      )
      .limit(1),
    // what stands under it: a ricetta, a marca
    under: db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.parentId, id),
          isNull(catalogItems.deletedAt),
        ),
      )
      .limit(1),
    lines: db.select(LINE).from(entryLines).innerJoin(entries, ofEntry).where(mine),
    numbers: db
      .select()
      .from(entryLineValues)
      .where(
        and(
          ownedBy(entryLineValues, owner),
          inArray(entryLineValues.lineId, ids(entryLines.id)),
        ),
      ),
    // every line of those voci
    beside: db
      .select({ entryId: entryLines.entryId })
      .from(entryLines)
      .where(
        and(
          ownedBy(entryLines, owner),
          inArray(entryLines.entryId, ids(entryLines.entryId)),
        ),
      ),
    // the parts of his pasti that are it
    parts: db
      .select({ ...getTableColumns(catalogParts), name: catalogItems.name })
      .from(catalogParts)
      .innerJoin(catalogItems, holder)
      .where(
        and(
          ownedBy(catalogParts, owner),
          eq(catalogParts.partItemId, id),
          inArray(catalogItems.catalog, mealCatalogs()),
        ),
      ),
    ...repeatsAsked(w, id, held),
  };
}
type Read = Answers<ReturnType<typeof asked>>;

/** The parts of his pasti that are it, each of another quantity. */
const partsAs = (
  parts: Read["parts"],
  quantity: (p: Read["parts"][number]) => string,
  unit: string | null,
): Rewrite => ({
  parts: {
    gone: parts,
    rows: parts.map(({ name: _, ...p }) => ({
      ...p,
      quantity: quantity(p as never),
      unit,
    })),
  },
  values: { gone: [], rows: [] },
});

/** What an ingrediente's box draws as a number, known or not. */
const SAID = ["kcal", "protein", "carbs", "fat", "fibre"];

async function toFood(w: Writer, item: Item, read: Read, grams: number): Promise<Turned> {
  const { rows, lines } = read;
  const { id } = item;
  // a pasto of foods is its foods
  if (!rows.some((r) => r.field === ESTIMATE_MARK)) return no("gone");
  if (read.under.length) return no(UNDER.food);
  // an ingrediente says 0 for what it lacks: a number not known is typed first (PRD-22)
  if (SAID.some((f) => !rows.some((r) => r.field === f && r.num !== null)))
    return no("unsaid");
  const over = rows.some(
    (r) =>
      r.num !== null &&
      isMealEstimateField(r.field) &&
      Number(r.num) * (100 / grams) > (MOST.get(r.field) ?? Infinity),
  );
  if (over) return no("weight");

  const mine = lines.filter(
    (l) => l.of === id || l.name.toLowerCase() === item.name.toLowerCase(),
  );
  const { numbers, said } = numbersOf(read.numbers);
  const turned = mine.map((l) => {
    const its = { quantity: l.quantity, values: numbers(l.id) };
    return { id: l.id, ...asFoodLine(its, grams, l.source), sources: said(l.id) };
  });
  await rewriteLines(w, turned, id);
  const left = new Set(lines.filter((l) => !mine.includes(l)).map((l) => l.entryId));
  const whole = [...new Set(mine.map((l) => l.entryId))].filter((e) => !left.has(e));
  if (whole.length) await w.dropLater(entryValues, estimatedAt(whole));
  await w.changeLater(entries, eq(entries.itemId, id), { itemId: null });

  const numbersPer100 = rescaled(rows, 100 / grams);
  const has = new Set(rows.map((r) => r.field));
  await rewrite(w, id, "food", [
    partsAs(
      read.parts,
      (p) => String(+(Number(p.quantity ?? 1) * grams).toFixed(2)),
      "g",
    ),
    repeatsToFood(repeatsOf(read), { ...item, rows, grams }),
    {
      parts: { gone: [], rows: [] },
      values: {
        gone: [...numbersPer100.gone, ...rows.filter((r) => r.field === ESTIMATE_MARK)],
        rows: [
          ...numbersPer100.rows,
          ...(has.has("unit") ? [] : [{ itemId: id, field: "unit", text: "g" }]),
          // logged, it starts from the portion it was
          ...(has.has("dose") ? [] : [{ itemId: id, field: "dose", num: String(grams) }]),
        ],
      },
    },
  ]);
  return { ok: true };
}

/** The share eaten a line keeps: told in its numbers once they are its own. */
const SHARE = KEPT + "." + EDIBLE_FIELD;

/** What a line takes of the food's numbers as they become its own: none a change since left on it. */
function readHere(read: Record<string, string>, values: Record<string, string>) {
  const kept = keptEstimates(values);
  if (!kept) return read;
  return saysAll(values) ? {} : besideKept(asWeighed(read, kept[EDIBLE_FIELD]), kept);
}

const OWN_FACTORS = new Set<string>(OWN_FACTOR_FIELDS);
const KINDS = new Set<string>(KIND_FIELDS);
const READ = [...KIND_FIELDS, ...MICRO_FIELDS];
/** What only an ingrediente says: a pasto has no place that counts it. */
const ONLY_FOOD = new Set<string>([EDIBLE_FIELD, FIBRE_TYPES, "na", ...COMPOUND_FIELDS]);

async function toMeal(w: Writer, item: Item, read: Read, grams: number): Promise<Turned> {
  const { rows, lines } = read;
  const { id } = item;
  if (read.under.length) return no(UNDER.recipe);
  if (rows.some((r) => r.field === INTAKE_FIELDS[0] && r.bool)) return no("intake");
  if (rows.some((r) => OWN_FACTORS.has(r.field))) return no("preps");
  // a kind from a source is a share of its macro; typed, whatever source is said, it is grams as
  // a pasto's (Q-689 (a))
  if (
    rows.some((r) => ONLY_FOOD.has(r.field) || (KINDS.has(r.field) && !isTyped(r.source)))
  )
    return no("values");
  const { parts } = read;
  const { numbers, said } = numbersOf(read.numbers);
  if (lines.some((l) => hasLinePreps(numbers(l.id)))) return no("preps");
  // × k keeps two decimals: another amount would move that pasto's totals
  for (const p of parts)
    if (portionsOf(p.quantity, grams) === null) return no("amount", p.name);
  const repeats = repeatsOf(read);
  const stays = repeatsStay(repeats, id, grams);
  if (stays) return no(stays.refused, stays.name);

  // read before its numbers change: what a line that never said its own takes from it
  const foods = Object.fromEntries(
    rows.flatMap((r) =>
      READ.includes(r.field) && r.num !== null ? [[r.field, r.num]] : [],
    ),
  );
  const count = new Map<string, number>();
  for (const x of read.beside) count.set(x.entryId, (count.get(x.entryId) ?? 0) + 1);
  const turned = lines.map((l) => {
    const values = numbers(l.id);
    const own =
      values[GRAMS_FIELD] === undefined
        ? { ...readHere(foods, values), ...values }
        : values;
    const { [SHARE]: _, ...of } = own;
    // with no food any more, a number still the food's says the source that one has
    const its = rows.filter(
      (r) =>
        r.source !== "typed" && r.num !== null && Number(own[r.field]) === Number(r.num),
    );
    const sources = { ...sourcesOf(its), ...said(l.id) };
    return { id: l.id, ...asMealLine(Number(l.quantity), of, grams), sources };
  });
  await rewriteLines(w, turned, null);
  // alone and of its weight, the voce is that pasto's again; of another, a rough food of its own
  const again = lines
    .filter(
      (l) => count.get(l.entryId) === 1 && Number(l.quantity) === grams && l.of === null,
    )
    .map((l) => l.entryId);
  if (again.length)
    await w.changeLater(entries, inArray(entries.id, again), { itemId: id });
  const its = [...new Set(lines.map((l) => l.entryId))];
  if (its.length) await w.dropLater(entryValues, estimatedAt(its));
  await w.addLater(
    entryValues,
    its.map((entryId) => ({ entryId, field: "estimated", bool: true })),
  );

  const ofPortion = rescaled(rows, grams / 100);
  const mark = { itemId: id, field: ESTIMATE_MARK, bool: true };
  await rewrite(w, id, "recipe", [
    partsAs(parts, (p) => String(portionsOf(p.quantity, grams)), null),
    repeatsToMeal(repeats, { ...item, rows, grams }),
    {
      parts: { gone: [], rows: [] },
      values: { gone: ofPortion.gone, rows: [...ofPortion.rows, mark] },
    },
  ]);
  return { ok: true };
}

const TURN = { food: toFood, recipe: toMeal } satisfies Record<TurnTo, typeof toFood>;

export const turnFoodVerb = defineVerb({
  name: "turnFood",
  input: z.object({ id: z.string(), to: z.enum(["food", "recipe"]) }),
  write: async (w, { id, to }): Promise<Turned> => {
    const read = await w.underLock(asked(w, id, to));
    const [item] = read.item;
    if (!item) return no("gone");
    const grams = Number(read.rows.find((r) => r.field === GRAMS_FIELD)?.num ?? 0);
    // no weight: not typed yet, or an ingrediente that never was a pasto
    if (!(grams > 0)) return no(read.under.length ? UNDER[to] : "weight");
    if (read.twin.length) return no("taken");
    const planned = heldInTurn(read);
    if (planned) return no("held", planned);
    return TURN[to](w, item, read, grams);
  },
});

/** «Tipo» changed on its tile: a typed pasto to an ingrediente, or back. */
export const turnFood = (db: Db, owner: Owner, id: string, to: TurnTo): Promise<Turned> =>
  call(db, owner, turnFoodVerb, { id, to });
