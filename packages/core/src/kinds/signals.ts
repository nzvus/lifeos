/**
 * core/kinds/signals.ts — the signals as `Signal`s: a view of the registry's signal types
 * (`signal-types.ts`, MOD-01), kept for their callers until they read `Type` (the path's step 3).
 */
import type { KindClass } from "./kind";
import { TYPES } from "./types";

export type Signal = {
  key: string;
  /** His word for it. */
  name: string;
  class: KindClass | null;
  /** Derived from entries (with their keys), typed by him, or read from outside. */
  source: { derived: readonly string[] } | "typed" | "read";
};

export const SIGNALS: readonly Signal[] = TYPES.flatMap((t) =>
  t.form === "signal"
    ? [{ key: t.key, name: t.name, class: t.class, source: t.source }]
    : [],
);

/** What `partOf` reads of an entry: its type, and for a state its start. */
type Picked = { kind: { key: string }; start?: unknown; minute?: number | null };

/**
 * The entries a signal reads, as a test on one entry (MOD-65; the path's step 3, rule 2): its
 * declared entry types, or one named part of them; a signal with `from` takes only a span that
 * starts at or after that minute. An unknown signal or part throws, at the caller's load.
 */
export function partOf(
  signal: string,
  part?: string,
  /** `anyStart`: the caller keeps its own window (a session's night), not the signal's `from`. */
  opts?: { anyStart: true },
): (i: Picked) => boolean {
  const t = TYPES.find((x) => x.key === signal);
  if (t?.form !== "signal" || typeof t.source !== "object")
    throw new Error(`partOf: ${signal} is not a signal derived from entries`);
  const keys = part === undefined ? t.source.derived : t.parts?.[part];
  if (!keys) throw new Error(`partOf: ${signal} has no part ${part}`);
  const from = opts?.anyStart ? undefined : t.from;
  return (i) =>
    keys.includes(i.kind.key) &&
    (from === undefined || (!!i.start && (i.minute ?? 0) >= from));
}
