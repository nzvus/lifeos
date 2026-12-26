/**
 * core/held.ts — the server sends the phone only what it does not hold (ADR-0066, Q-497 (b);
 * his W-185: «dimostrarmi che la velocità… è veramente quella minima… su tutte le aggiunte, su
 * tutte le modifiche»). It is `db/conditional.ts` one level up: there the database sends the
 * server only the rows it lacks, here a page sends the phone only the pieces it lacks.
 *
 * A list a page hands to the phone (the add's 225 things: 507 KB of the 733 a tap answered) goes
 * as its mark (the md5 of its pieces' marks) and, when the phone lacks it, each piece's mark in
 * order with the pieces themselves. The phone says which lists it holds (a cookie of marks);
 * the server remembers the pieces of the lists it sent, so a list that changed in one piece
 * costs that piece. Anything not known — a first load, another server, a mark it forgot — is
 * answered whole: never less than the phone needs.
 *
 * A big piece that changed in a few numbers goes as its difference from a piece the phone holds
 * (`Change`): a gym session moves the day's targets, so each pasto's voto changes and nothing else
 * of its row does (W-250: 60 of the 145 KB back were three such rows).
 */
import { createHash } from "node:crypto";

/**
 * A list as it travels: `m` alone when the phone holds it; else its pieces' marks (`ms`, or `as`:
 * the ones of a held list, `out` of them from `at` on replaced by `put`) and the new pieces.
 */
export type Held<T> = {
  m: string;
  ms?: string[];
  as?: { of: string; at: number; out: number; put: string[] };
  add?: Record<string, T>;
  /** Big pieces as their difference from one held: `of` its mark, `to` what changes in it. */
  by?: Record<string, { of: string; to: Change }>;
};

/**
 * What makes a value out of an older one: `set` the fields that are new or go whole, `in` the
 * ones changed inside, `out` the ones gone; a list's fields are its places, `n` its new length.
 */
export type Change = {
  set?: Record<string, unknown>;
  in?: Record<string, Change>;
  out?: string[];
  n?: number;
};

/** A piece's text this long is sent as a difference when it can; a shorter one goes whole. */
const BIG = 1000;

/** What the request says of the phone: asked by the app's own script (not a page load), and the marks it holds. */
type Phone = { flight: boolean; has: ReadonlySet<string> };

/** The pieces of the lists this server sent, by list mark; the oldest leave first. */
type HeldMemory = {
  get: (mark: string) => readonly string[] | undefined;
  set: (mark: string, pieces: readonly string[]) => void;
  /** A big piece itself, to send the next one as its difference; undefined when forgotten. */
  piece: (mark: string) => unknown;
  keep: (mark: string, piece: unknown, size: number) => void;
};

const HELD_MARK = /^[0-9a-f]{12}$/;

/** `room`: how much text the big pieces kept may be, in characters. */
export function heldMemory(max = 400, room = 8_000_000): HeldMemory {
  const map = new Map<string, readonly string[]>();
  const big = new Map<string, { piece: unknown; size: number }>();
  let used = 0;
  return {
    get: (mark) => map.get(mark),
    set: (mark, pieces) => {
      map.delete(mark);
      map.set(mark, pieces);
      for (const k of map.keys()) {
        if (map.size <= max) break;
        map.delete(k);
      }
    },
    piece: (mark) => big.get(mark)?.piece,
    keep: (mark, piece, size) => {
      used += size - (big.get(mark)?.size ?? 0);
      big.delete(mark);
      big.set(mark, { piece, size });
      for (const [k, v] of big) {
        if (used <= room) break;
        big.delete(k);
        used -= v.size;
      }
    },
  };
}

/** A value's text: its JSON, a number that is not one kept apart from null. */
const textOf = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    typeof v === "number" && !Number.isFinite(v) ? `\u0000${v}` : v,
  ) ?? "\u0000undefined";

const markText = (text: string): string =>
  createHash("md5").update(text, "utf8").digest("hex").slice(0, 12);

/** A value's mark: 12 characters of the md5 of its text. */
export const markOf = (value: unknown): string => markText(textOf(value));

type Fields = Record<string, unknown>;
const plain = (v: unknown): v is Fields =>
  v !== null &&
  typeof v === "object" &&
  (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);

/**
 * What makes `next` out of `old`; undefined when nothing does, null when only the whole can (not
 * two of a kind, or the fields' order would not come back: a list drawn by its keys keeps it).
 */
export function changeOf(old: unknown, next: unknown): Change | null | undefined {
  if (Object.is(old, next)) return undefined;
  if (!plain(old) || !plain(next) || Array.isArray(old) !== Array.isArray(next))
    return null;
  // a field with no value does not travel: on the phone it is not there
  const has = (v: Fields) => Object.keys(v).filter((k) => v[k] !== undefined);
  const was = has(old);
  const keys = has(next);
  if (was.filter((k) => next[k] !== undefined).some((k, i) => keys[i] !== k)) return null;
  const change: Change = {};
  const out = was.filter((k) => next[k] === undefined);
  if (Array.isArray(next)) {
    if (keys.length !== next.length) return null;
    if (next.length !== (old as unknown as unknown[]).length) change.n = next.length;
  } else if (out.length) change.out = out;
  for (const k of keys) {
    const c = old[k] === undefined ? null : changeOf(old[k], next[k]);
    if (c === null) (change.set ??= {})[k] = next[k];
    else if (c) (change.in ??= {})[k] = c;
  }
  return Object.keys(change).length ? change : undefined;
}

/** The marks a cookie's text holds; anything that is not a mark is dropped. */
export const heldMarks = (text: string | undefined): Set<string> =>
  new Set((text ?? "").split(".").filter((m) => HELD_MARK.test(m)));

export function holdList<T>(
  list: readonly T[],
  phone: Phone,
  memory: HeldMemory,
): Held<T> {
  const texts = list.map(textOf);
  const ms = texts.map(markText);
  const m = markOf(ms);
  memory.set(m, ms);
  ms.forEach((k, i) => {
    if (texts[i]!.length >= BIG) memory.keep(k, list[i], texts[i]!.length);
  });
  const whole = () => {
    const add: Record<string, T> = {};
    list.forEach((v, i) => (add[ms[i]!] = v));
    return { m, ms, add };
  };
  if (!phone.flight) return whole();
  if (phone.has.has(m)) return { m };
  const known = new Set<string>();
  for (const mark of phone.has) for (const p of memory.get(mark) ?? []) known.add(p);
  if (known.size === 0) return whole();
  // the big pieces held, by whose they are: each is compared with its own older ones only
  const olds = new Map<unknown, string[]>();
  for (const k of known) {
    const piece = memory.piece(k);
    if (piece === undefined) continue;
    const who = whose(piece);
    olds.set(who, [...(olds.get(who) ?? []), k]);
  }
  const add: Record<string, T> = {};
  const by: NonNullable<Held<T>["by"]> = {};
  list.forEach((v, i) => {
    const k = ms[i]!;
    if (known.has(k)) return;
    const size = texts[i]!.length;
    const change = size < BIG ? null : nearest(v, size, olds.get(whose(v)), memory);
    if (change) by[k] = change;
    else add[k] = v;
  });
  const as = alike(ms, phone, memory);
  return {
    m,
    ...(as ? { as } : { ms }),
    add,
    ...(Object.keys(by).length ? { by } : {}),
  };
}

/** The marks as a held list's with one stretch replaced, when that is under half of them. */
function alike(ms: readonly string[], phone: Phone, memory: HeldMemory) {
  let best: Held<never>["as"];
  let least = ms.length / 2;
  for (const of of phone.has) {
    const old = memory.get(of);
    if (!old) continue;
    const both = Math.min(old.length, ms.length);
    let at = 0;
    while (at < both && old[at] === ms[at]) at++;
    let end = 0;
    while (end < both - at && old.at(-1 - end) === ms.at(-1 - end)) end++;
    const put = ms.slice(at, ms.length - end);
    // the mark it leans on costs as much as a few of these
    if (put.length + 2 >= least) continue;
    best = { of, at, out: old.length - at - end, put };
    least = put.length + 2;
  }
  return best;
}

/** Whose piece it is: its `id` or `key`, or the name a pair begins with; undefined when it says none. */
const whose = (piece: unknown): unknown =>
  Array.isArray(piece)
    ? piece[0]
    : ((piece as Fields | null)?.id ?? (piece as Fields | null)?.key);

/** The shortest difference from one of its newest older selves, when it is under half the piece. */
function nearest(
  piece: unknown,
  size: number,
  olds: readonly string[] = [],
  memory: HeldMemory,
) {
  let best: { of: string; to: Change } | null = null;
  let least = size / 2;
  for (const of of olds.slice(-8)) {
    const old = memory.piece(of);
    const to = changeOf(old, piece);
    const long = to ? textOf(to).length : least;
    // `old` is the page's own value, not a copy: changed since it was sent, it is not the phone's
    if (!to || long >= least || markOf(old) !== of) continue;
    best = { of, to };
    least = long;
  }
  return best;
}
