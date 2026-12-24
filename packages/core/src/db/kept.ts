/**
 * core/db/kept.ts — a piece is not computed again when nothing it read was written (DT-63,
 * change 2026-12-13-send-changed task 5; his W-185: «su tutte le aggiunte, su tutte le
 * modifiche»; W-187: in `core`, for the web and the local app alike).
 *
 * `kept(db, owner, name, args, compute)` runs `compute` once and keeps its value with the md5
 * of every answer it read (conditional.ts `seen`). Asked again with the same name, owner and
 * arguments, it asks each of those answers' md5 now (`stamp`: no statement at all when the
 * database's write position has not moved) and, all equal, gives the kept value.
 *
 * Why the kept value is the one `compute` would give now — argued, for a `compute` that is
 * (P1) a function of its arguments and of what it reads through `db`, nothing else: no clock,
 * no random number, no value cached elsewhere that hides a read. By induction on its reads, in
 * order: its first statement depends on the arguments alone, so it is the one recorded; its
 * answer's md5 is equal, so (P2, conditional.ts) the answer is; so the second statement is the
 * recorded one; and so on to the value. (P3) An input is the same from the moment a piece took
 * it: its key is asked once per object (`keyed`). P1 is each caller's to keep: its arguments
 * name every input, and a write or a transaction inside it makes it `opaque`, never kept; P3
 * too, and `verify` keys every input again. `verify` (every
 * test database) computes again at each kept answer and throws when the two differ; there the
 * kept value is frozen, so a caller that changes it throws too.
 */
import type { Owner } from "@lifeos/core/identity/owner";
import type { HandleReads } from "./client";
import type { Seen, SeenRead } from "./conditional";
import type { Db } from "./db";
import { onePerProcess } from "./one";

/**
 * What keeping needs of the server: Node's md5 and compare, the reads of a handle and the list
 * of those a computation made (AsyncLocalStorage). Given by `client.ts`, which makes every
 * database of the server (`keepWith`), so this file imports no `node:` module and the device's
 * worker runs the same callers (ADR-0070, W-237 A1): it gives its own for its one database
 * (`keepFor`, `app/device/memory.ts`), where a stamp is a number, another for each answer that
 * differs, and `md5` any text equal only for equal texts. With none given nothing is kept and
 * `kept` computes each time — the same value, by the argument above.
 */
export type KeepTools = {
  md5: (text: string) => string;
  same: (a: unknown, b: unknown) => boolean;
  readsOf: (db: Db) => HandleReads | null;
  seen: { getStore: () => Seen | undefined; run: <T>(s: Seen, f: () => T) => T };
};
let tools: KeepTools | null = null;
/** The server's tools, given once by `client.ts`. */
export function keepWith(given: KeepTools): void {
  tools = given;
}
const own = new WeakMap<object, KeepTools>();
/** One database's own tools, in place of the server's (the device's). */
export function keepFor(db: Db, given: KeepTools): void {
  own.set(db, given);
}

/** Whether this database is a device's, that remembers its answers (`keepFor`). */
export const remembers = (db: Db): boolean => own.has(db);

type Entry = { reads: SeenRead[]; value: unknown };
/** Per database, per name: each name its own room, so a piece kept per row (a food of the
 *  add) never pushes a page's other pieces out. */
const memories = onePerProcess(
  "memories",
  () => new WeakMap<object, Map<string, Map<string, Entry>>>(),
);
/** The most values kept per database and name, unless the caller names more; the oldest used
 *  leave first. */
const MAX = 32;

/** Counts for a measure: values given from memory, and computed. */
export const keptCounts = { kept: 0, computed: 0 };

class Unkeyable extends Error {}

type Keys = WeakMap<object, string>;
/**
 * A value as text, equal only for equal values: a Map, a Set, a Date and a class by name. A value
 * inside it that was an input itself (`keyed`) stands as its key: his foods' estimates are in the
 * judge and in every row's context, and were written out for each (W-237 A1).
 */
function text(v: unknown, out: string[], keyed?: Keys): void {
  const known = typeof v === "object" && v !== null ? keyed?.get(v) : undefined;
  if (known !== undefined) {
    out.push("#", known, ",");
    return;
  }
  if (typeof v === "string") {
    // its length first: no text inside it can end it, and nothing is escaped
    out.push(`"${v.length}:${v}`);
  } else if (v === null || typeof v === "boolean") {
    out.push(String(v));
  } else if (typeof v === "number" || typeof v === "bigint" || v === undefined) {
    out.push(typeof v, String(v));
  } else if (Array.isArray(v)) {
    out.push("[");
    for (const x of v) {
      text(x, out, keyed);
      out.push(",");
    }
    out.push("]");
  } else if (v instanceof Date) {
    out.push("D", String(v.getTime()));
  } else if (v instanceof Map || v instanceof Set) {
    out.push(v instanceof Map ? "M" : "S");
    text([...v], out, keyed);
  } else if (typeof v === "object") {
    const name = (Object.getPrototypeOf(v) as { constructor?: { name?: string } } | null)
      ?.constructor?.name;
    out.push(name === "Object" || name === undefined ? "{" : `${name}{`);
    for (const k of Object.keys(v)) {
      out.push(`"${k.length}:${k}`);
      text((v as Record<string, unknown>)[k], out, keyed);
      out.push(",");
    }
    out.push("}");
  } else {
    // a function or a symbol: what it would do is not in its text
    throw new Unkeyable();
  }
}

const md5 = (parts: string[], by: KeepTools | null) => {
  if (!by) throw new Error("kept: no md5 without client.ts");
  return by.md5(parts.join(""));
};

/**
 * The md5 of each named input already keyed, by the object itself: a page gives the same
 * list (his foods, the estimates) to several pieces, and its text is the cost of a key. Holds
 * on (P3) an input is not changed after a piece first took it; `check` (under `verify`) keys
 * it again and throws when the two differ.
 */
const keyedBy = new WeakMap<KeepTools, Keys>();

/** The key of some arguments, null when one of them cannot be told apart by value. */
export const keyOf = (args: unknown): string | null => keyFor(args, false, tools);

/** `keyOf`; arguments given as an object of named inputs are keyed input by input (`keyed`). */
function keyFor(args: unknown, check: boolean, by: KeepTools | null): string | null {
  const out: string[] = [];
  // each tools' keys apart: the same object may be an input on two databases
  let keyed = by ? keyedBy.get(by) : undefined;
  if (!keyed) {
    keyed = new WeakMap();
    if (by) keyedBy.set(by, keyed);
  }
  try {
    const named =
      args !== null &&
      typeof args === "object" &&
      Object.getPrototypeOf(args) === Object.prototype;
    // checked, a value is written whole: what it held then may be a key now
    const inside = check ? undefined : keyed;
    if (!named) text(args, out, inside);
    else
      for (const k of Object.keys(args)) {
        const v = (args as Record<string, unknown>)[k];
        out.push(JSON.stringify(k), ":");
        if (v === null || typeof v !== "object") {
          text(v, out);
          continue;
        }
        let had = keyed.get(v);
        if (had === undefined || check) {
          const mine: string[] = [];
          text(v, mine, inside);
          const now = md5(mine, by);
          if (had !== undefined && had !== now)
            throw new Error(`a kept piece's input changed after it was keyed: ${k}`);
          keyed.set(v, (had = now));
        }
        out.push("#", had, ",");
      }
  } catch (e) {
    if (e instanceof Unkeyable) return null;
    throw e;
  }
  return md5(out, by);
}

function freeze<T>(v: T): T {
  if (v !== null && typeof v === "object" && !Object.isFrozen(v)) {
    // a Map or a Set stays open: freezing does not close them
    Object.freeze(v);
    for (const x of v instanceof Map ? v.values() : Object.values(v)) freeze(x);
  }
  return v;
}

const pass = (to: Seen | undefined, reads: readonly SeenRead[]) => {
  for (const r of reads) to?.reads.set(`${r.text}|${JSON.stringify(r.params)}`, r);
};

export async function kept<T>(
  db: Db,
  owner: Owner,
  /** The computation's own name: one per call site. */
  name: string,
  /** Every input of `compute` that is not read through `db`. */
  args: unknown,
  compute: () => Promise<T>,
  /** The most values kept under this name: one per row for a piece kept row by row. */
  size = MAX,
): Promise<T> {
  const by = own.get(db) ?? tools;
  const reads = by?.readsOf(db);
  const hash = reads ? keyFor(args, reads.verify, by) : null;
  if (!by || !reads || hash === null) return compute();
  const { seen, same } = by;
  // awaited inside: a query handed back unasked (Drizzle's asks when it is awaited) would be
  // asked after the piece is closed, its read never counted, and the value kept for ever
  const made = async () => await compute();
  const key = `${name}|${owner.id}|${hash}`;
  let names = memories.get(reads.home);
  if (!names) memories.set(reads.home, (names = new Map()));
  let memory = names.get(name);
  if (!memory) names.set(name, (memory = new Map()));
  const outer = seen.getStore();
  const had = memory.get(key);
  if (had) {
    let current = true;
    for (const r of had.reads) {
      if ((await reads.stamp(r.text, r.params, r.ctx)) !== r.stamp) {
        current = false;
        break;
      }
    }
    if (current) {
      if (reads.verify) {
        const now = await seen.run({ reads: new Map(), opaque: false }, made);
        if (!same(now, had.value))
          throw new Error(`kept value differs from the computed one: ${name}`);
      }
      memory.delete(key);
      memory.set(key, had);
      pass(outer, had.reads);
      keptCounts.kept += 1;
      return had.value as T;
    }
  }
  const mine: Seen = { reads: new Map(), opaque: false };
  const value = await seen.run(mine, made);
  keptCounts.computed += 1;
  memory.delete(key);
  if (mine.opaque) {
    if (outer) outer.opaque = true;
  } else {
    memory.set(key, {
      reads: [...mine.reads.values()],
      value: reads.verify ? freeze(value) : value,
    });
    for (const k of memory.keys()) {
      if (memory.size <= size) break;
      memory.delete(k);
    }
  }
  pass(outer, [...mine.reads.values()]);
  return value;
}
