/**
 * core/db/conditional.ts — the database sends only what this server does not hold (W-183, his
 * 13 Dec «diminuire al minimo possibile dimostrabile il consumo»; W-182: Neon counts every byte
 * it sends out, and Today read 3,0 MB a load). What goes in is free, so the server says what it
 * has and the database answers with the difference. Four steps, each still the answer the
 * database would give now:
 *
 *   1. The first time a `select` is sent, the answer comes with the md5 of all of it (one
 *      statement, one instant) and is kept in this process, as the database's own text.
 *   2. Asked again, only the md5 is read (32 characters): equal → the kept rows are the answer.
 *   3. Not equal — or the same statement with other values — the server sends the md5 of each
 *      row it holds and gets back only the rows it lacks, their places and which of its own
 *      left (`delta`). The rebuilt answer's md5 is computed here and must equal the database's,
 *      or the rows are read whole.
 *   4. A request (`scope`) first reads the database's write position (its WAL position: every
 *      commit moves it). Not moved since an answer was last checked → nothing was written, the
 *      kept answer is current, no statement at all. Moved → one statement says which of the
 *      recent answers changed (`sweep`), and only those go through step 3. A request so reads
 *      the database as of its first read, until it writes itself.
 *
 *   5. `store` (Q-496 (a)): each kept answer is also put in a store that outlives this process.
 *      A server that starts knowing nothing takes an answer from there and asks the database
 *      its md5 before using it (step 2), never trusting it on the position: a woken server
 *      costs one md5 per read, not the rows.
 *   6. Those md5s came one after another, as the page asks its reads: 30 turns to the database.
 *      So the store also holds, beside a request's first statement, which answers that request
 *      went on to use (`after`). A server that holds nothing takes them all together as the
 *      second statement is asked, and step 4's sweep checks them in one statement. Nothing is
 *      used that the sweep did not find equal: the list says only what to ask for. It is read
 *      only by who asks the same first statement with the same owner's id, and an answer in it
 *      whose values do not hold that id is left out. On another day than the list's, the same
 *      statements are then read with their days moved on, together, as the page will ask them.
 *
 * It sits under Drizzle, on the driver's `query` (client.ts, test-db.ts): reads inside a
 * transaction use the transaction's own client and never pass here, nor does any write.
 * `verify` (every test database) also sends each read plain and throws when the two differ.
 *
 * `seen` and `stamp` (kept.ts, DT-63): a computation running under `seen` gets the md5
 * of every answer it read; `stamp` asks the md5 an answer has now, by the same steps as a read.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { onePerProcess } from "./one";

/** One answer a computation read: the statement, its values, the driver's options, its md5. */
export type SeenRead = { text: string; params: unknown[]; ctx: unknown; stamp: string };
/** What a computation read; `opaque`: it also wrote, or read past this layer. */
export type Seen = { reads: Map<string, SeenRead>; opaque: boolean };
/** One a process: the reads are the bundle's that opened the database, `kept` is any's (one.ts). */
export const seen = onePerProcess("seen", () => new AsyncLocalStorage<Seen>());
/** The running computation did something this layer cannot answer for (a write, a transaction). */
export const opaque = () => {
  const s = seen.getStore();
  if (s) s.opaque = true;
};

/** A row as the database prints it: one text per column, null for null. */
export type Raw = (string | null)[];

/** What a driver answers: the rows (arrays or objects) and its columns. */
export type Wire = { rows: unknown[]; fields?: unknown[] | undefined } & Record<
  string,
  unknown
>;

/**
 * One statement to the database; `array`: rows as arrays; `ctx`: the driver's own options;
 * `raw`: rows as arrays of the database's own text, no value parsed.
 */
export type Send<C> = (
  text: string,
  params: unknown[],
  array: boolean,
  ctx: C,
  raw?: boolean,
) => Promise<Wire>;

/** The md5 an answer has now, null when the statement cannot be asked so. */
export type Stamp<C> = (
  text: string,
  params: unknown[],
  ctx: C,
) => Promise<string | null>;
/** The reads of one request; `reset` after a write the layer did not see (a transaction). */
export type ScopedSend<C> = Send<C> & { reset: () => void; stamp: Stamp<C> };
export type Reads<C> = Send<C> & {
  scope: () => ScopedSend<C>;
  stamp: Stamp<C>;
  verify: boolean;
};

export type ConditionalOptions<C = unknown> = {
  /** The most kept, in characters of JSON (about bytes); the oldest answers leave first. */
  maxBytes?: number;
  /** Also send each read plain and throw when the answers differ (tests). */
  verify?: boolean;
  /** Sees every statement that really goes to the database, with its answer (a measure). */
  wire?: (text: string, answer: Wire) => void;
  /** Every read outside a scope is a request of its own (tests: step 4 on every read). */
  each?: boolean;
  /** Raw rows to what the driver's caller expects (values parsed, objects built). */
  finish?: (rows: Raw[], fields: unknown[] | undefined, array: boolean, ctx: C) => Wire;
  /** An answer used within this many ms is checked by the sweep. */
  recentMs?: number;
  /** Kept answers also live here, and are taken from here when this process has none. */
  store?: Store;
};

/** A kept answer as it leaves the process: the statement, its values, the md5, the rows. */
export type Stored = {
  text: string;
  params: unknown[];
  stamp: string;
  rows: Raw[];
  fields: unknown[] | undefined;
};
/** Where kept answers outlive the process. `get`: null when absent; `set` never throws. */
export type Store = {
  get: (key: string) => Promise<Stored | null>;
  set: (key: string, entry: Stored) => void;
  /** Holds the server up until some work ends after the answer went out (step 6's list). */
  later?: ((work: Promise<unknown>) => void) | undefined;
};

/** Step 6: an owner's or a thing's id, as Postgres prints a uuid. */
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Step 6: the requests remembered after one first statement, and the answers of each. */
const REQUESTS = 4;
const ANSWERS = 150;
/** A request's list is written this long after its first read, when it has read its page. */
const LIST_AFTER_MS = 2000;
/** The longest a server that starts waits for all of them; then it asks one by one (step 5). */
const TOGETHER_MS = 400;

const STAMP = "__stamp";
const HASH = `md5(coalesce(string_agg(__c::text, chr(10)), ''))`;
const READ = /^\s*select\s/i;
export const POSITION = "select pg_current_wal_insert_lsn()::text";
/** A statement whose answer can change with no write: never trusted on the position alone. */
const TIMED =
  /\b(now|random|clock_timestamp|statement_timestamp|transaction_timestamp|timeofday|age|nextval|currval|lastval|setval|gen_random_uuid|txid_\w+|pg_\w+)\s*\(|\bcurrent_(date|time|timestamp)\b|\blocaltime(stamp)?\b|\binformation_schema\b|\bpg_catalog\b|'(now|today|tomorrow|yesterday)'/i;

const withStamp = (text: string) =>
  `with __c as materialized (${text}) select case when row_number() over () = 1 then (select ${HASH} from __c) end as ${STAMP}, __c.* from __c`;
const stampOnly = (text: string) =>
  `with __c as materialized (${text}) select ${HASH} as ${STAMP} from __c`;
/**
 * `$k`: the kept rows' short md5s, in their order. Answers the rows not among them, each with
 * its place (`__i`), and on the first row the whole answer's md5, its length and which kept
 * rows stay («+1,2») or leave («-3»), the shorter of the two.
 */
const deltaOf = (text: string, k: number) =>
  `with __c as materialized (${text}),
__m as (select row_number() over () as __i, substr(md5(__c::text), 1, 16) as __h from __c),
__n as (select row_number() over () as __i, __c.* from __c),
__o as (select __oh, __ord from unnest(string_to_array($${k}::text, ',')) with ordinality as __u(__oh, __ord)),
__g as (select __ord, (__oh in (select __h from __m)) as __stay from __o),
__hd as (select (select ${HASH} from __c) as __s, (select count(*) from __c) as __count,
  (select case when count(*) filter (where not __stay) <= count(*) filter (where __stay)
    then '-' || coalesce(string_agg(__ord::text, ',' order by __ord) filter (where not __stay), '')
    else '+' || coalesce(string_agg(__ord::text, ',' order by __ord) filter (where __stay), '') end
   from __g) as __mark),
__d as (select __n.* from __n join __m on __m.__i = __n.__i where __m.__h not in (select __oh from __o))
select case when row_number() over () = 1 then __hd.__s end as ${STAMP},
  case when row_number() over () = 1 then __hd.__count end as __count,
  case when row_number() over () = 1 then __hd.__mark end as __mark, __d.*
from __hd left join __d on true`;

const md5 = (s: string) => createHash("md5").update(s, "utf8").digest("hex");

/** A row as Postgres prints `row::text` (record_out): quoted when empty or holding `"\(), ` or space. */
function rowText(row: Raw): string {
  let out = "(";
  for (let i = 0; i < row.length; i += 1) {
    const v = row[i];
    if (i > 0) out += ",";
    if (v === null || v === undefined) continue;
    out +=
      v === "" || /["\\(), \t\n\v\f\r]/.test(v)
        ? `"${v.replace(/["\\]/g, (m) => m + m)}"`
        : v;
  }
  return out + ")";
}
const stampOf = (rows: Raw[]) => md5(rows.map(rowText).join("\n"));

/** `$n` only as a value's place: no dollar quote, no escape, none inside a literal or a name. */
function movable(text: string): boolean {
  if (/\$(?!\d)/.test(text) || text.includes("\\")) return false;
  const bare = text.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  return (text.match(/\$\d+/g)?.length ?? 0) === (bare.match(/\$\d+/g)?.length ?? 0);
}

/** A statement's text whatever the length of its lists: `in ($2, $3)` and `in ($2)` are one. */
const shapeOf = (text: string) => text.replace(/\(\$\d+(?:, \$\d+)*\)/g, "($)");

type RawWire = { rows: Raw[]; fields?: unknown[] | undefined };

type Kept = {
  text: string;
  params: unknown[];
  stamp: string;
  rows: Raw[];
  fields: unknown[] | undefined;
  size: number;
  /** The write position read before this answer was last checked; null: never trusted on it. */
  at: string | null;
  /** The position at which the sweep found it changed. */
  staleAt?: string;
  used: number;
  hashes?: string[];
  /** This file's md5 of the rows equals the database's: the delta can be checked. */
  own?: boolean;
};

/** Step 6: a request's first statement, the ids among its values, the list kept beside it. */
type First = {
  key: string;
  own: unknown[];
  after: Promise<Stored | null> | null;
  together?: Promise<void>;
};
type Scope = {
  lsn: Promise<string | null> | null;
  sweep: boolean;
  first?: First;
  /** The keys read after the first; `telling`: they will be written for the next server. */
  used: Set<string>;
  telling?: boolean;
};

const DAY = /^\d{4}-\d{2}-\d{2}(?=$|T| )/;
/** How many days on a statement is asked than when it was remembered; 0: the same day. */
function daysOn(then: unknown[], now: unknown[]): number {
  for (const [i, a] of then.entries()) {
    const b = now[i];
    if (typeof a !== "string" || typeof b !== "string" || a === b) continue;
    if (DAY.test(a) && DAY.test(b))
      return Math.round(
        (Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 864e5,
      );
  }
  return 0;
}
/** The same values `days` on; null when none is a day. */
function movedOn(params: unknown[], days: number): unknown[] | null {
  let any = false;
  const moved = params.map((v) => {
    if (typeof v !== "string" || !DAY.test(v)) return v;
    any = true;
    const day = new Date(Date.parse(v.slice(0, 10)) + days * 864e5);
    return day.toISOString().slice(0, 10) + v.slice(10);
  });
  return any ? moved : null;
}

/** A key's statement and values; null when it is no key. */
function partsOf(key: string): { text: string; params: unknown[] } | null {
  const at = key.indexOf("|[");
  if (at < 0) return null;
  try {
    return { text: key.slice(0, at), params: JSON.parse(key.slice(at + 1)) as unknown[] };
  } catch {
    return null;
  }
}

export function conditionalReads<C>(
  send: Send<C>,
  options: ConditionalOptions<C> = {},
): Reads<C> {
  const maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
  const recentMs = options.recentMs ?? 10 * 60 * 1000;
  const finish =
    options.finish ??
    ((rows: Raw[], fields: unknown[] | undefined) => ({ rows, fields }));
  const kept = new Map<string, Kept>();
  /** The last key kept of a statement's shape: the base of a delta for other values. */
  const last = new Map<string, string>();
  const plain = new Set<string>();
  const noDelta = new Set<string>();
  const only = new Set<string>();
  const canMove = new Map<string, boolean>();
  /** Step 6: the lists as this process knows them, by first statement; the newest first. */
  const lists = new Map<string, string[][]>();
  let held = 0;
  let noPosition = false;

  const go: Send<C> = async (text, params, array, ctx) => {
    const answer = await send(text, params, array, ctx);
    options.wire?.(text, answer);
    return answer;
  };
  const raw = async (text: string, params: unknown[], ctx: C) => {
    const answer = await send(text, params, true, ctx, true);
    options.wire?.(text, answer);
    return answer as RawWire;
  };

  function keep(key: string, entry: Kept) {
    const old = kept.get(key);
    if (old) held -= old.size;
    kept.delete(key);
    if (entry.size > maxBytes) return;
    kept.set(key, entry);
    last.set(shapeOf(entry.text), key);
    held += entry.size;
    for (const [k, e] of kept) {
      if (held <= maxBytes) break;
      kept.delete(k);
      held -= e.size;
    }
  }

  /** Step 5: an answer another process kept; `at` empty, so its md5 is asked before use. */
  async function stored(key: string, text: string, params: unknown[], timed: boolean) {
    if (!options.store) return undefined;
    let got: Stored | null;
    try {
      got = await options.store.get(key);
    } catch {
      return undefined;
    }
    if (!got || got.text !== text || !Array.isArray(got.rows)) return undefined;
    if (
      typeof got.stamp !== "string" ||
      JSON.stringify(got.params) !== JSON.stringify(params)
    )
      return undefined;
    const entry: Kept = {
      text,
      params,
      stamp: got.stamp,
      rows: got.rows,
      fields: got.fields,
      size: JSON.stringify(got.rows).length,
      at: timed ? null : "",
      used: Date.now(),
    };
    keep(key, entry);
    return kept.get(key);
  }

  const listKey = (first: string) => `after|${first}`;

  /** Step 6: which answers a request used, for the next server: the newest request first. */
  function remember(first: string, used: Set<string>) {
    const mine = [...used].slice(0, ANSWERS);
    if (lists.get(first)?.some((l) => mine.every((k) => l.includes(k)))) return;
    // the same page on another day, or after a write: its second statement's text is its name
    const name = (l: string[]) => partsOf(l[0] ?? "")?.text;
    const others = (lists.get(first) ?? []).filter((l) => name(l) !== name(mine));
    const rows = [mine, ...others].slice(0, REQUESTS);
    lists.set(first, rows);
    const entry = { text: "after", params: [], stamp: "", rows, fields: undefined };
    options.store?.set(listKey(first), entry);
  }

  /** Step 6: the answers of the request that went on as this one does, all asked at once. */
  async function together(
    scope: Scope,
    first: First,
    text: string,
    params: unknown[],
    ctx: C,
  ) {
    const got = await first.after;
    const rows = got?.text === "after" && Array.isArray(got.rows) ? got.rows : [];
    const known = rows.filter((l) => l.every((k) => typeof k === "string")) as string[][];
    if (!lists.has(first.key)) lists.set(first.key, known);
    const list = known.find((l) => partsOf(l[0] ?? "")?.text === text);
    if (!list) return;
    await Promise.all(
      list.slice(0, ANSWERS).map(async (key) => {
        const its = kept.has(key) ? null : partsOf(key);
        if (its?.params.some((v) => first.own.includes(v)))
          await stored(key, its.text, its.params, TIMED.test(its.text));
      }),
    );
    const lsn = await position(scope, ctx);
    if (lsn !== null) await sweep(lsn, ctx);
    // another day: the same statements with their days moved on, before the page asks them, each
    // an ordinary read of this request with yesterday's answer as the base of its delta
    const days = daysOn(partsOf(list[0]!)!.params, params);
    if (days === 0) return;
    await Promise.all(
      list.slice(0, ANSWERS).map(async (key) => {
        const its = kept.has(key) ? partsOf(key) : null;
        const moved = its && movedOn(its.params, days);
        if (!its || !moved || TIMED.test(its.text)) return;
        const next = `${its.text}|${JSON.stringify(moved)}`;
        if (!kept.has(next)) await answer(next, its.text, moved, ctx, scope);
      }),
    );
  }

  /** Step 6 for one read of a request: what it waits for, null when there is nothing to. */
  function gather(scope: Scope, key: string, text: string, params: unknown[], ctx: C) {
    if (!options.store) return null;
    if (!scope.first) {
      const own = params.filter((v) => typeof v === "string" && ID.test(v));
      const cold = own.length > 0 && !kept.has(key);
      scope.first = {
        ...{ key, own },
        after: cold ? options.store.get(listKey(key)).catch(() => null) : null,
      };
      return null;
    }
    const { first } = scope;
    if (key === first.key || first.own.length === 0) return null;
    scope.used.add(key);
    if (first.after)
      first.together ??= Promise.race([
        together(scope, first, text, params, ctx).catch(() => undefined),
        new Promise<void>((done) => setTimeout(done, TOGETHER_MS)),
      ]);
    if (!scope.telling && !lists.get(first.key)?.some((l) => l.includes(key))) {
      scope.telling = true;
      const work = new Promise<void>((done) => {
        const timer = setTimeout(() => {
          if (scope.used.size > 3) remember(first.key, scope.used);
          done();
        }, LIST_AFTER_MS);
        if (!options.store?.later) (timer as { unref?: () => void }).unref?.();
      });
      options.store.later?.(work);
    }
    return first.together ?? null;
  }

  function touch(key: string, entry: Kept): Kept {
    kept.delete(key);
    kept.set(key, entry);
    entry.used = Date.now();
    return entry;
  }

  /** Which of these kept answers changed: one statement, its answer their numbers. */
  async function changed(list: Kept[], ctx: C): Promise<Set<Kept>> {
    const params: unknown[] = [];
    const parts = list.map((e, i) => {
      const off = params.length;
      params.push(...e.params);
      const text = e.text.replace(/\$(\d+)/g, (_, n: string) => `$${Number(n) + off}`);
      return `select ${i} as i where (with __c as materialized (${text}) select ${HASH} from __c) is distinct from '${e.stamp}'`;
    });
    try {
      const a = await raw(
        `select coalesce(string_agg(i::text, ','), '') from (${parts.join(" union all ")}) __s`,
        params,
        ctx,
      );
      const hit = a.rows[0]?.[0] ?? "";
      return new Set(hit === "" ? [] : hit.split(",").map((i) => list[Number(i)]!));
    } catch {
      if (list.length === 1) {
        only.add(list[0]!.text);
        return new Set();
      }
      const half = list.length >> 1;
      const [a, b] = await Promise.all([
        changed(list.slice(0, half), ctx),
        changed(list.slice(half), ctx),
      ]);
      return new Set([...a, ...b]);
    }
  }

  /** The position moved: every recent answer is checked at once, each marked current or stale. */
  async function sweep(lsn: string, ctx: C) {
    const now = Date.now();
    const list = [...kept.values()].filter((e) => {
      if (e.at === null || e.at === lsn || now - e.used > recentMs) return false;
      if (only.has(e.text) || !/^[0-9a-f]{32}$/.test(e.stamp)) return false;
      if (!canMove.has(e.text)) canMove.set(e.text, movable(e.text));
      return canMove.get(e.text);
    });
    if (list.length < 4) return;
    const chunks: Kept[][] = [[]];
    let count = 0;
    for (const e of list) {
      if (chunks.at(-1)!.length >= 150 || count + e.params.length > 20000) {
        chunks.push([]);
        count = 0;
      }
      chunks.at(-1)!.push(e);
      count += e.params.length;
    }
    const hits = await Promise.all(chunks.map((c) => changed(c, ctx)));
    for (const [i, chunk] of chunks.entries())
      for (const e of chunk) {
        if (only.has(e.text)) continue;
        if (hits[i]!.has(e)) e.staleAt = lsn;
        else e.at = lsn;
      }
  }

  function position(scope: Scope, ctx: C): Promise<string | null> {
    scope.lsn ??= (async () => {
      if (noPosition) return null;
      let lsn: string;
      try {
        const got = (await raw(POSITION, [], ctx)).rows[0]?.[0];
        if (typeof got !== "string") throw new Error("no position");
        lsn = got;
      } catch {
        noPosition = true;
        return null;
      }
      if (scope.sweep) await sweep(lsn, ctx);
      return lsn;
    })();
    return scope.lsn;
  }

  /** Step 3: only the rows `base` lacks; null when it cannot be done or does not check out. */
  async function delta(
    base: Kept,
    text: string,
    params: unknown[],
    ctx: C,
  ): Promise<Omit<Kept, "at" | "used"> | null> {
    if (noDelta.has(text) || base.rows.length === 0) return null;
    base.own ??= stampOf(base.rows) === base.stamp;
    if (!base.own) return null;
    base.hashes ??= base.rows.map((r) => md5(rowText(r)).slice(0, 16));
    let a: RawWire;
    try {
      a = await raw(
        deltaOf(text, params.length + 1),
        [...params, base.hashes.join(",")],
        ctx,
      );
    } catch {
      noDelta.add(text);
      return null;
    }
    const head = a.rows.find((r) => r[0] !== null);
    const mark = head?.[2];
    if (!head || typeof mark !== "string") return null;
    const n = Number(head[1]);
    const ords = mark.length > 1 ? mark.slice(1).split(",").map(Number) : [];
    const gone = new Set(ords);
    const stay =
      mark[0] === "-"
        ? base.rows.filter((_, i) => !gone.has(i + 1))
        : ords.map((o) => base.rows[o - 1]!);
    const fresh = a.rows.filter((r) => r[3] !== null);
    if (stay.length + fresh.length !== n) return null;
    const rows = new Array<Raw | undefined>(n);
    for (const r of fresh) rows[Number(r[3]) - 1] = r.slice(4);
    let s = 0;
    for (let i = 0; i < n; i += 1) rows[i] ??= stay[s++];
    if (rows.some((r) => r === undefined)) return null;
    const stamp = head[0]!;
    if (stampOf(rows as Raw[]) !== stamp) return null;
    return {
      text,
      params,
      stamp,
      rows: rows as Raw[],
      fields: a.fields?.slice(4),
      size: JSON.stringify(rows).length,
      own: true,
    };
  }

  async function whole(text: string, params: unknown[], ctx: C) {
    const a = await raw(withStamp(text), params, ctx);
    const rows = a.rows.map((r) => r.slice(1));
    return {
      text,
      params,
      // md5 of no rows at all: an empty answer has no first row to carry it
      stamp: a.rows[0]?.[0] ?? md5(""),
      rows,
      fields: a.fields?.slice(1),
      size: JSON.stringify(rows).length,
    };
  }

  async function read(
    text: string,
    params: unknown[],
    array: boolean,
    ctx: C,
    scope: Scope | null,
  ): Promise<Kept | null> {
    let key: string;
    try {
      key = `${text}|${JSON.stringify(params)}`;
    } catch {
      return null;
    }
    const wait = scope && gather(scope, key, text, params, ctx);
    if (wait) await wait;
    return answer(key, text, params, ctx, scope);
  }

  async function answer(
    key: string,
    text: string,
    params: unknown[],
    ctx: C,
    scope: Scope | null,
  ): Promise<Kept> {
    const timed = TIMED.test(text);
    const lsn = scope && !timed ? await position(scope, ctx) : null;
    const had = kept.get(key) ?? (await stored(key, text, params, timed));
    if (had) {
      if (lsn !== null && had.at === lsn) return touch(key, had);
      if (lsn === null || had.staleAt !== lsn) {
        const now = await raw(stampOnly(text), params, ctx);
        if (now.rows[0]?.[0] === had.stamp) {
          if (!timed) had.at = lsn ?? had.at;
          return touch(key, had);
        }
      }
    }
    const base = had ?? kept.get(last.get(shapeOf(text)) ?? "");
    const got =
      (base ? await delta(base, text, params, ctx) : null) ??
      (await whole(text, params, ctx));
    const entry: Kept = { ...got, at: timed ? null : (lsn ?? ""), used: Date.now() };
    keep(key, entry);
    options.store?.set(key, {
      text,
      params,
      stamp: entry.stamp,
      rows: entry.rows,
      fields: entry.fields,
    });
    return entry;
  }

  const newScope = (): Scope => ({ lsn: null, sweep: true, used: new Set() });

  const via =
    (scope: Scope | null): Send<C> =>
    async (text, params, array, ctx) => {
      const mine = scope ?? (options.each ? newScope() : null);
      if (!READ.test(text) || plain.has(text)) {
        opaque();
        if (scope) scope.lsn = null;
        try {
          return await go(text, params, array, ctx);
        } finally {
          if (scope) scope.lsn = null;
        }
      }
      let entry: Kept | null;
      try {
        entry = await read(text, params, array, ctx, mine);
      } catch {
        entry = null;
      }
      if (!entry) {
        // Not wrappable (or the statement's own error, thrown again by this plain send).
        opaque();
        const direct = await go(text, params, array, ctx);
        plain.add(text);
        return direct;
      }
      seen.getStore()?.reads.set(`${text}|${JSON.stringify(params)}`, {
        text,
        params,
        ctx,
        stamp: entry.stamp,
      });
      const answer = finish(entry.rows, entry.fields, array, ctx);
      if (options.verify) {
        const direct = await send(text, params, array, ctx);
        const a = JSON.stringify([answer.rows, answer.fields?.length]);
        const b = JSON.stringify([direct.rows, direct.fields?.length]);
        if (a !== b)
          throw new Error(`conditional read differs from the plain one: ${text}`);
      }
      return answer;
    };

  const stampVia =
    (scope: Scope | null): Stamp<C> =>
    async (text, params, ctx) => {
      const mine = scope ?? (options.each ? newScope() : null);
      try {
        return (await read(text, params, false, ctx, mine))?.stamp ?? null;
      } catch {
        return null;
      }
    };

  return Object.assign(via(null), {
    stamp: stampVia(null),
    verify: options.verify === true,
    scope: () => {
      const scope = newScope();
      return Object.assign(via(scope), {
        stamp: stampVia(scope),
        reset: () => {
          scope.lsn = null;
        },
      });
    },
  });
}
