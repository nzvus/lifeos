/**
 * core/kinds/types.ts — the registry (MOD-01): every type of thing, declared once in one shape
 * (`Type`, `type.ts`) and checked when the module loads — a broken one, or two types with one key,
 * fails every test, not a page. Entry types first, then objects, then signals.
 */
import { SEAL } from "../band/said";
import { ENTRY_TYPES } from "./entry-types";
import { OBJECT_TYPES } from "./object-types";
import { SIGNAL_TYPES } from "./signal-types";
import { typeSchema, type Type } from "./type";

export const TYPES: readonly Type[] = [
  ...ENTRY_TYPES,
  ...OBJECT_TYPES,
  ...SIGNAL_TYPES,
].map((t) => typeSchema.parse(t));

const BY_KEY = new Map(TYPES.map((t) => [t.key, t]));
if (BY_KEY.size !== TYPES.length) {
  const seen = new Set<string>();
  const twice = TYPES.filter((t) => seen.has(t.key) || !seen.add(t.key)).map(
    (t) => t.key,
  );
  throw new Error("two types with one key: " + twice.join(", "));
}

/** The type of a key, whatever its form. */
export const typeOf = (key: string): Type | undefined => BY_KEY.get(key);

/** Whether a device may write rows of a type (`band/said.ts`): a reader asks its text with them. */
export const byDevice = (key: string): boolean => {
  const t = typeOf(key);
  return !!t && "fields" in t && t.fields.some((f) => f.key === SEAL);
};

/** Whether a type is a drink: an entry of so many `ml` and no more (a pasto's are its lines'). */
export const isDrink = (key: string): boolean => {
  const t = typeOf(key);
  if (t?.form !== "entry" || !t.head || t.head === "span") return false;
  return t.head.field === "ml";
};
