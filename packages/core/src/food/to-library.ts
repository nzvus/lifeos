/**
 * core/food/to-library.ts — «Nell'Elenco» (W-56, Q-263 (a)): one verb on every food voce (the
 * verbs' table's `toLibrary`), doing what its kind needs, read from its rows, never its type:
 * a voce of a saved meal whose lines changed → asked which (Q-568 (a), `as`): «this», that meal's
 * lines written again as the voce's, or «new», a new ricetta of the same dish with them, the voce
 * linked to it (MOD-21); a meal held inside is kept while the voce holds its foods, else let go in
 * the one saved alone (MOD-23);
 * lines with no saved meal → a new saved meal of those lines, named as the voce, the voce
 * linked to it; a stima (one line, no food) → a saved stima of its totals, its price and micros
 * too, linked; one of a saved stima's name and numbers is that one's voce, with other numbers it is
 * refused and offered as one more ricetta (`offered`): a name does not bind (W-56); a stima its saved meal holds is that line × k; one beside
 * foods with no saved meal is saved too, and held by the new meal (MOD-23). The same
 * lines (or totals) as its saved meal → nothing written (`same`). Every write is an existing
 * verb run on this verb's Writer (`within`): `createRecipe`, `setRecipeParts`,
 * `createEstimateRecipe`, `replaceRecipe`, `linkEntryItem` (PAT-24). The new meal's id is the
 * command's (ADR-0070).
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { expandParts, NAME_MAX, type Part } from "../catalog/family";
import { liveTwin } from "../catalog/live";
import { WAY_FIELD } from "../kinds/object-types";
import { levelOf } from "../kinds/traits";
import { goneBrandLines, storedBrand } from "../catalog/offered";
import { linkEntryItemVerb } from "../entries/write";
import { defineVerb, run, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { mealEstimateLine } from "./meal";
import {
  createEstimateRecipeVerb,
  createRecipeVerb,
  ESTIMATE_MARK,
  readRecipeFamily,
  recipeName,
  replaceRecipeVerb,
  savedNumbers,
  setRecipePartsVerb,
} from "./recipes";
import {
  GRAMS_FIELD,
  isMealEstimateField,
  lineGrams,
  MEAL_ESTIMATE_FIELDS,
  MEAL_ESTIMATE_GRAMS,
} from "./meal-estimate";
import { sourcesOf } from "./source";
import { createWayVerb } from "./way-verbs";
import { wayLabels, type NamedWay } from "./ways";

export type Shelved =
  | {
      ok: true;
      did: "made" | "updated" | "same";
      itemId: string;
      name: string;
      /** Its dish, when it is one of its ricette (change 2026-12-24-recipe-rough). */
      dish?: string;
      /** Which ricetta of the dish, as its chip says it (`wayLabels`); none: a dish made one way. */
      way?: string;
    }
  /**
   * `gone`: not his live voce; `empty`: no line a meal can hold; `taken`: a new meal's name is
   * another meal's; `offer`: that meal, as it would be with this as one more ricetta (`as` «way»).
   */
  | {
      ok: false;
      refused: "gone" | "empty" | "taken";
      name?: string;
      offer?: WayOffer;
    };
/** A dish and its ricette's chips, the one offered last: nothing is written yet. */
export type WayOffer = {
  id: string;
  name: string;
  ways: { id: string; label: string }[];
  /** The one offered, as its chip will say it. */
  label: string;
};

type Line = {
  itemId: string | null;
  productId: string | null;
  formatId: string | null;
  name: string;
  quantity: string;
  unit: string;
};

/** The parts' stored brands no longer offered (`food:brand`): each counts as none (W-252). */
type Gone = ReadonlySet<string>;
const nameOn = (p: Part) => p.partItemId + ":" + storedBrand(p);

/** A part holds the line: its food, and its brand where the meal names one still offered. */
const fits = (p: Part, l: Line, gone: Gone) =>
  p.partItemId === l.itemId &&
  (!storedBrand(p) || storedBrand(p) === l.productId || gone.has(nameOn(p)));
/** The one that names just the line's brand first, a gone one too, else the first that fits. */
function bestFit<T>(xs: readonly T[], ok: (x: T) => boolean, named: (x: T) => boolean) {
  const i = xs.findIndex((x) => ok(x) && named(x));
  return i >= 0 ? i : xs.findIndex(ok);
}
const names = (p: Part, l: Line) => storedBrand(p) === l.productId;

/** Each line a part at its amount, no part left over (`parts` expanded, MOD-23). */
function sameLines(lines: readonly Line[], parts: readonly Part[], gone: Gone): boolean {
  if (lines.length !== parts.length) return false;
  const left = [...parts];
  return lines.every((l) => {
    const i = bestFit(
      left,
      (p) => fits(p, l, gone) && Number(p.quantity) === Number(l.quantity),
      (p) => names(p, l),
    );
    return i >= 0 && !!left.splice(i, 1).length;
  });
}

/** The voce's lines as the meal's: a part that holds a line keeps its presets, at the line's amount. */
function partsFrom(
  lines: readonly Line[],
  old: readonly Part[],
  gone: Gone = new Set(),
): Part[] {
  const left = [...old];
  return lines.map((l) => {
    const i = bestFit(
      left,
      (p) => fits(p, l, gone),
      (p) => names(p, l),
    );
    const was = i < 0 ? null : left.splice(i, 1)[0]!;
    if (was) return { ...was, quantity: l.quantity };
    return {
      partItemId: l.itemId!,
      quantity: l.quantity,
      unit: l.unit,
      defaults: {
        ...(l.productId ? { preferredProduct: l.productId } : {}),
        ...(l.formatId ? { preferredFormat: l.formatId } : {}),
      },
    };
  });
}

/**
 * A meal's lines from the voce's, the meals it holds kept (MOD-23): each stays while the voce
 * still has its foods × k (more of one is the meal's own); the rest are its own lines. One with a
 * food gone or lowered is let go, its foods the meal's own with their presets (Q-568 (a)).
 */
function keepHeld(
  lines: readonly Line[],
  own: readonly Part[],
  isMeal: (id: string) => boolean,
  partsOf: (id: string) => readonly Part[] | null,
  gone: Gone,
): Part[] {
  let left = lines.map((l) => ({ ...l, q: Number(l.quantity) }));
  const kept: Part[] = [];
  const freed: Part[] = [];
  for (const p of own.filter((x) => isMeal(x.partItemId))) {
    const foods = expandParts(p.partItemId, partsOf);
    const after = left.map((l) => ({ ...l }));
    const all = foods.every((f) => {
      const need = Number(f.quantity ?? 0) * Number(p.quantity ?? 1);
      const at = bestFit(
        after,
        (x) => fits(f, x, gone) && x.q >= need - 0.005,
        (x) => names(f, x),
      );
      if (at >= 0) after[at]!.q -= need;
      return at >= 0;
    });
    if (all) {
      kept.push(p);
      left = after;
    } else freed.push(...foods);
  }
  const rest = left
    .filter((l) => l.q > 0.005)
    .map((l) => ({ ...l, quantity: String(+l.q.toFixed(2)) }));
  return [
    ...kept,
    ...partsFrom(rest, [...own.filter((p) => !isMeal(p.partItemId)), ...freed], gone),
  ];
}

const round = (n: number) => String(+n.toFixed(4));

/**
 * The voce's lines a meal can hold: its cibi's, and each stima of the saved meal, × k. A stima's
 * line names no item: found by its name, or as the only one on both sides (renamed since).
 */
function heldLines(
  lines: readonly Line[],
  held: readonly { id: string; name: string }[],
): Line[] {
  const left = [...held];
  const bare = lines.filter((l) => l.itemId === null).length;
  return lines.flatMap((l) => {
    if (l.itemId !== null) return [l];
    const same = left.findIndex((h) => h.name.toLowerCase() === l.name.toLowerCase());
    const i = same < 0 && bare === 1 && held.length === 1 ? 0 : same;
    const [mealEstimate] = i < 0 ? [] : left.splice(i, 1);
    return mealEstimate
      ? [
          {
            ...l,
            itemId: mealEstimate.id,
            quantity: round(Number(l.quantity) / MEAL_ESTIMATE_GRAMS),
          },
        ]
      : [];
  });
}

/**
 * A new meal's name: the voce's label, else its foods' names as far as the Elenco's 40
 * characters take whole names (the box's dish, `boxes.ts` `mealContents`).
 */
function nameOf(label: string, lines: readonly Line[]): string {
  if (label.trim()) return label.trim().slice(0, NAME_MAX).trim();
  let name = "";
  for (const n of lines.map((l) => l.name.trim()).filter(Boolean)) {
    const next = name ? name + ", " + n : n;
    if (next.length > NAME_MAX) break;
    name = next;
  }
  return name || (lines[0]?.name.trim().slice(0, NAME_MAX).trim() ?? "");
}

/**
 * The names a new ricetta may take, the first one free: its dish's, then what is new in it — the
 * foods the old one had not, else the amounts that changed («Porridge, Mandorle», «Porridge, Avena
 * 80 g») — as far as the Elenco's 40 characters take whole names; then the dish's with a number. The
 * day's title is the ricetta's own name, so it says the dish. Held on its chip, it is changed.
 */
const amount = (q: string) => String(Number(q)).replace(".", ",");
function* wayNames(
  dish: string,
  lines: readonly Line[],
  was: readonly Part[],
  mealEstimates: { has: (id: string) => boolean },
) {
  const had = (l: Line) => was.filter((p) => p.partItemId === l.itemId);
  const added = lines.filter((l) => had(l).length === 0).map((l) => l.name.trim());
  const moved = lines
    .filter((l) => !had(l).some((p) => Number(p.quantity) === Number(l.quantity)))
    .map((l) =>
      mealEstimates.has(l.itemId!)
        ? `${l.name.trim()} × ${amount(l.quantity)}`
        : `${l.name.trim()} ${amount(l.quantity)} ${l.unit}`,
    );
  for (const said of added.length ? [added, moved] : [moved]) {
    let name = dish;
    for (const s of said) if ((name + ", " + s).length <= NAME_MAX) name += ", " + s;
    if (name !== dish) yield name;
  }
}
function* numbered(name: string) {
  for (let n = 2; n < 100; n++) yield name.slice(0, NAME_MAX - 3).trim() + " " + n;
}

/** The names a ricetta offered may take, no food telling it apart: its day's, never a number of its own (W-56). */
function* dayNames(day: string) {
  const said = (month: "short" | "long", year: object = {}) =>
    new Intl.DateTimeFormat("it-IT", {
      day: "numeric",
      month,
      ...year,
      timeZone: "UTC",
    }).format(new Date(day + "T00:00:00Z"));
  yield said("short");
  yield said("long");
  yield said("long", { year: "numeric" });
  yield* numbered(said("short"));
}

/**
 * The ricetta `id` as its dish's chips say it, the first too, whose row is the dish's own (W-159);
 * null for a dish made one way. Read after the write: its foods as they are now.
 */
async function wayOf(w: Writer, id: string) {
  const read = await readRecipeFamily(w.db, w.owner);
  const own = read.family.get(id);
  const dishId = own && levelOf(own.catalog) === 1 && own.parentId ? own.parentId : id;
  if (![...read.family.values()].some((x) => x.parentId === dishId)) return null;
  const said = await dishWays(w, dishId, read);
  return said && { dish: said.dish, way: said.labels.get(id)! };
}

/** A dish's ricette and what each chip says, with one `coming` too when it is offered; the family as just read. */
async function dishWays(
  w: Writer,
  dishId: string,
  {
    family,
    partsOf,
  }: Pick<Awaited<ReturnType<typeof readRecipeFamily>>, "family" | "partsOf">,
  coming?: NamedWay,
) {
  const dish = family.get(dishId)?.name;
  const ids = [
    dishId,
    ...[...family.keys()].filter((x) => family.get(x)!.parentId === dishId),
  ];
  if (!dish) return null;
  const ways = ids.map((x) => ({ id: x, parts: expandParts(x, partsOf) }));
  const foods = [...new Set(ways.flatMap((x) => x.parts.map((p) => p.partItemId)))];
  const named = foods.length
    ? await w.db
        .select({ id: catalogItems.id, name: catalogItems.name })
        .from(catalogItems)
        .where(and(ownedBy(catalogItems, w.owner), inArray(catalogItems.id, foods)))
    : [];
  const names = new Map(named.map((f) => [f.id, f.name]));
  const [first] = await w.db
    .select({ text: catalogValues.text })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, dishId),
        eq(catalogValues.field, WAY_FIELD),
      ),
    );
  const labels = wayLabels(dish, [
    ...ways.map((x) => ({
      id: x.id,
      name: (x.id === dishId ? first?.text : null) ?? family.get(x.id)!.name ?? "",
      foods: x.parts.map((p) => ({
        id: p.partItemId,
        name: names.get(p.partItemId) ?? "",
        quantity: Number(p.quantity ?? 0),
        unit: p.unit ?? "",
      })),
    })),
    ...(coming ? [coming] : []),
  ]);
  return { dish, ids, labels };
}

/** The voce, its label and lines, its stima's totals, in one read; null when not his live one. */
async function readEntryRows(w: Writer, id: string) {
  const { db, owner } = w;
  const its = and(ownedBy(entryLines, owner), eq(entryLines.entryId, id));
  const read = await w.underLock({
    entry: db
      .select({ itemId: entries.itemId, day: entries.day, source: entries.source })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .for("update"),
    lines: db
      .select({
        id: entryLines.id,
        itemId: entryLines.itemId,
        productId: entryLines.productId,
        formatId: entryLines.formatId,
        name: entryLines.name,
        quantity: entryLines.quantity,
        unit: entryLines.unit,
      })
      .from(entryLines)
      .where(its)
      .orderBy(asc(entryLines.position)),
    label: db
      .select({ text: entryValues.text })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, "label"),
        ),
      ),
    // the own numbers of its lines with no food
    numbers: db
      .select({
        field: entryLineValues.field,
        num: entryLineValues.num,
        source: entryLineValues.source,
      })
      .from(entryLineValues)
      .where(
        and(
          ownedBy(entryLineValues, owner),
          inArray(
            entryLineValues.lineId,
            db
              .select({ id: entryLines.id })
              .from(entryLines)
              .where(and(its, isNull(entryLines.itemId))),
          ),
        ),
      ),
  });
  const [e] = read.entry;
  if (!e) return null;
  const lines: (Line & { id: string })[] = read.lines;
  const [label] = read.label;
  // a stima's line: the one with no food, its label numbers per 100 of its amount (FD-92)
  const bare = lines.filter((l) => l.itemId === null);
  const one = bare.length === 1 ? bare[0]! : null;
  const totals: Record<string, string> = {};
  for (const v of one ? read.numbers : [])
    if (isMealEstimateField(v.field))
      totals[v.field] = round((Number(v.num) * Number(one!.quantity)) / 100);
  // an imported line's real grams were its quantity: kept as its weight (W-56)
  const weighs =
    one && lines.length === 1
      ? lineGrams({ quantity: one.quantity, values: {} }, e.source)
      : null;
  if (weighs !== null) totals[GRAMS_FIELD] ??= round(weighs);
  return {
    id,
    itemId: e.itemId,
    day: e.day,
    label: label?.text ?? "",
    lines,
    estimate: one && lines.length === 1 ? totals : null,
    /** Where the stima's numbers come from, by field. */
    sources: one ? sourcesOf(read.numbers) : undefined,
    /** The stima among its foods, if one: its name and totals. */
    beside: one && lines.length > 1 ? { line: one, totals } : null,
  };
}

/** A saved meal's estimate values, null when it is a meal of foods. */
async function savedTotals(w: Writer, id: string) {
  const kept = await savedNumbers(w, id, MEAL_ESTIMATE_FIELDS);
  if (!kept.has(ESTIMATE_MARK)) return null;
  return Object.fromEntries(
    [...kept].flatMap(([field, num]) =>
      isMealEstimateField(field) ? [[field, round(Number(num))]] : [],
    ),
  );
}

/**
 * The stima among a new meal's foods as a saved one the meal holds, so its typed numbers go with
 * it: the one of its name with its numbers, else made; a name another meal has takes the day too
 * («Panino, 25 dic»). Null: every such name is another meal's.
 */
async function heldEstimate(
  w: Writer,
  { beside, day, sources }: Entry & { beside: NonNullable<Entry["beside"]> },
): Promise<Part | null> {
  const { line, totals } = beside;
  const own = nameOf(line.name, [line]);
  for (const name of [own, ...[...dayNames(day)].map((d) => `${own}, ${d}`)]) {
    const twin = await liveTwin(w.db, w.owner, "recipe", name);
    const its = twin && (await savedTotals(w, twin));
    if (twin && !(its && sameTotals(totals, its))) continue;
    const partItemId =
      twin ?? (await within(w, createEstimateRecipeVerb, { name, totals, sources }));
    return { partItemId, quantity: "1", unit: null, defaults: {} };
  }
  return null;
}

/** The voce's foods with the numbers typed beside them as one more, by the saved stima's id. */
const withHeld = (foods: readonly Line[], line: Line, itemId: string): Line[] => [
  ...foods,
  { ...line, itemId, quantity: "1" },
];

const sameTotals = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => b[k] !== undefined && Number(b[k]) === Number(v));

type Entry = NonNullable<Awaited<ReturnType<typeof readEntryRows>>>;

/**
 * A voce with a kept meal's name, which does not bind (W-56): offered as one more ricetta of it, and
 * made only when asked so. One made the same already is that one's. A dish in the archive takes none:
 * it would never be offered.
 */
async function offered(
  w: Writer,
  entry: Entry & { id: string },
  foods: readonly Line[],
  dishId: string,
  name: string,
  as: Asked["as"],
  given: string | null,
): Promise<Shelved> {
  const refused = { ok: false as const, refused: "taken" as const, name };
  const [live] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.id, dishId),
        isNull(catalogItems.archivedAt),
      ),
    );
  if (!live) return refused;
  const { family, partsOf, mealEstimates } = await readRecipeFamily(w.db, w.owner);
  const dish = family.get(dishId)!.name ?? name;
  const ids = [...family.keys()].filter(
    (x) => x === dishId || family.get(x)!.parentId === dishId,
  );
  const typed = foods.length === 0 ? entry.estimate : null;
  const link = (itemId: string) =>
    w.change(entries, eq(entries.id, entry.id), { itemId });
  for (const x of ids) {
    const its = mealEstimates.has(x) ? await savedTotals(w, x) : null;
    const same = typed
      ? its && sameTotals(typed, its)
      : !its && sameLines(foods, expandParts(x, partsOf), new Set());
    if (!same) continue;
    await link(x);
    return { ok: true, did: "same", itemId: x, name: family.get(x)!.name ?? "", dish };
  }
  const names = () =>
    typed
      ? [...dayNames(entry.day)]
      : [
          ...wayNames(
            dish,
            foods,
            mealEstimates.has(dishId) ? [] : expandParts(dishId, partsOf),
            mealEstimates,
          ),
          ...dayNames(entry.day),
        ];
  if (as !== "way") {
    const used = new Set(ids.map((x) => (family.get(x)!.name ?? "").toLowerCase()));
    const free = names().find((n) => !used.has(n.toLowerCase())) ?? name;
    const coming = {
      id: "",
      name: free,
      foods: foods.map((l) => ({
        id: l.itemId!,
        name: l.name,
        quantity: Number(l.quantity),
        unit: l.unit,
      })),
    };
    const said = await dishWays(w, dishId, { family, partsOf }, coming);
    const ways = said!.ids.map((x) => ({ id: x, label: said!.labels.get(x)! }));
    return {
      ...refused,
      offer: { id: dishId, name: dish, ways, label: said!.labels.get("")! },
    };
  }
  for (const called of names()) {
    const way = { dishId, name: called, fromId: dishId };
    const made = await within(w, createWayVerb, way, given);
    if (made === "gone") return { ok: false, refused: "gone" };
    if (made === "taken") continue;
    if (typed) {
      const lines = [{ ...mealEstimateLine(called, typed), sources: entry.sources }];
      const checked = { lines, estimate: true, whole: true };
      await within(w, replaceRecipeVerb, { id: made.id, name: called, checked });
    } else {
      // copied from a ricetta of typed numbers, those are not its foods'
      if (mealEstimates.has(dishId))
        await w.drop(
          catalogValues,
          and(
            eq(catalogValues.itemId, made.id),
            inArray(catalogValues.field, [ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS]),
          )!,
        );
      await within(w, setRecipePartsVerb, { id: made.id, parts: partsFrom(foods, []) });
    }
    await link(made.id);
    return { ok: true, did: "made", itemId: made.id, name: called, dish };
  }
  return refused;
}

type Asked = { id: string; as?: "auto" | "way" | undefined };

export const toLibraryVerb = defineVerb({
  name: "toLibrary",
  /**
   * «auto»: the foods pick — the same ones, its ricetta; others, a new one. «way»: the same, and with
   * a kept meal's name it is one more ricetta of it (`offer`, W-56). None, always its ricetta (a
   * change stored before).
   */
  input: z.object({ id: z.string(), as: z.enum(["auto", "way"]).optional() }),
  write: async (w, asked, given): Promise<Shelved> => {
    const done = await shelve(w, asked, given);
    const way = done.ok ? await wayOf(w, done.itemId) : null;
    return way ? { ...done, ...way } : done;
  },
});

async function shelve(
  w: Writer,
  { id, as }: Asked,
  given: string | null,
): Promise<Shelved> {
  const entry = await readEntryRows(w, id);
  if (!entry) return { ok: false, refused: "gone" };
  const { family, partsOf, mealEstimates } = await readRecipeFamily(w.db, w.owner);
  const linked = entry.itemId && family.has(entry.itemId) ? entry.itemId : null;
  // a stima of a saved stima's name may be that one's: no second of one name (W-159)
  const called = !linked && entry.estimate && nameOf(entry.label, entry.lines);
  const twin = called ? await liveTwin(w.db, w.owner, "recipe", called) : null;
  const alike = twin && mealEstimates.has(twin) ? twin : null;
  const saved = linked ?? alike;
  const savedEst = saved ? await savedTotals(w, saved) : null;
  const held = saved && !savedEst ? expandParts(saved, partsOf) : [];
  let foods = heldLines(
    entry.lines,
    held.flatMap((p) =>
      mealEstimates.has(p.partItemId)
        ? [{ id: p.partItemId, name: family.get(p.partItemId)!.name ?? "" }]
        : [],
    ),
  );
  // numbers typed beside them, held by no part of its meal: a part too, never left out unsaid (W-56)
  if (saved && entry.beside && foods.length < entry.lines.length) {
    const { beside } = entry;
    const part = await heldEstimate(w, { ...entry, beside });
    const { line } = beside;
    if (!part) return { ok: false, refused: "taken", name: line.name };
    foods = withHeld(foods, line, part.partItemId);
  }
  // a pasto of one stima × k is that pasto's voce, not a stima's
  const estimate = foods.length > 0 ? null : entry.estimate;
  if (!estimate && foods.length === 0) return { ok: false, refused: "empty" };
  // its own saved meal, of the same kind (a stima's a saved stima)
  if (saved && !!estimate === !!savedEst) {
    const [row] = await w.db
      .select({ name: catalogItems.name })
      .from(catalogItems)
      .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, saved)));
    const name = row!.name;
    const done = { ok: true as const, itemId: saved, name };
    if (estimate) {
      const same = sameTotals(estimate, savedEst!);
      // of its name alone: other numbers stay on the day, never over the saved ones
      if (alike && !same) return offered(w, entry, foods, saved, name, as, given);
      if (alike && !entry.itemId)
        await within(w, linkEntryItemVerb, { id, itemId: saved });
      if (same) return { ...done, did: "same" };
      await within(w, replaceRecipeVerb, {
        id: saved,
        name,
        checked: {
          lines: [{ ...mealEstimateLine(name, estimate), sources: entry.sources }],
          estimate: true,
          whole: true,
        },
      });
      return { ...done, did: "updated" };
    }
    if (sameLines(foods, held, new Set())) return { ...done, did: "same" };
    const gone = new Set([...(await goneBrandLines(w.db, w.owner, held))].map(nameOn));
    if (sameLines(foods, held, gone)) return { ...done, did: "same" };
    // the dish a new ricetta goes under; one archived takes none: it would never be offered
    const { catalog, parentId } = family.get(saved)!;
    const dishId = levelOf(catalog) === 1 && parentId ? parentId : saved;
    const [dish] = as
      ? await w.db
          .select({ id: catalogItems.id, name: catalogItems.name })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, w.owner),
              eq(catalogItems.id, dishId),
              isNull(catalogItems.deletedAt),
              isNull(catalogItems.archivedAt),
            ),
          )
      : [];
    let asNew = false;
    if (dish) {
      // made as another ricetta of the dish already: the voce is that one's
      const made = [...family.keys()].find(
        (x) =>
          (x === dishId || family.get(x)!.parentId === dishId) &&
          sameLines(foods, expandParts(x, partsOf), gone),
      );
      if (made) {
        await w.change(entries, eq(entries.id, id), { itemId: made });
        const called = family.get(made)!.name ?? "";
        return { ok: true, did: "same", itemId: made, name: called, dish: dish.name };
      }
      const set = (xs: (string | null)[]) => [...new Set(xs)].sort().join();
      asNew = set(foods.map((l) => l.itemId)) !== set(held.map((p) => p.partItemId));
    }
    const parts = keepHeld(
      foods,
      partsOf(saved)!,
      (x) => partsOf(x) !== null,
      partsOf,
      gone,
    );
    if (!dish || !asNew) {
      await within(w, setRecipePartsVerb, { id: saved, parts });
      return { ...done, did: "updated", ...(dish ? { dish: dish.name } : {}) };
    }
    const names = wayNames(dish.name, foods, held, mealEstimates);
    for (const called of [...names, ...numbered(dish.name)]) {
      const way = { dishId: dish.id, name: called, fromId: saved };
      const made = await within(w, createWayVerb, way, given);
      if (made === "gone") return { ok: false, refused: "gone" };
      if (made === "taken") continue;
      await within(w, setRecipePartsVerb, { id: made.id, parts });
      await w.change(entries, eq(entries.id, id), { itemId: made.id });
      return { ok: true, did: "made", itemId: made.id, name: called, dish: dish.name };
    }
    return { ok: false, refused: "taken", name: dish.name };
  }
  // renamed as a stima, its label is that line's name, not the whole meal's
  const { beside } = entry;
  const label = beside && entry.label === beside.line.name ? "" : entry.label;
  const checked = recipeName(nameOf(label, estimate || beside ? entry.lines : foods));
  if (!checked.ok) return { ok: false, refused: "empty" };
  const { name } = checked;
  // asked once already, of a rough one linked to none
  const another = called === name ? twin : await liveTwin(w.db, w.owner, "recipe", name);
  if (another && !beside) return offered(w, entry, foods, another, name, as, given);
  // offered, nothing is written before the tick: the typed numbers are a part with no id yet
  if (another && beside && as !== "way") {
    const all = withHeld(foods, beside.line, "");
    return offered(w, entry, all, another, name, as, given);
  }
  const besideHeld = beside && (await heldEstimate(w, { ...entry, beside }));
  if (beside && !besideHeld)
    return { ok: false, refused: "taken", name: beside.line.name };
  if (another && beside) {
    const all = withHeld(foods, beside.line, besideHeld!.partItemId);
    return offered(w, entry, all, another, name, as, given);
  }
  const made = estimate
    ? await within(
        w,
        createEstimateRecipeVerb,
        { name, totals: estimate, sources: entry.sources },
        given,
      )
    : await within(w, createRecipeVerb, { name, lines: [], basedOnId: null }, given);
  if (!estimate)
    await within(w, setRecipePartsVerb, {
      id: made,
      parts: [...(besideHeld ? [besideHeld] : []), ...partsFrom(foods, [])],
    });
  // shortcut: a voce still naming another item (a meal deleted since) keeps that link, as
  // `linkEntryItem` links only a voce with none; upgrade when a voce's link can be changed.
  if (!entry.itemId) await within(w, linkEntryItemVerb, { id, itemId: made });
  // it named the stima it was before its foods: the whole is this new meal's
  else if (beside) await w.change(entries, eq(entries.id, id), { itemId: made });
  return { ok: true, did: "made", itemId: made, name };
}

/**
 * «Nell'Elenco» on the voce `id`; `made`: the id a new saved meal takes (ADR-0070); `as` «auto»:
 * the foods pick the ricetta, «way» too under a kept meal of its name (`toLibraryVerb`).
 */
export async function toLibrary(
  db: Db,
  owner: Owner,
  id: string,
  made?: string,
  as?: "auto" | "way",
): Promise<Shelved> {
  const input = { id, ...(as ? { as } : {}) };
  const r = await run(db, owner, toLibraryVerb, input, made ? { id: made } : {});
  return r.ok ? r.value : { ok: false, refused: "gone" };
}
