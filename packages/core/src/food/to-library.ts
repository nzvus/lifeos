/**
 * core/food/to-library.ts — «Nell'Elenco» (W-56, Q-263 (a)): one verb on every food voce (the
 * verbs' table's `toLibrary`), doing what its kind needs, read from its rows, never its type:
 * a voce of a saved meal whose lines changed → that meal's lines written again as the voce's
 * (a meal it holds kept while the voce holds its foods, MOD-23);
 * lines with no saved meal → a new saved meal of those lines, named as the voce, the voce
 * linked to it; a stima (one line, no food) → a saved stima of its totals, its price and micros
 * too, linked; a stima its saved meal holds is that line × k (W-56). The same
 * lines (or totals) as its saved meal → nothing written (`same`). Every write is an existing
 * verb run on this verb's Writer (`within`): `createRecipe`, `setRecipeParts`,
 * `createEstimateRecipe`, `replaceRecipe`, `linkEntryItem` (PAT-24). The new meal's id is the
 * command's (ADR-0070).
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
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
import { goneBrandLines, storedBrand } from "../catalog/offered";
import { linkEntryItemVerb } from "../entries/write";
import { defineVerb, run, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { stimaLine } from "./meal";
import {
  createEstimateRecipeVerb,
  createRecipeVerb,
  ESTIMATE_MARK,
  readRecipeFamily,
  recipeName,
  replaceRecipeVerb,
  setRecipePartsVerb,
} from "./recipes";
import { isStimaField, STIMA_FIELDS, STIMA_GRAMS } from "./stima";

export type Shelved =
  | { ok: true; did: "made" | "updated" | "same"; itemId: string; name: string }
  /**
   * `gone`: not his live voce; `empty`: no line a meal can hold; `taken`: a new meal's name is
   * another meal's; `kin`: a meal it holds (MOD-23) lost or lowered a food: changed in the Elenco.
   */
  | { ok: false; refused: "gone" | "empty" | "taken" | "kin"; name?: string };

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
 * A meal's lines from the voce's, its parent lines kept (MOD-23): each parent stays while the
 * voce still holds its foods × k (more of one is the meal's own); the rest are its own lines.
 * Null when a parent's food is gone or lowered: changed in the Elenco, where the parent is.
 */
function keepParents(
  lines: readonly Line[],
  own: readonly Part[],
  isMeal: (id: string) => boolean,
  partsOf: (id: string) => readonly Part[] | null,
  gone: Gone,
): Part[] | null {
  const left = lines.map((l) => ({ ...l, q: Number(l.quantity) }));
  const parents = own.filter((p) => isMeal(p.partItemId));
  for (const p of parents)
    for (const f of expandParts(p.partItemId, partsOf)) {
      const need = Number(f.quantity ?? 0) * Number(p.quantity ?? 1);
      const l =
        left[
          bestFit(
            left,
            (x) => fits(f, x, gone) && x.q >= need - 0.005,
            (x) => names(f, x),
          )
        ];
      if (!l) return null;
      l.q -= need;
    }
  const rest = left
    .filter((l) => l.q > 0.005)
    .map((l) => ({ ...l, quantity: String(+l.q.toFixed(2)) }));
  return [
    ...parents,
    ...partsFrom(
      rest,
      own.filter((p) => !isMeal(p.partItemId)),
      gone,
    ),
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
    const [stima] = i < 0 ? [] : left.splice(i, 1);
    return stima
      ? [{ ...l, itemId: stima.id, quantity: round(Number(l.quantity) / STIMA_GRAMS) }]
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

/** The voce, its label and lines, its stima's totals; null when not his live one. */
async function readEntryRows(w: Writer, id: string) {
  const [e] = await w.db
    .select({ itemId: entries.itemId })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id), isNull(entries.deletedAt)))
    .for("update");
  if (!e) return null;
  const lines: (Line & { id: string })[] = await w.db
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
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)))
    .orderBy(asc(entryLines.position));
  const [label] = await w.db
    .select({ text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, w.owner),
        eq(entryValues.entryId, id),
        eq(entryValues.field, "label"),
      ),
    );
  // a stima: one line with no food, its label numbers per 100 of its amount (FD-92)
  const one = lines.length === 1 && lines[0]!.itemId === null ? lines[0]! : null;
  const per100 = one
    ? await w.db
        .select({ field: entryLineValues.field, num: entryLineValues.num })
        .from(entryLineValues)
        .where(and(ownedBy(entryLineValues, w.owner), eq(entryLineValues.lineId, one.id)))
    : [];
  const totals: Record<string, string> = {};
  for (const v of per100)
    if (isStimaField(v.field))
      totals[v.field] = round((Number(v.num) * Number(one!.quantity)) / 100);
  return {
    itemId: e.itemId,
    label: label?.text ?? "",
    lines,
    estimate: one ? totals : null,
  };
}

/** A saved meal's estimate values, null when it is a meal of foods. */
async function savedTotals(w: Writer, id: string) {
  const rows = await w.db
    .select({ field: catalogValues.field, num: catalogValues.num })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, id),
        inArray(catalogValues.field, [ESTIMATE_MARK, ...STIMA_FIELDS]),
      ),
    );
  if (!rows.some((r) => r.field === ESTIMATE_MARK)) return null;
  return Object.fromEntries(
    rows.flatMap((r) => (isStimaField(r.field) ? [[r.field, round(Number(r.num))]] : [])),
  );
}

const sameTotals = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => b[k] !== undefined && Number(b[k]) === Number(v));

export const toLibraryVerb = defineVerb({
  name: "toLibrary",
  input: z.object({ id: z.string() }),
  write: async (w, { id }, given): Promise<Shelved> => {
    const entry = await readEntryRows(w, id);
    if (!entry) return { ok: false, refused: "gone" };
    const { family, partsOf, stime } = await readRecipeFamily(w.db, w.owner);
    const saved = entry.itemId && family.has(entry.itemId) ? entry.itemId : null;
    const savedEst = saved ? await savedTotals(w, saved) : null;
    const held = saved && !savedEst ? expandParts(saved, partsOf) : [];
    const foods = heldLines(
      entry.lines,
      held.flatMap((p) =>
        stime.has(p.partItemId)
          ? [{ id: p.partItemId, name: family.get(p.partItemId)!.name ?? "" }]
          : [],
      ),
    );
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
        if (sameTotals(estimate, savedEst!)) return { ...done, did: "same" };
        await within(w, replaceRecipeVerb, {
          id: saved,
          name,
          checked: { lines: [stimaLine(name, estimate)], estimate: true, whole: true },
        });
        return { ...done, did: "updated" };
      }
      if (sameLines(foods, held, new Set())) return { ...done, did: "same" };
      const gone = new Set([...(await goneBrandLines(w.db, w.owner, held))].map(nameOn));
      if (sameLines(foods, held, gone)) return { ...done, did: "same" };
      const parts = keepParents(
        foods,
        partsOf(saved)!,
        (x) => partsOf(x) !== null,
        partsOf,
        gone,
      );
      if (!parts) return { ok: false, refused: "kin", name };
      await within(w, setRecipePartsVerb, { id: saved, parts });
      return { ...done, did: "updated" };
    }
    const checked = recipeName(nameOf(entry.label, estimate ? entry.lines : foods));
    if (!checked.ok) return { ok: false, refused: "empty" };
    const { name } = checked;
    if (await liveTwin(w.db, w.owner, "recipe", name))
      return { ok: false, refused: "taken", name };
    const made = estimate
      ? await within(w, createEstimateRecipeVerb, { name, totals: estimate }, given)
      : await within(w, createRecipeVerb, { name, lines: [], basedOnId: null }, given);
    if (!estimate)
      await within(w, setRecipePartsVerb, { id: made, parts: partsFrom(foods, []) });
    // shortcut: a voce still naming another item (a meal deleted since) keeps that link, as
    // `linkEntryItem` links only a voce with none; upgrade when a voce's link can be changed.
    if (!entry.itemId) await within(w, linkEntryItemVerb, { id, itemId: made });
    return { ok: true, did: "made", itemId: made, name };
  },
});

/** «Nell'Elenco» on the voce `id`; `made`: the id a new saved meal takes (ADR-0070). */
export async function toLibrary(
  db: Db,
  owner: Owner,
  id: string,
  made?: string,
): Promise<Shelved> {
  const r = await run(db, owner, toLibraryVerb, { id }, made ? { id: made } : {});
  return r.ok ? r.value : { ok: false, refused: "gone" };
}
