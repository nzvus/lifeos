/**
 * One collection (MOD-66, PAT-110; his W-59 «tipizzare, astrarre e uniformare tutto»): the one
 * engine every list of his things goes through — match (the one matcher of `find.ts`, PAT-41),
 * filter (the chips on), order (the type's declared keys, each both ways, PAT-42), cap (10 then
 * «+10» down a list, 6 then «+n» along a row, PAT-40 with W-58). Pure and type-blind (PAT-81):
 * `core/things` gives each row its facts (uses, days near now, preferito, numbers); the caller's
 * registry entry gives the keys. Replaces, as callers move onto it, `find`, `addResults`, the
 * Elenco's `listRows`, `rankNow` and the matchers of `choices.ts`, `FoodSearch`, `LinePicks`.
 */
import { fold, matchScore } from "./find";
import { listWindow } from "./list";

export type CollectionRow = {
  id: string;
  name: string;
  /** The type's other declared search fields' words (aliases, a marca's brand, a barcode). */
  words?: readonly string[];
  /** Its type, a filter chip of its own («food», «recipe»). */
  type?: string;
  /** The other filter chips it belongs to («in casa»). */
  chips?: readonly string[];
  /** Times used (in the window the caller reads). */
  uses?: number;
  /** «Adesso»: the days he logged it within ± 90 min of now, and the days at all (MOD-51). */
  near?: number;
  days?: number;
  /** Its place among his preferiti (0 first), when it is one (MOD-67). */
  fav?: number;
  /** Its numbers for the type's own keys (kcal, voto…); null when it has none. */
  values?: Readonly<Record<string, number | null | undefined>>;
};

export type Way = "down" | "up";

/** The keys every collection knows; any other key is read from the row's `values`. */
export const ADESSO = "adesso";
export const USE = "use";
export const NAME = "name";
export const FAV = "fav";

/** A key's first way: a name from A (↑), everything else from the highest (↓) (PAT-42). */
export const firstWay = (key: string): Way => (key === NAME ? "up" : "down");

/** Sideways rows of his things: 6 tiles, then «+n» adding 6 (PAT-40 with Q-267 (a)). */
export const SIDE_WINDOW = 6;
export const SIDE_STEP = 6;

const byName = (a: CollectionRow, b: CollectionRow) => a.name.localeCompare(b.name, "it");
const last = (x: number | undefined) => x ?? Infinity;

/** How two rows compare on `key` going `way`; equal rows by name. A row with no value is last. */
export function compareOn(key: string, way: Way = firstWay(key)) {
  const w = way === "down" ? 1 : -1;
  return (a: CollectionRow, b: CollectionRow): number => {
    if (key === NAME) return -w * byName(a, b);
    if (key === ADESSO)
      return (
        last(a.fav) - last(b.fav) ||
        w * ((b.near ?? 0) - (a.near ?? 0)) ||
        w * ((b.days ?? 0) - (a.days ?? 0)) ||
        byName(a, b)
      );
    if (key === FAV)
      return last(a.fav) - last(b.fav) || (b.uses ?? 0) - (a.uses ?? 0) || byName(a, b);
    if (key === USE) return w * ((b.uses ?? 0) - (a.uses ?? 0)) || byName(a, b);
    const x = a.values?.[key] ?? null;
    const y = b.values?.[key] ?? null;
    if (x === null || y === null)
      return (x === null ? 1 : 0) - (y === null ? 1 : 0) || byName(a, b);
    return w * (y - x) || byName(a, b);
  };
}

/**
 * How well `query` matches a row: 4 its name is what was typed (a kin's name tapped, §160);
 * then `find.ts`'s 3 · 2 · 1 (the name starts with it · every word matches · through another
 * field); 0 none. Nothing typed: 1.
 */
export function matchOf(query: string, row: CollectionRow): number {
  const q = fold(query);
  if (!q) return 1;
  if (fold(row.name) === q) return 4;
  return matchScore(query, { id: row.id, name: row.name, aliases: row.words ?? [] });
}

/** A row is in when every chip on is its type or one of its chips. */
const inChips = (row: CollectionRow, on: readonly string[]) =>
  on.every((c) => row.type === c || (row.chips ?? []).includes(c));

/** A match by the row's own name (`matchOf`'s 2 and more), not by its other words. */
const BY_NAME = 2;

/**
 * Is a row set apart (PAT-110: a chip like «Disusati») out of the list? Out while its chip is
 * off, unless the search matches its name.
 */
function setApart(
  row: CollectionRow,
  apart: readonly string[],
  on: readonly string[],
  query: string,
): boolean {
  const mine = apart.filter((c) => (row.chips ?? []).includes(c));
  if (mine.length === 0 || mine.some((c) => on.includes(c))) return false;
  return !(fold(query) && matchOf(query, { ...row, words: [] }) >= BY_NAME);
}

/**
 * The rows shown, in order: those in the chips on that the search matches, the best match first
 * when something is typed, then by the key and its way. A row of an `apart` chip is out until
 * that chip is on or the search names it.
 */
export function collect<R extends CollectionRow>(
  rows: readonly R[],
  opts: {
    query?: string;
    chips?: readonly string[];
    sort: string;
    way?: Way;
    /** The chips whose rows are set apart (PAT-110). */
    apart?: readonly string[];
  },
): R[] {
  const by = compareOn(opts.sort, opts.way);
  const on = opts.chips ?? [];
  const apart = opts.apart ?? [];
  return rows
    .filter((r) => inChips(r, on))
    .filter((r) => !setApart(r, apart, on, opts.query ?? ""))
    .map((r) => ({ r, m: matchOf(opts.query ?? "", r) }))
    .filter((x) => x.m > 0)
    .sort((a, b) => b.m - a.m || by(a.r, b.r))
    .map((x) => x.r);
}

/** The cap: down a list (10, «+10») or along a row (6, «+n»), after `taps` taps. */
export const capOf = (total: number, taps: number, along: "down" | "side" = "down") =>
  along === "side"
    ? listWindow(total, taps, SIDE_WINDOW, SIDE_STEP)
    : listWindow(total, taps);
