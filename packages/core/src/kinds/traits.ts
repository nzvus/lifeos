/**
 * core/kinds/traits.ts — what a kind is, read from its declaration, never from its key (MOD-02;
 * the path's step 3, rule 1): a new kind with the same declaration has the trait with no new line.
 */
import { CATALOG_TYPES } from "./catalog";
import { classOf, type Kind } from "./kind";

type Declared = Pick<Kind, "composite" | "fields" | "class" | "family">;

/** Its entries are lines of a catalog (a meal's foods): `composite.lines`. */
export const hasLines = (k: Declared) => !!k.composite && "lines" in k.composite;
/** Its entries hold parts (a session's exercises): `composite.children`. */
export const hasParts = (k: Declared) => !!k.composite && "children" in k.composite;
/** It declares the field `key` (a meal's `role`, a weighing's `weightKg`, `servings`, `fasted`). */
export const hasField = (k: Declared, key: string) => k.fields.some((f) => f.key === key);
/** A state held over a span (sleep, a nap; MOD-57). */
export const isState = (k: Declared) => classOf(k) === "state";

/** The number a kind's amount sets: its required number, else its first number. */
export function mainField(kind: Kind): string | null {
  const nums = kind.fields.filter((f) => f.type === "number" || f.type === "integer");
  return (nums.find((f) => f.required) ?? nums[0])?.key ?? null;
}

/**
 * The fields one tap repeats from the last one: what the thing is (a required value, an item of a
 * catalog) and the number it logs. All else was said of that moment (a waist, a yes or no, a
 * score, a night's quality; what a device wrote): left empty, never stored as said now (MOD-12).
 * A span repeats its clock times (Q-508 (a)), so no number; a body's measure that is not required
 * is taken again.
 */
export function repeated(kind: Kind): string[] {
  const taps = kind.shape !== "interval" && classOf(kind) !== "measurement";
  const main = taps ? mainField(kind) : null;
  return kind.fields
    .filter((f) => !f.internal && (f.required || f.type === "ref" || f.key === main))
    .map((f) => f.key);
}

/**
 * A stored catalog is the top of its levels (MOD-21: a brand and a pack climb to their food): some
 * type stored in it declares the family rule `levels` with no parent. A thing made of others (a
 * dish, `lines`) is the top of its ricette, never the food something climbs to.
 */
export const isLevelsRoot = (catalog: string) =>
  CATALOG_TYPES.some(
    (t) =>
      t.storage.table === "catalog_items" &&
      t.storage.catalog === catalog &&
      t.family.rule === "levels" &&
      t.family.parent === null &&
      !t.lines,
  );

/**
 * The stored catalogs whose things are made of `type` (`lines`): a dish and its ricette are made of
 * food (MOD-21), a routine of exercises.
 */
export const madeOf = (type: string): string[] =>
  CATALOG_TYPES.flatMap((t) =>
    t.lines?.type === type && t.storage.table === "catalog_items"
      ? [t.storage.catalog]
      : [],
  );

/**
 * How far down its levels a stored catalog is (MOD-21): 0 the top (the food), 1 the level under
 * it (the brand), 2 the next (the pack); `null` for a catalog with no fixed levels — none, or a
 * tree inside one catalog (money categories, whose parent is their own type).
 */
const levels = new Map<string, number | null>();
export function levelOf(catalog: string): number | null {
  if (!levels.has(catalog)) levels.set(catalog, levelIn(catalog));
  return levels.get(catalog)!;
}
function levelIn(catalog: string): number | null {
  const typeIn = (c: string) =>
    CATALOG_TYPES.find(
      (t) =>
        t.storage.table === "catalog_items" &&
        t.storage.catalog === c &&
        t.family.rule === "levels",
    );
  let t = typeIn(catalog);
  for (let depth = 0; t && t.family.rule === "levels"; depth++) {
    const parent = t.family.parent;
    if (parent === null) return depth;
    if (parent === t.key) return null;
    t = CATALOG_TYPES.find((x) => x.key === parent);
  }
  return null;
}
