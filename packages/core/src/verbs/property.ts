/**
 * core/verbs/property.ts — what the verbs' property tests share (PAT-24, floors.md 5): a seeded
 * generator, so the random inputs are the same on every run, the owner's tables as they are, and
 * the loop «do, then undo = as before» (W-225). Only tests import it: it needs vitest.
 */
import { eq, getTableColumns, is, sql } from "drizzle-orm";
import { PgJsonb, PgNumeric, PgTimestamp } from "drizzle-orm/pg-core";
import { afterAll, expect, it } from "vitest";
import { OWNED_TABLES } from "../account/export";
import type { Db } from "../db/db";
import type { Owner } from "../identity/owner";
import { run, type Verb } from "./door";
import { expectTaken, takenIn, untaken } from "./test-deletes";
import { revert } from "./writer";

/** A seeded generator (mulberry32): the same random inputs on every run. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(xs: readonly T[]) => xs[int(0, xs.length - 1)]!;
  /** A short word, empty and accented ones among them. */
  const word = () => pick(["a", "b", "rack", "x y", "Èé", "", "0"]) + int(0, 9);
  return { next, int, pick, word };
}
export type Seeded = ReturnType<typeof seeded>;

/** A uuid that names nothing (a stranger's id, a row gone). */
export const strayId = (r: Seeded) =>
  `00000000-0000-4000-8000-${String(r.int(0, 999_999_999)).padStart(12, "0")}`;

const OWNED = Object.entries(OWNED_TABLES).map(
  ([name, t]) => [name, t, Object.entries(getTableColumns(t))] as const,
);

/**
 * Every row of the owner in every table of his export (`OWNED_TABLES`), sorted: «the tables as they
 * were». One statement for all: the loops read this up to three times a run, and a query a table
 * was three quarters of their time (2 Jan: 30 s on a slow runner, the limit).
 */
export async function ownerTables(db: Db, o: Owner) {
  const reads = OWNED.map(([name, t, columns]) => {
    // a numeric as text, as drizzle gives it: 2.50 is not 2.5
    const row = columns.map(([, c]) => (is(c, PgNumeric) ? sql`${c}::text` : sql`${c}`));
    const mine = eq(getTableColumns(t).userId!, o.id);
    return sql`(select ${name}::text as "name", jsonb_build_array(${sql.join(row, sql`, `)}) as "row" from ${t} where ${mine})`;
  });
  const { rows } = (await db.execute(sql.join(reads, sql` union all `))) as {
    rows: { name: string; row: unknown[] }[];
  };
  const out: Record<string, string[]> = {};
  const columnsOf = new Map<string, (typeof OWNED)[number][2]>();
  for (const [name, , columns] of OWNED) {
    out[name] = [];
    columnsOf.set(name, columns);
  }
  for (const { name, row } of rows) {
    const named = columnsOf.get(name)!.map(([key, c], i) => {
      const x = row[i];
      if (x !== null && is(c, PgTimestamp)) return [key, new Date(x as string)];
      // as drizzle reads it, so as the app sees it: a bare JSON text "12" is its number 12
      return [key, is(c, PgJsonb) ? c.mapFromDriverValue(x) : x];
    });
    out[name]!.push(JSON.stringify(Object.fromEntries(named)));
  }
  for (const list of Object.values(out)) list.sort();
  return out;
}

type AnyVerb = Verb<unknown, unknown>;

/** The runs of a loop: at least, and at most when what it must prove has not come up yet. */
const RUNS = 60;
const MOST_RUNS = 600;
/** How many runs must write: more than this. */
const WROTE = 5;

/**
 * Do then undo leaves every table as it was (PAT-24, PAT-21): `verb` on 60 inputs, each undone
 * before the next, over a state that moves — every sixth run one more verb of `verbs` is kept.
 * A run refused, or thrown by the database (a key, a check), writes nothing; the other person's
 * rows never move. Answers how many runs wrote, more than 5: the floor's «enough really wrote».
 * The runs must make every loss the verb's code can (`DELETES`, W-235): the rows' ids are new on
 * each run, so the inputs pick other rows, and 60 now and then miss one. The loop goes on until
 * each came up (W-250); one that never does in 600 still fails.
 * `lifeos/no-own-undo-loop` fails on a second copy.
 */
export async function undoLoop(
  { db, a, b }: { db: Db; a: Owner; b: Owner },
  verbs: readonly AnyVerb[],
  verb: AnyVerb,
  r: Seeded,
  /** A random input of the verb so named, drawn from `r`. */
  input: (name: string) => unknown,
  opts: {
    /** After a verb was kept: what the inputs pick from, read again. */
    refresh?: () => Promise<unknown>;
    /** The same start again, each `RUNS` runs not yet enough: the kept ones use it up. */
    again?: () => Promise<unknown>;
    /** What is kept instead of a random verb of `verbs`; what it throws fails the test. */
    keep?: () => Promise<unknown>;
    /** The verb's name in `DELETES`, when it is one of several actions of `verb`. */
    as?: string;
  } = {},
): Promise<number> {
  const keep = async () => {
    const kept = r.pick(verbs);
    await run(db, a, kept, input(kept.name)).catch(() => null);
    await opts.refresh?.();
  };
  const others = await ownerTables(db, b);
  let moved = 0;
  const taken = new Set<string>();
  // what the last run was seen to leave: read again only once a kept verb moved it (W-215)
  let before = await ownerTables(db, a);
  const name = opts.as ?? verb.name;
  const proven = () => moved > WROTE && untaken(name, taken).length === 0;
  for (let i = 0; i < RUNS || (i < MOST_RUNS && !proven()); i++) {
    if (i > 0 && i % RUNS === 0 && opts.again) {
      await opts.again();
      before = await ownerTables(db, a);
    }
    if (i % 6 === 5) {
      await (opts.keep ?? keep)();
      before = await ownerTables(db, a);
    }
    const given = input(verb.name);
    const said = `${verb.name} ${JSON.stringify(given)}`;
    const done = await run(db, a, verb, given).catch(() => null);
    const after = await ownerTables(db, a);
    // refused by the door, by the database or in the verb's own answer (`act`): nothing written
    const answer = done?.ok ? (done.value as { ok?: unknown } | null) : null;
    if (!done?.ok || answer?.ok === false) expect(after, said).toEqual(before);
    if (!done?.ok) continue;
    // the command, sent as JSON, is the same input once parsed (ADR-0070)
    expect([done.command.verb, done.command.id]).toEqual([verb.name, null]);
    expect(verb.input.parse(JSON.parse(JSON.stringify(done.command.input)))).toEqual(
      done.command.input,
    );
    if (JSON.stringify(after) !== JSON.stringify(before)) moved++;
    for (const t of takenIn(done.changes)) taken.add(t);
    expect(await revert(db, a, done.changes)).toEqual({ ok: true });
    expect(await ownerTables(db, a), said).toEqual(before);
  }
  expect(moved, "runs that wrote").toBeGreaterThan(WROTE);
  expectTaken(name, taken);
  expect(await ownerTables(db, b)).toEqual(others);
  return moved;
}

/**
 * Two tests of each verb of `verbs`: a bad input is refused and writes nothing; do then undo leaves
 * every table as it was (`undoLoop`, its seed from the verb's name). How many runs wrote is printed
 * once, under `label`: the floor's «enough runs really wrote».
 */
export function eachVerb(
  label: string,
  verbs: readonly AnyVerb[],
  /** Asked in each test: the database is made in the file's `beforeAll`. */
  people: () => { db: Db; a: Owner; b: Owner },
  input: (name: string, r: Seeded) => unknown,
  opts: {
    /** What the loop keeps on its way, when `verbs` are only some. */
    among?: readonly AnyVerb[];
    /** The rows from the start again, before each loop. */
    reseed?: () => Promise<unknown>;
    /** The loop's own (`undoLoop`). */
    loop?: (verb: AnyVerb, r: Seeded) => Parameters<typeof undoLoop>[5];
  } = {},
): void {
  const named = verbs.map((v) => [v.name, v] as const);
  it.each(named)("%s: a bad input is refused and writes nothing", async (_name, verb) => {
    const { db, a } = people();
    const before = await ownerTables(db, a);
    expect((await run(db, a, verb, 42)).ok).toBe(false);
    expect(await ownerTables(db, a)).toEqual(before);
  });

  const wrote: Record<string, number> = {};
  afterAll(() => console.log(`${label}, runs that wrote of 60:`, JSON.stringify(wrote)));
  it.each(named)("%s: do then undo leaves every table as it was", async (name, verb) => {
    await opts.reseed?.();
    const r = seeded(name.length * 7919 + name.charCodeAt(2));
    const its = (of: string) => input(of, r);
    const loop = opts.loop?.(verb, r);
    wrote[name] = await undoLoop(people(), opts.among ?? verbs, verb, r, its, loop);
  });
}
