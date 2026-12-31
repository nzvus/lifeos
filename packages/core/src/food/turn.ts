/**
 * core/food/turn.ts — «Tipo» (W-56, FD-92): a typed pasto that weighs something becomes an ingrediente,
 * and goes back. Its row stays the same row under the other catalog, as a pasto joined to a dish
 * (`makeWayOf`), so its links, its aliases and its blocchi stay. Its numbers are of the portion as a
 * pasto and per 100 g as an ingrediente; the portion's weight stays on it as `grams`, and that mark is
 * what lets it go back. What was logged keeps its totals (ADR-0007): its line is weighed, its own
 * numbers per 100 g, and its `grams` (100 of each 100) says they are its own, never read from the food
 * (`lineEstimates`); what it keeps of a food changed since (`kept-line.ts`) goes with it. The pasti holding it: × k becomes k portions in grams. Refused where something
 * would be lost, said by name. One verb through the door (PAT-24), so one «Annulla» puts all back.
 */
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import * as z from "zod";
import { liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  cycleSteps,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { LABEL_FIELDS } from "../kinds/catalog";
import { numberRows, type Sources } from "../entries/line-sources";
import { isTyped, sourcesOf } from "./source";
import { OF } from "../plans/blocks";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { asWeighed, EDIBLE_FIELD } from "./edible";
import { COMPOUND_FIELDS } from "./compounds";
import { INTAKE_FIELDS } from "./intake";
import { besideKept, isKeptText, KEPT, keptEstimates, saysAll } from "./kept-line";
import { FIBRE_TYPES, KIND_FIELDS } from "./kinds";
import {
  GRAMS_FIELD,
  isMealEstimateField,
  lineGrams,
  MEAL_ESTIMATE_GRAMS,
} from "./meal-estimate";
import { MICRO_FIELDS } from "./micros";
import { ESTIMATE_MARK, mealCatalogs, readRecipeFamily } from "./recipes";
import { hasLinePreps, OWN_FACTOR_FIELDS } from "./states";

export type TurnTo = "food" | "recipe";
/** What each was before. */
export const WAS = { food: "recipe", recipe: "food" } as const satisfies Record<
  TurnTo,
  TurnTo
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

/**
 * A number × `times`, in the column's four decimals. One typed with two comes back as typed: the
 * other way's rounding, at most half its last decimal × `times`, is taken off. Pure.
 */
export function scaled(n: string | number, times: number): string {
  const x = Number(n) * times;
  const plain = +x.toFixed(2);
  return String(
    times > 1 && Math.abs(plain - x) <= 0.00006 * times ? plain : +x.toFixed(4),
  );
}

/** A line's numbers of another amount; what it keeps as a text (`kept-line.ts`) is of none. */
const times = (values: Readonly<Record<string, string>>, k: number) =>
  Object.fromEntries(
    Object.entries(values).map(([f, v]) => [f, isKeptText(f) ? v : scaled(v, k)]),
  );

type Line = {
  id: string;
  entryId: string;
  itemId: string | null;
  name: string;
  quantity: string;
  of: string | null;
  source: string;
};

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
async function numbersOf(w: Writer, ids: readonly string[]) {
  const out = new Map<string, Record<string, string>>(ids.map((id) => [id, {}]));
  const said = new Map<string, Record<string, string>>(ids.map((id) => [id, {}]));
  if (ids.length === 0) return { numbers: out, said };
  const rows = await w.db
    .select()
    .from(entryLineValues)
    .where(
      and(ownedBy(entryLineValues, w.owner), inArray(entryLineValues.lineId, [...ids])),
    );
  for (const r of rows) {
    out.get(r.lineId)![r.field] = r.num;
    if (r.source !== null) said.get(r.lineId)![r.field] = r.source;
  }
  return { numbers: out, said };
}

async function rewriteLine(
  w: Writer,
  l: Line,
  itemId: string | null,
  quantity: string,
  values: Readonly<Record<string, string>>,
  sources: Sources,
) {
  await w.change(entryLines, eq(entryLines.id, l.id), { itemId, quantity });
  await w.drop(entryLineValues, eq(entryLineValues.lineId, l.id));
  await w.add(entryLineValues, numberRows(l.id, values, sources));
}

const holder = and(
  eq(catalogItems.id, catalogParts.itemId),
  eq(catalogItems.userId, catalogParts.userId),
)!;
const estimatedAt = (id: string) =>
  and(eq(entryValues.entryId, id), eq(entryValues.field, "estimated"))!;

/** Its pasti, straight or through another, by id. */
async function holders(w: Writer, id: string): Promise<Set<string>> {
  const { family, partsOf } = await readRecipeFamily(w.db, w.owner);
  const out = new Set<string>();
  for (let found = true; found;) {
    found = false;
    for (const x of family.keys())
      if (
        !out.has(x) &&
        partsOf(x)?.some((p) => p.partItemId === id || out.has(p.partItemId))
      ) {
        out.add(x);
        found = true;
      }
  }
  return out;
}

/** A live blocco or ciclo that has it, by name: it logs the thing as what it was. */
async function plannedIn(w: Writer, id: string): Promise<string | undefined> {
  const [block] = await w.db
    .select({ name: catalogItems.name })
    .from(catalogParts)
    .innerJoin(catalogItems, holder)
    .where(
      and(
        ownedBy(catalogParts, w.owner),
        eq(catalogParts.partItemId, id),
        notInArray(catalogItems.catalog, mealCatalogs()),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    )
    .limit(1);
  if (block) return block.name;
  const [cycle] = await w.db
    .select({ name: catalogItems.name })
    .from(cycleStepItems)
    .innerJoin(cycleSteps, eq(cycleSteps.id, cycleStepItems.stepId))
    .innerJoin(catalogItems, eq(catalogItems.id, cycleSteps.cycleId))
    .where(and(ownedBy(cycleStepItems, w.owner), eq(cycleStepItems.itemId, id)))
    .limit(1);
  return cycle?.name;
}

/** The parts of his pasti that are it. */
async function partsHolding(w: Writer, id: string) {
  return w.db
    .select({
      itemId: catalogParts.itemId,
      position: catalogParts.position,
      quantity: catalogParts.quantity,
      name: catalogItems.name,
    })
    .from(catalogParts)
    .innerJoin(catalogItems, holder)
    .where(
      and(
        ownedBy(catalogParts, w.owner),
        eq(catalogParts.partItemId, id),
        inArray(catalogItems.catalog, mealCatalogs()),
      ),
    );
}

type Row = typeof catalogValues.$inferSelect;
type Item = { id: string; name: string };

async function rescale(w: Writer, id: string, rows: readonly Row[], times: number) {
  for (const r of rows)
    if (r.num !== null && r.field !== GRAMS_FIELD && isMealEstimateField(r.field))
      await w.change(
        catalogValues,
        and(eq(catalogValues.itemId, id), eq(catalogValues.field, r.field))!,
        { num: scaled(r.num, times) },
      );
}

/** Whether something stands under it: a ricetta, a marca. */
const hasUnder = async (w: Writer, id: string) =>
  (
    await w.db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.parentId, id),
          isNull(catalogItems.deletedAt),
        ),
      )
      .limit(1)
  ).length > 0;

/** What an ingrediente's box draws as a number, known or not. */
const SAID = ["kcal", "protein", "carbs", "fat", "fibre"];

async function toFood(
  w: Writer,
  item: Item,
  rows: readonly Row[],
  grams: number,
): Promise<Turned> {
  const { id } = item;
  // a pasto of foods is its foods
  if (!rows.some((r) => r.field === ESTIMATE_MARK)) return no("gone");
  if (await hasUnder(w, id)) return no("ways");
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

  // its own voci, and its line in the voci of the pasti that hold it, told by its name
  const held = await holders(w, id);
  const lines = await w.db
    .select(LINE)
    .from(entryLines)
    .innerJoin(entries, ofEntry)
    .where(
      and(
        ownedBy(entryLines, w.owner),
        isNull(entryLines.itemId),
        inArray(entries.itemId, [id, ...held]),
      ),
    );
  const mine = lines.filter(
    (l) => l.of === id || l.name.toLowerCase() === item.name.toLowerCase(),
  );
  const { numbers, said } = await numbersOf(
    w,
    mine.map((l) => l.id),
  );
  for (const l of mine) {
    const values = numbers.get(l.id)!;
    const q = Number(l.quantity);
    const quantity = +(
      lineGrams({ quantity: l.quantity, values }, l.source) ??
      (grams * q) / MEAL_ESTIMATE_GRAMS
    ).toFixed(2);
    const own = { ...times(values, q / quantity), [GRAMS_FIELD]: "100" };
    await rewriteLine(w, l, id, String(quantity), own, said.get(l.id)!);
  }
  const left = new Set(lines.filter((l) => !mine.includes(l)).map((l) => l.entryId));
  for (const e of new Set(mine.map((l) => l.entryId)))
    if (!left.has(e)) await w.drop(entryValues, estimatedAt(e));
  await w.change(entries, eq(entries.itemId, id), { itemId: null });

  for (const p of await partsHolding(w, id))
    await w.change(
      catalogParts,
      and(eq(catalogParts.itemId, p.itemId), eq(catalogParts.position, p.position))!,
      { quantity: String(+(Number(p.quantity ?? 1) * grams).toFixed(2)), unit: "g" },
    );
  // a blocco of its own foods only remembers which pasto it came from: it is of none now
  await w.drop(
    catalogValues,
    and(eq(catalogValues.field, OF), eq(catalogValues.refItemId, id))!,
  );
  await rescale(w, id, rows, 100 / grams);
  await w.drop(
    catalogValues,
    and(eq(catalogValues.itemId, id), eq(catalogValues.field, ESTIMATE_MARK))!,
  );
  const has = new Set(rows.map((r) => r.field));
  await w.add(catalogValues, [
    ...(has.has("unit") ? [] : [{ itemId: id, field: "unit", text: "g" }]),
    // logged, it starts from the portion it was
    ...(has.has("dose") ? [] : [{ itemId: id, field: "dose", num: String(grams) }]),
  ]);
  await w.change(catalogItems, eq(catalogItems.id, id), { catalog: "food" });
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

async function toMeal(
  w: Writer,
  item: Item,
  rows: readonly Row[],
  grams: number,
): Promise<Turned> {
  const { id } = item;
  if (await hasUnder(w, id)) return no("brands");
  if (rows.some((r) => r.field === INTAKE_FIELDS[0] && r.bool)) return no("intake");
  if (rows.some((r) => OWN_FACTORS.has(r.field))) return no("preps");
  // a kind from a source is a share of its macro; typed, whatever source is said, it is grams as
  // a pasto's (Q-689 (a))
  if (
    rows.some((r) => ONLY_FOOD.has(r.field) || (KINDS.has(r.field) && !isTyped(r.source)))
  )
    return no("values");
  const parts = await partsHolding(w, id);
  const lines = await w.db
    .select(LINE)
    .from(entryLines)
    .innerJoin(entries, ofEntry)
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.itemId, id)));
  const { numbers, said } = await numbersOf(
    w,
    lines.map((l) => l.id),
  );
  if (lines.some((l) => hasLinePreps(numbers.get(l.id)!))) return no("preps");
  // × k keeps two decimals: another amount would move that pasto's totals
  const portions = (q: string | number | null) => +(Number(q ?? 0) / grams).toFixed(2);
  for (const p of parts)
    if (
      !(portions(p.quantity) > 0) ||
      Math.abs(portions(p.quantity) * grams - Number(p.quantity)) > 0.005
    )
      return no("amount", p.name);

  // read before its numbers change: what a line that never said its own takes from it
  const read = Object.fromEntries(
    rows.flatMap((r) =>
      READ.includes(r.field) && r.num !== null ? [[r.field, r.num]] : [],
    ),
  );
  const count = new Map<string, number>();
  if (lines.length > 0)
    for (const x of await w.db
      .select({ entryId: entryLines.entryId })
      .from(entryLines)
      .where(
        and(
          ownedBy(entryLines, w.owner),
          inArray(
            entryLines.entryId,
            lines.map((l) => l.entryId),
          ),
        ),
      ))
      count.set(x.entryId, (count.get(x.entryId) ?? 0) + 1);
  for (const l of lines) {
    const values = numbers.get(l.id)!;
    const own =
      values[GRAMS_FIELD] === undefined
        ? { ...readHere(read, values), ...values }
        : values;
    const q = Number(l.quantity);
    // its portion's line × k where two decimals say it, else its own amount as one portion
    const share = (q / grams) * MEAL_ESTIMATE_GRAMS;
    const two = Math.abs(+share.toFixed(2) - share) < 1e-9 ? +share.toFixed(2) : 0;
    const quantity = two > 0 ? two : MEAL_ESTIMATE_GRAMS;
    const { [GRAMS_FIELD]: _, [SHARE]: __, ...of } = own;
    const per = times(of, q / quantity);
    const weight = scaled(q, MEAL_ESTIMATE_GRAMS / quantity);
    // with no food any more, a number still the food's says the source that one has
    const its = rows.filter(
      (r) =>
        r.source !== "typed" && r.num !== null && Number(own[r.field]) === Number(r.num),
    );
    const from = { ...sourcesOf(its), ...said.get(l.id) };
    const typed = { ...per, [GRAMS_FIELD]: weight };
    await rewriteLine(w, l, null, String(quantity), typed, from);
    // alone and of its weight, the voce is that pasto's again; of another, a rough food of its own
    if (count.get(l.entryId) === 1 && q === grams && l.of === null)
      await w.change(entries, eq(entries.id, l.entryId), { itemId: id });
  }
  for (const e of new Set(lines.map((l) => l.entryId))) {
    await w.drop(entryValues, estimatedAt(e));
    await w.add(entryValues, [{ entryId: e, field: "estimated", bool: true }]);
  }

  for (const p of parts)
    await w.change(
      catalogParts,
      and(eq(catalogParts.itemId, p.itemId), eq(catalogParts.position, p.position))!,
      { quantity: String(portions(p.quantity)), unit: null },
    );
  await rescale(w, id, rows, grams / 100);
  await w.add(catalogValues, [{ itemId: id, field: ESTIMATE_MARK, bool: true }]);
  await w.change(catalogItems, eq(catalogItems.id, id), { catalog: "recipe" });
  return { ok: true };
}

const TURN = { food: toFood, recipe: toMeal } satisfies Record<TurnTo, typeof toFood>;

export const turnFoodVerb = defineVerb({
  name: "turnFood",
  input: z.object({ id: z.string(), to: z.enum(["food", "recipe"]) }),
  write: async (w, { id, to }): Promise<Turned> => {
    const [item] = await w.db
      .select({ id: catalogItems.id, name: catalogItems.name })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.id, id),
          eq(catalogItems.catalog, WAS[to]),
          isNull(catalogItems.deletedAt),
          isNull(catalogItems.archivedAt),
        ),
      )
      .for("update");
    if (!item) return no("gone");
    const rows = await w.db
      .select()
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, id)));
    const grams = Number(rows.find((r) => r.field === GRAMS_FIELD)?.num ?? 0);
    // no weight: not typed yet, or an ingrediente that never was a pasto
    if (!(grams > 0)) return no("weight");
    if (await liveTwin(w.db, w.owner, to, item.name, null)) return no("taken");
    const planned = await plannedIn(w, id);
    if (planned) return no("held", planned);
    return TURN[to](w, item, rows, grams);
  },
});

/** «Tipo» changed on its tile: a typed pasto to an ingrediente, or back. */
export const turnFood = (db: Db, owner: Owner, id: string, to: TurnTo): Promise<Turned> =>
  call(db, owner, turnFoodVerb, { id, to });
