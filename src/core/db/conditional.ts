/**
 * core/db/conditional.ts — a read whose answer has not changed sends no rows again (W-183, his
 * 13 Dec «diminuire al minimo possibile dimostrabile il consumo»; W-182: Neon counts every byte
 * it sends out, and Oggi read 3,0 MB a load).
 *
 * The first time a `select` is sent, the database answers with the rows and, on the first row,
 * the md5 of the whole answer (one statement, so both are of the same instant). The answer is
 * kept in this process. Every later time the same statement with the same values is sent, the
 * database is asked only for the md5 of its answer now (32 characters): equal → the kept rows
 * are the answer; different → the rows are read again. So what this returns is always what the
 * database would answer now — a write by anyone (the app, a script on production) changes the
 * md5 — and a statement that cannot be wrapped is sent plain.
 *
 * It sits under Drizzle, on the driver's `query` (client.ts, test-db.ts): reads inside a
 * transaction use the transaction's own client and never pass here, nor does any write.
 * `verify` (every test database) also sends each read plain and throws when the two differ.
 */

/** What a driver answers: the rows (arrays or objects) and its columns. */
export type Wire = { rows: unknown[]; fields?: unknown[] | undefined } & Record<
  string,
  unknown
>;

/** One statement to the database; `array`: rows as arrays; `ctx`: the driver's own options. */
export type Send<C> = (
  text: string,
  params: unknown[],
  array: boolean,
  ctx: C,
) => Promise<Wire>;

export type ConditionalOptions = {
  /** The most kept, in characters of JSON (about bytes); the oldest answers leave first. */
  maxBytes?: number;
  /** Also send each read plain and throw when the answers differ (tests). */
  verify?: boolean;
  /** Sees every statement that really goes to the database, with its answer (a measure). */
  wire?: (text: string, answer: Wire) => void;
};

const STAMP = "__stamp";
/** md5 of no rows at all: an empty answer has no first row to carry it. */
const EMPTY = "d41d8cd98f00b204e9800998ecf8427e";
const HASH = `md5(coalesce(string_agg(__c::text, chr(10)), ''))`;
const READ = /^\s*select\s/i;

const withStamp = (text: string) =>
  `with __c as materialized (${text}) select case when row_number() over () = 1 then (select ${HASH} from __c) end as ${STAMP}, __c.* from __c`;
const stampOnly = (text: string) =>
  `with __c as materialized (${text}) select ${HASH} as ${STAMP} from __c`;

type Kept = { stamp: string; answer: Wire; size: number };

function strip(answer: Wire, array: boolean): Kept {
  const fields = answer.fields?.slice(1);
  if (array) {
    const rows = answer.rows as unknown[][];
    const stamp = (rows[0]?.[0] as string | undefined) ?? EMPTY;
    const out = rows.map((r) => r.slice(1));
    return {
      stamp,
      answer: { ...answer, rows: out, fields },
      size: JSON.stringify(out).length,
    };
  }
  const rows = answer.rows as Record<string, unknown>[];
  const stamp = (rows[0]?.[STAMP] as string | undefined) ?? EMPTY;
  for (const r of rows) delete r[STAMP];
  return {
    stamp,
    answer: { ...answer, rows, fields },
    size: JSON.stringify(rows).length,
  };
}

/** A caller of raw rows (objects) may change them: it gets its own copies. */
function give(kept: Kept, array: boolean): Wire {
  if (array) return { ...kept.answer };
  const rows = kept.answer.rows as Record<string, unknown>[];
  return { ...kept.answer, rows: rows.map((r) => ({ ...r })) };
}

export function conditionalReads<C>(
  send: Send<C>,
  options: ConditionalOptions = {},
): Send<C> {
  const maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
  const kept = new Map<string, Kept>();
  const plain = new Set<string>();
  let held = 0;

  const go: Send<C> = async (text, params, array, ctx) => {
    const answer = await send(text, params, array, ctx);
    options.wire?.(text, answer);
    return answer;
  };

  function keep(key: string, entry: Kept) {
    const old = kept.get(key);
    if (old) held -= old.size;
    kept.delete(key);
    if (entry.size > maxBytes) return;
    kept.set(key, entry);
    held += entry.size;
    for (const [k, e] of kept) {
      if (held <= maxBytes) break;
      kept.delete(k);
      held -= e.size;
    }
  }

  async function read(
    text: string,
    params: unknown[],
    array: boolean,
    ctx: C,
  ): Promise<Wire> {
    let key: string;
    try {
      key = `${array ? "a" : "o"}|${text}|${JSON.stringify(params)}`;
    } catch {
      return go(text, params, array, ctx);
    }
    const had = kept.get(key);
    if (had) {
      const now = await go(stampOnly(text), params, true, ctx);
      if ((now.rows[0] as unknown[] | undefined)?.[0] === had.stamp) {
        kept.delete(key);
        kept.set(key, had);
        return give(had, array);
      }
    }
    const entry = strip(await go(withStamp(text), params, array, ctx), array);
    keep(key, entry);
    return give(entry, array);
  }

  return async (text, params, array, ctx) => {
    if (!READ.test(text) || plain.has(text)) return go(text, params, array, ctx);
    let answer: Wire;
    try {
      answer = await read(text, params, array, ctx);
    } catch {
      // Not wrappable (or the statement's own error, thrown again by this plain send).
      const direct = await go(text, params, array, ctx);
      plain.add(text);
      return direct;
    }
    if (options.verify) {
      const direct = await send(text, params, array, ctx);
      const a = JSON.stringify([answer.rows, answer.fields?.length]);
      const b = JSON.stringify([direct.rows, direct.fields?.length]);
      if (a !== b)
        throw new Error(`conditional read differs from the plain one: ${text}`);
    }
    return answer;
  };
}
