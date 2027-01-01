/**
 * core/kinds/types.ts — the registry (MOD-01): every type of thing, declared once in one shape
 * (`Type`, `type.ts`). What a declaration leaves out is filled here in plain code, and the whole is
 * checked against `typeSchema` by `types.test.ts`, never on a page: every page reads the registry,
 * and its checker (zod) was 30 KB packed of each. Entry types first, then objects, then signals.
 */
import { SEAL } from "../band/seal";
import { ENTRY_TYPES } from "./entry-types";
import { OBJECT_TYPES } from "./object-types";
import { SIGNAL_TYPES } from "./signal-types";
import type { Type, TypeInput } from "./type";

type Fields = Exclude<Type, { form: "signal" }>["fields"];
const filled = (fields: Extract<TypeInput, { form: "object" }>["fields"] = []): Fields =>
  fields.map((f) => ({ ...f, required: f.required ?? false }));

/** A declaration with its defaults, those of `typeSchema` (`types.test.ts` holds the two equal). */
function complete(t: TypeInput): Type {
  if (t.form === "signal") return t;
  if (t.form === "object") return { ...t, fields: filled(t.fields) };
  const { anchor = "start", relations = [], advised = [] } = t;
  return { ...t, anchor, relations, advised, fields: filled(t.fields) };
}

/** As declared; read through `TYPES`. */
export const DECLARED: readonly TypeInput[] = [
  ...ENTRY_TYPES,
  ...OBJECT_TYPES,
  ...SIGNAL_TYPES,
];
export const TYPES: readonly Type[] = DECLARED.map(complete);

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
