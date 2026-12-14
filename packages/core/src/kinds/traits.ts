/**
 * core/kinds/traits.ts — what a kind is, read from its declaration, never from its key (MOD-02;
 * the path's step 3, rule 1): a new kind with the same declaration has the trait with no new line.
 */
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
