/**
 * «Annulla» in a few statements (W-250) is «Annulla» a row at a time (floors.md 5): random writes
 * over the tables that point to each other — a name taken by another row, a child moved, a parent
 * and its children gone and made again, two verbs' rows in one list, a stranger's write in between
 * — each list put back both ways from the same state: the same answer, the same tables, the same
 * rows for his list of changes. The other person's rows never move.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { dryRun } from "../db/dry-run";
import { pgError } from "../db/pg-error";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { makeBrandOfVerb } from "../catalog/brand-of";
import { mergeItemsVerb } from "../catalog/merge";
import {
  pastOfLines,
  pastUndone,
  readersOf,
  readPast,
  written,
  type Past,
} from "../catalog/past-read";
import {
  addEntryLineVerb,
  removeEntryLineVerb,
  setEntryLineBrandVerb,
} from "../entries/lines";
import { setEntryStatusVerb } from "../entries/status";
import { createProductVerb, setEstimateVerb } from "../food/edit";
import { isKept } from "../food/kept-line";
import { applyRows, owned } from "../sync/batch";
import { turnFoodVerb } from "../food/turn";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { actVerb } from "./index";
import { netOf } from "./net";
import { run } from "./door";
import { seeded, strayId, type Seeded } from "./property";
import { keyOf, keyText, revert, TABLES, Writer, type Change } from "./writer";

/** Lists tried in each seed, and the seeds: more of them by hand, `REVERT_SEEDS=2000 REVERT_FROM=1`. */
const LISTS = 8;
const SEEDS = Number(process.env.REVERT_SEEDS ?? 20);
const FROM = Number(process.env.REVERT_FROM ?? 1);
const DAY = "2026-12-20";
const NAMES = ["riso", "pane", "latte", "Riso"];
type Id = { id: string };

/** A list of changes as each row's first and last: what a device, or a revert of it, makes of it. */
function ends(changes: Change[]) {
  const out = new Map<string, unknown[]>();
  for (const c of changes) {
    const keys = keyOf(TABLES.get(c.table)!);
    const at = (r: Record<string, unknown>) => c.table + keyText(keys, r);
    const after = new Map(c.after.map((r) => [at(r), r]));
    const before = new Map(c.before.map((r) => [at(r), r]));
    for (const k of new Set([...before.keys(), ...after.keys()])) {
      const had = out.get(k);
      out.set(k, [had ? had[0] : (before.get(k) ?? null), after.get(k) ?? null]);
    }
  }
  return [...out]
    .filter(([, [a, b]]) => JSON.stringify(a) !== JSON.stringify(b))
    .map((x) => JSON.stringify(x))
    .sort();
}

describe("revert: at once and by row (W-250)", () => {
  let db: Db;
  let a: Owner;
  let b: Owner;
  let close: () => Promise<void>;
  const wire: string[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    close = t.close;
    db = t.db as unknown as Db;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const plain = t.client.transaction.bind(t.client) as (
      fn: unknown,
    ) => Promise<unknown>;
    (t.client as unknown as { transaction: unknown }).transaction = (
      fn: (tx: object) => Promise<unknown>,
    ) =>
      plain((tx: Record<string, unknown>) =>
        fn(
          new Proxy(tx, {
            get(x, k) {
              const v = x[k as string];
              if (typeof v !== "function") return v;
              return (...p: unknown[]) => {
                if (k === "query" && !/savepoint/i.test(String(p[0])))
                  wire.push(String(p[0]));
                return (v as (...q: unknown[]) => unknown).apply(x, p);
              };
            },
          }),
        ),
      );
  });
  afterAll(() => close());

  /** One random write of `o`'s through a Writer; one the database refuses writes nothing. */
  async function write(tx: Db, o: Owner, r: Seeded, into: Change[]) {
    const ids = async (
      t: typeof s.entries | typeof s.catalogItems | typeof s.entryLines,
    ) =>
      (
        (await tx
          .select({ id: t.id })
          .from(t)
          .where(eq(t.userId, o.id))
          .orderBy(asc(t.id))) as Id[]
      ).map((x) => x.id);
    const [items, entries, lines] = [
      await ids(s.catalogItems),
      await ids(s.entries),
      await ids(s.entryLines),
    ];
    const some = (xs: string[]) => (xs.length ? r.pick(xs) : null);
    const [item, entry, line] = [some(items), some(entries), some(lines)];
    // his ids too come from the seed: the same seed gives the same rows, in the same order
    const id = () => {
      const hex = Array.from({ length: 32 }, () => r.int(0, 15).toString(16)).join("");
      return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
    };
    const act = async (w: Writer): Promise<unknown> => {
      const n = r.int(0, 13);
      if (n <= 1)
        return w.add(s.catalogItems, [
          {
            id: id(),
            catalog: "food",
            name: r.pick(NAMES),
            parentId: r.next() < 0.4 ? item : null,
          },
        ]);
      if (n === 2)
        return w.add(
          s.entries,
          Array.from({ length: r.int(1, 3) }, () => ({
            id: id(),
            kind: "meal",
            day: DAY,
            status: "done" as const,
            parentId: r.next() < 0.4 ? entry : null,
            itemId: r.next() < 0.4 ? item : null,
          })),
        );
      if (n === 3 && item)
        return w.change(s.catalogItems, eq(s.catalogItems.id, item), {
          name: r.pick(NAMES),
          deletedAt: r.next() < 0.3 ? new Date("2026-12-20T10:00:00Z") : null,
        });
      if (n === 4 && item) return w.drop(s.catalogItems, eq(s.catalogItems.id, item));
      if (n === 5 && entry) return w.drop(s.entries, eq(s.entries.id, entry));
      if (n === 6 && entry)
        return w.change(s.entries, eq(s.entries.id, entry), {
          note: r.word(),
          parentId: some(entries.filter((x) => x !== entry)),
        });
      if (n === 7 && entry)
        return w.put(
          s.entryValues,
          { entryId: entry, field: r.pick(["kcal", "ml"]), num: String(r.int(1, 9)) },
          { num: String(r.int(1, 9)) },
        );
      if (n === 8 && entry)
        return w.drop(s.entryValues, eq(s.entryValues.entryId, entry));
      if ((n === 9 || n === 10) && entry)
        return w.add(s.entryLines, [
          {
            id: id(),
            entryId: entry,
            position: r.int(0, 2),
            itemId: item,
            name: r.word(),
            quantity: "10",
            unit: "g",
          },
        ]);
      if (n === 11 && line && entry)
        return w.change(s.entryLines, eq(s.entryLines.id, line), {
          entryId: entry,
          position: r.int(0, 2),
        });
      if (n === 12 && entry) return w.drop(s.entryLines, eq(s.entryLines.entryId, entry));
      if (n === 13 && item)
        return w.change(
          s.entryLines,
          and(eq(s.entryLines.userId, o.id), eq(s.entryLines.itemId, item))!,
          { itemId: some(items) },
        );
      return null;
    };
    try {
      await tx.transaction(async (own) => {
        const w = new Writer(own as unknown as Db, o);
        await act(w);
        into.push(...w.changes);
      });
    } catch (e) {
      if (!pgError(e)?.code.startsWith("23")) throw e;
    }
  }

  /** What a way back says and leaves, and what it wrote; nothing of it stays. */
  const after = (way: (tx: Db) => Promise<Change[] | "refused">) =>
    dryRun(db, async (tx) => {
      let said: string;
      let wrote: Change[] = [];
      let statements = 0;
      try {
        // its own savepoint: what throws leaves the state to be read
        const got = await tx.transaction((own) => {
          wire.length = 0;
          return way(own as unknown as Db);
        });
        statements = wire.length;
        said = got === "refused" ? got : "done";
        if (got !== "refused") wrote = got;
      } catch (e) {
        said = pgError(e)?.code ?? (e as Error).message;
      }
      const tables = await all(tx);
      return { said, tables, wrote: ends(wrote), statements };
    });

  /** The list the last undo told, in its order. */
  let list: Change[] = [];
  const by = (way: "at once" | "by row") => (changes: Change[]) =>
    after(async (tx) => {
      list = [];
      return (await revert(tx, a, changes, list, way)).ok ? list : "refused";
    });
  const [atOnce, byRow] = [by("at once"), by("by row")];

  /**
   * The same rows on another device that gets an undo's list, sent as text and written one change at
   * a time (`storeBatch`): a row deleted while others still hang from it is refused there (23001).
   */
  const sent = (told: Change[]) =>
    dryRun(db, async (tx) => {
      await applyRows(tx, a, owned(a, JSON.parse(JSON.stringify(told)) as Change[]));
      return all(tx);
    });

  /** Both persons' rows in every owned table, in one statement. */
  const all = async (tx: Db) => {
    const of = (o: Owner) =>
      sql.join(
        [...TABLES].map(
          ([name, t]) =>
            sql`select ${name}::text as t, x::text as r from ${t} x where ${sql.identifier("x")}."user_id" = ${o.id}`,
        ),
        sql` union all `,
      );
    const read = async (o: Owner) => {
      const got = await tx.execute(sql`select t, r from (${of(o)}) z order by t, r`);
      return (got as unknown as { rows: { t: string; r: string }[] }).rows
        .filter((x) => x.t !== "changes")
        .map((x) => `${x.t} ${x.r}`);
    };
    return { a: await read(a), b: await read(b) };
  };

  it(`on random writes, the same answer, tables and rows as one row at a time: seeds ${FROM} to ${FROM + SEEDS - 1}`, async () => {
    const seen = { done: 0, refused: 0, error: 0, byRow: 0 };
    for (let seed = FROM; seed < FROM + SEEDS; seed++) {
      const r = seeded(seed);
      for (const t of ["changes", "entries", "catalog_items"])
        await db.execute(sql`delete from ${sql.identifier(t)}`);
      for (let i = 0; i < 6; i++) await write(db, b, r, []);
      const others = (await all(db)).b;
      for (let i = 0; i < LISTS; i++) {
        const changes: Change[] = [];
        const n = r.int(1, 10);
        for (let k = 0; k < n; k++) {
          await write(db, a, r, changes);
          // his own write from another tab, in the middle: not in the list
          if (r.next() < 0.03) await write(db, a, r, []);
        }
        if (r.next() < 0.15) await write(db, a, r, []);
        if (!changes.length) continue;
        const one = await atOnce(changes);
        const told = list;
        const two = await byRow(changes);
        const said = `REVERT_FROM=${seed} REVERT_SEEDS=1, list ${i}: ${changes.map((c) => `${c.table} ${c.before.length}→${c.after.length}`).join(", ")}`;
        expect({ ...one, statements: 0 }, said).toEqual({ ...two, statements: 0 });
        expect(one.tables.b, said).toEqual(others);
        if (one.said === "done") {
          seen.done++;
          expect(await sent(told), said).toEqual(one.tables);
          if (one.statements > two.statements) seen.byRow++;
          if (r.next() < 0.5) {
            expect(await revert(db, a, changes), said).toEqual({ ok: true });
            expect((await all(db)).a, said).toEqual(one.tables.a);
          }
        } else if (one.said === "refused") seen.refused++;
        else seen.error++;
      }
    }
    console.log(`undo, seeds ${FROM}-${FROM + SEEDS - 1}:`, JSON.stringify(seen));
    expect(seen.done).toBeGreaterThan(SEEDS * 3);
    if (SEEDS >= 20) expect(seen.refused + seen.error).toBeGreaterThan(3);
  }, 1_800_000);

  const seen = { done: 0, refused: 0, error: 0, kept: 0, let: 0, apart: 0, counted: 0 };
  /** Random commands on foods eaten, any of the last ones undone both ways, each seed by itself. */
  async function foodsEaten(seed: number) {
    const r = seeded(seed);
    for (const t of ["changes", "entries", "catalog_values", "catalog_items"])
      await db.execute(sql`delete from ${sql.identifier(t)}`);
    const own = { userId: a.id };
    const foods: string[] = [];
    const field = () => r.pick(["vitC", "vitC", "ca", "carbs_free", "group", "edible"]);
    const num = () => String(r.int(1, 99));
    const item = async (name: string, parentId: string | null) => {
      const catalog = parentId ? "product" : "food";
      const row = { ...own, id: strayId(r), catalog, name, parentId };
      const [made] = await db.insert(s.catalogItems).values(row).returning();
      for (const f of ["vitC", "ca", "carbs_free"])
        if (r.next() < 0.7)
          await db.insert(s.catalogValues).values({
            ...own,
            itemId: made!.id,
            field: f,
            num: num(),
            source: "typed",
          });
      return made!.id;
    };
    for (const name of ["Kiwi", "Pera"]) {
      foods.push(await item(name, null));
      for (const brand of ["Lidl", "Coop"]) {
        if (r.next() < 0.4) continue;
        const product = await item(brand, foods.at(-1)!);
        const pack = { ...own, id: strayId(r), catalog: "format", name: "500 g" };
        await db.insert(s.catalogItems).values({ ...pack, parentId: product });
        // read by no line, whatever it says
        const says = { itemId: pack.id, field: "vitC", num: num(), source: "typed" };
        await db.insert(s.catalogValues).values({ ...own, ...says });
      }
    }
    const brands = async () =>
      (await db.select().from(s.catalogItems).orderBy(asc(s.catalogItems.id))).filter(
        (x) => x.catalog === "product",
      );
    const line = async () => {
      const itemId = r.pick(foods);
      const its = (await brands()).filter((x) => x.parentId === itemId);
      return {
        ...{ itemId, name: "Riga", quantity: "100", unit: "g" },
        productId: its.length && r.next() < 0.6 ? r.pick(its).id : null,
        per100: { kcal: "100" },
      };
    };
    // the uses of the last ninety days, and older ones
    const recent = new Date().toISOString().slice(0, 10);
    const meals: string[] = [];
    for (let i = 0; i < 6; i++) {
      const day = r.pick([recent, recent, "2026-01-02"]);
      const row = {
        ...own,
        id: strayId(r),
        kind: "meal",
        day,
        status: r.pick(["done", "done", "planned"] as const),
      };
      const [e] = await db.insert(s.entries).values(row).returning();
      meals.push(e!.id);
    }
    const did: { name: string; changes: Change[] }[] = [];
    const does = async (name: string, verb: unknown, input: unknown) => {
      const got = await run<unknown, unknown>(db, a, verb as never, input as never, {
        id: strayId(r),
      });
      if (got.ok && got.changes.length) did.push({ name, changes: got.changes });
    };
    const act = (verb: string, type: string, id: string, payload: unknown = {}) =>
      does(verb, actVerb, { verb, type, id, payload, at: new Date() });
    const one = async (i: number) => {
      const [food, other, meal] = [r.pick(foods), r.pick(foods), r.pick(meals)];
      const all = await brands();
      const product = all.length ? r.pick(all) : null;
      const lines = await db.select().from(s.entryLines).orderBy(asc(s.entryLines.id));
      const n = i < 8 ? r.int(0, 2) : r.int(0, 16);
      if (n <= 1) return does("line", addEntryLineVerb, { id: meal, line: await line() });
      if (n <= 3) {
        const status = n === 2 ? "done" : r.pick(["done", "planned"]);
        return does("tick", setEntryStatusVerb, { id: meal, status });
      }
      if (n <= 7) {
        const f = field();
        const itemId = product && r.next() < 0.5 ? product.id : food;
        if (f === "group") {
          const group = r.pick(["fruit", "legumes"]);
          return act("edit", "food", food, { values: { group } });
        }
        if (f === "edible")
          return act("edit", "food", food, { values: { edible: r.int(40, 99) } });
        const to = r.next() < 0.2 ? null : num();
        return does("value", setEstimateVerb, { itemId, field: f, num: to });
      }
      if (n === 8 || n === 9)
        return does("marca", createProductVerb, {
          ...{ foodId: food, brand: r.pick(["Lidl", "Coop", "M" + i]) },
          values: { vitC: num() },
        });
      if (n <= 11 && product)
        return act(r.pick(["archive", "restore", "delete"]), "product", product.id);
      if (n === 12 && food !== other)
        return does("join", mergeItemsVerb, {
          keepId: other,
          goneId: food,
          at: new Date(),
        });
      if (n === 13 && food !== other) {
        const as = { keepId: other, goneId: food, brand: "Forno" };
        return does("made a marca", makeBrandOfVerb, { ...as, at: new Date() });
      }
      if (n <= 15 && lines.length) {
        const l = r.pick(lines);
        const its = all.filter((x) => x.parentId === l.itemId);
        const productId = its.length && r.next() < 0.7 ? r.pick(its).id : null;
        const to = { itemId: l.itemId, productId, formatId: null, name: "Riga" };
        const which = { id: l.entryId, lineId: l.id };
        const per100 = { kcal: num() };
        return does("line's marca", setEntryLineBrandVerb, {
          ...which,
          to: { ...to, unit: "g", per100 },
        });
      }
      if (n === 16 && lines.length && r.next() < 0.5) {
        const l = r.pick(lines);
        return does("line off", removeEntryLineVerb, { id: l.entryId, lineId: l.id });
      }
      return n === 16 ? does("turned", turnFoodVerb, { id: food, to: "recipe" }) : null;
    };
    /** Whether they touch each row once: others go back a row at a time (`net.ts`). */
    const once = (changes: Change[]) => {
      try {
        return !!netOf(a, changes);
      } catch {
        return false;
      }
    };
    for (let i = 0; i < 40; i++) {
      await one(i);
      if (i < 8 || !did.length || r.next() < 0.3) continue;
      // any of the last ones: what came after it may have leant on what it kept
      const last = did.length - 1;
      const ofFood = did.flatMap((d, k) => (/^(line|tick)$/.test(d.name) ? [] : [k]));
      const at =
        ofFood.length && r.next() < 0.8 ? r.pick(ofFood.slice(-10)) : r.int(0, last);
      const both = at > 0 && r.next() < 0.15;
      const some = did.slice(both ? at - 1 : at, at + 1);
      const changes = some.flatMap((d) => d.changes);
      const here = await atOnce(changes);
      const told = list;
      const there = await byRow(changes);
      const said = `REVERT_FROM=${seed} REVERT_SEEDS=1, at ${i}: ${some.map((d) => d.name).join(", ")}`;
      expect({ ...here, statements: 0 }, said).toEqual({ ...there, statements: 0 });
      if (here.said !== "done") {
        if (here.said === "refused") seen.refused++;
        else seen.error++;
        continue;
      }
      seen.done++;
      expect(await sent(told), said).toEqual(here.tables);
      // in a transaction: the rows held, the lock, the rest of the read, the write
      if (here.statements > 4) {
        seen.apart++;
        // a name one marca joined frees for another is the one left to the way by row
        const names = /join|marca$/.test(some[0]!.name);
        expect(both || names || !once(changes), said).toBe(true);
      }
      const its = changes.filter((c) => c.table === "entry_line_values");
      const name = (x: Record<string, unknown>) => `${x["lineId"]} ${x["field"]}`;
      const after = new Set(its.flatMap((c) => c.after.map(name)));
      const own = its.flatMap((c) => [...c.before, ...c.after]);
      const numbers = new Set(
        own.flatMap((x) => (isKept(x["field"] as string) ? [] : x["lineId"])),
      );
      const gone = new Set<string>();
      for (const x of here.wrote) {
        const [k, [was, is]] = JSON.parse(x) as [string, [never, never]];
        if (k.startsWith("entry_line_values") && !is) gone.add(name(was));
      }
      // the rows they wrote that stay, a later change leaning on them; those of a food left
      if (
        own.some(
          (x) => !numbers.has(x["lineId"]) && after.has(name(x)) && !gone.has(name(x)),
        )
      )
        seen.kept++;
      if ([...gone].some((x) => !after.has(x))) seen.let++;
      if (r.next() < 0.4) {
        // what each line eaten reads after it, worked out before it
        const w = new Writer(db, a);
        const ids = (await db.select({ id: s.entryLines.id }).from(s.entryLines)).map(
          (x) => x.id,
        );
        const before = await readPast(w, pastUndone(w, ids, changes));
        const undone = changes
          .map((c) => ({ ...c, before: c.after, after: c.before }))
          .reverse();
        const then = once(changes) ? written(before, undone) : null;
        // the same with the lock in the read's own statement
        expect(await revert(db, a, changes), said).toEqual({ ok: true });
        if (then) {
          const is = await readPast(
            w,
            pastOfLines(
              w,
              then.lines.map((l) => l.id),
            ),
          );
          const [guess, read] = [readersOf(then).now, readersOf(is).now];
          const at = (x: Past) => new Map(x.lines.map((l) => [l.id, l]));
          const stored = at(is);
          expect(stored.size, said).toBe(then.lines.length);
          // the rows kept are the undo's to write: read without them, on both sides
          const bare = (l: Past["lines"][number]) => ({ ...l, values: {} });
          for (const l of then.lines)
            expect(guess(bare(l)), said).toEqual(read(bare(stored.get(l.id)!)));
          if (before.moves) seen.counted++;
        }
        expect((await all(db)).a, said).toEqual(here.tables.a);
        did.splice(both ? at - 1 : at, some.length);
      }
    }
  }

  it(`what the lines eaten keep, the same as one row at a time: seeds ${FROM} to ${FROM + SEEDS - 1}`, async () => {
    for (let seed = FROM; seed < FROM + SEEDS; seed++) await foodsEaten(seed);
    console.log(
      `undo of what is kept, seeds ${FROM}-${FROM + SEEDS - 1}:`,
      JSON.stringify(seen),
    );
    expect(seen.done).toBeGreaterThan(SEEDS * 3);
    if (SEEDS >= 20)
      expect(Math.min(seen.kept, seen.let, seen.counted)).toBeGreaterThan(0);
  }, 1_800_000);

  it("an entry moved under its own child, then dropped: the child is lost, so it is refused as by row", async () => {
    const changes: Change[] = [];
    await db.transaction(async (tx) => {
      const w = new Writer(tx as unknown as Db, a);
      const made = { kind: "meal", day: DAY, status: "done" as const };
      const [top] = await w.add(s.entries, [made]);
      const [child] = await w.add(s.entries, [{ ...made, parentId: top!.id }]);
      w.changes.length = 0;
      await w.change(s.entries, eq(s.entries.id, top!.id), { parentId: child!.id });
      // its child goes by the cascade: the changes do not say it
      await w.drop(s.entries, eq(s.entries.id, top!.id));
      changes.push(...w.changes);
    });
    const [one, two] = [await atOnce(changes), await byRow(changes)];
    expect(two.said).toBe("23503");
    expect({ ...one, statements: 0 }).toEqual({ ...two, statements: 0 });
  });

  it("a line put back whose entry another device removed since is refused, nothing written (W-237)", async () => {
    const made = { kind: "meal", day: DAY, status: "done" as const };
    const food = { quantity: "10", unit: "g", name: "riso", position: 0 };
    /** `write` through a Writer of its own: what it wrote. */
    const wrote = (write: (w: Writer) => Promise<unknown>) =>
      db.transaction(async (tx) => {
        const w = new Writer(tx as unknown as Db, a);
        await write(w);
        return w.changes;
      });
    const [id, other, item] = [0, 1, 2].map(() => crypto.randomUUID()) as [
      string,
      string,
      string,
    ];
    const added = await wrote((w) => w.add(s.entries, [{ ...made, id }]));
    await wrote((w) => w.add(s.catalogItems, [{ id: item, catalog: "food", name: "R" }]));
    await wrote((w) => w.add(s.entries, [{ ...made, id: other, note: "stays" }]));
    const line = { ...food, id: crypto.randomUUID(), entryId: id };
    const ofFood = { ...food, id: crypto.randomUUID(), entryId: other, itemId: item };
    await wrote((w) => w.add(s.entryLines, [line]));
    await wrote((w) => w.add(s.entryLines, [ofFood]));
    // the entry's note goes back before the line cannot: it must not stay
    const removed = await wrote(async (w) => {
      await w.drop(s.entryLines, eq(s.entryLines.id, line.id));
      await w.change(s.entries, eq(s.entries.id, other), { note: "changed" });
    });
    const itsFood = await wrote((w) =>
      w.drop(s.entryLines, eq(s.entryLines.id, ofFood.id)),
    );
    // the other device's «Annulla» of its add, and a food removed for good
    expect(await revert(db, a, added)).toEqual({ ok: true });
    await wrote((w) => w.drop(s.catalogItems, eq(s.catalogItems.id, item)));
    const now = await all(db);
    for (const list of [removed, itsFood])
      for (const way of ["at once", "by row"] as const) {
        const back: Change[] = [];
        expect(await revert(db, a, list, back, way), way).toEqual({
          ok: false,
          refused: "changed",
        });
        expect(back).toEqual([]);
        expect(await all(db)).toEqual(now);
      }
  });

  it("a list out of its order is our fault: thrown, not «changed»", async () => {
    const list: Change[] = [];
    await db.transaction(async (tx) => {
      const w = new Writer(tx as unknown as Db, a);
      const [e] = await w.add(s.entries, [{ kind: "meal", day: DAY, status: "done" }]);
      const line = {
        entryId: e!.id,
        position: 0,
        name: "riso",
        quantity: "1",
        unit: "g",
      };
      await w.add(s.entryLines, [line]);
      w.changes.length = 0;
      await w.drop(s.entryLines, eq(s.entryLines.entryId, e!.id));
      await w.drop(s.entries, eq(s.entries.id, e!.id));
      list.push(...w.changes);
    });
    expect((await byRow([...list].reverse())).said).toBe("23503");
    expect((await byRow(list)).said).toBe("done");
  });

  it("a marca made with lines moved to it: undone by row too, and «changed» once a line moved on", async () => {
    const [keepId, goneId, entryId, lineId] = [0, 1, 2, 3].map(() =>
      crypto.randomUUID(),
    ) as [string, string, string, string];
    const own = { userId: a.id };
    await db.insert(s.catalogItems).values([
      { ...own, id: keepId, catalog: "food", name: "Passata" },
      { ...own, id: goneId, catalog: "food", name: "Passata (Mutti)" },
    ]);
    await db
      .insert(s.entries)
      .values({ ...own, id: entryId, kind: "meal", day: DAY, status: "done" });
    const food = { quantity: "10", unit: "g", name: "Passata", position: 0 };
    await db
      .insert(s.entryLines)
      .values({ ...own, ...food, id: lineId, entryId, itemId: goneId });
    const input = { goneId, keepId, brand: "Mutti", at: new Date() };
    const made = await run(db, a, makeBrandOfVerb, input, { id: crypto.randomUUID() });
    if (!made.ok) throw new Error("not made");
    const [one, two] = [await atOnce(made.changes), await byRow(made.changes)];
    expect(two.said).toBe("done");
    expect({ ...one, statements: 0 }).toEqual({ ...two, statements: 0 });
    await db
      .update(s.entryLines)
      .set({ quantity: "20" })
      .where(eq(s.entryLines.id, lineId));
    for (const way of [atOnce, byRow])
      expect((await way(made.changes)).said).toBe("refused");
  });

  it("a list that names another's row writes nothing", async () => {
    const made: Change[] = [];
    await db.transaction(async (tx) => {
      const w = new Writer(tx as unknown as Db, b);
      const [e] = await w.add(s.entries, [{ kind: "note", day: DAY, status: "done" }]);
      await w.change(s.entries, eq(s.entries.id, e!.id), { note: "sua" });
      made.push(...w.changes);
    });
    const others = (await all(db)).b;
    const his = made.map((c) => ({
      ...c,
      before: c.before.map((x) => ({ ...x, userId: a.id })),
      after: c.after.map((x) => ({ ...x, userId: a.id })),
    }));
    // a row he once dropped, its key now another's
    const dropped = [{ table: "entries", before: his[1]!.after, after: [] }];
    for (const list of [made, made.slice(1), his, his.slice(1), dropped]) {
      const [one, two] = [await atOnce(list), await byRow(list)];
      expect(one).toEqual({ ...two, statements: one.statements });
      expect(one.said).not.toBe("done");
      expect(one.tables.b).toEqual(others);
    }
  });

  it("the undo of a session of 40 exercises is a statement a table, not a row", async () => {
    const changes: Change[] = [];
    await db.transaction(async (tx) => {
      const w = new Writer(tx as unknown as Db, a);
      const [top] = await w.add(s.entries, [
        { kind: "session", day: DAY, status: "done" },
      ]);
      for (let i = 0; i < 40; i++) {
        const [e] = await w.add(s.entries, [
          { kind: "session_exercise", day: DAY, status: "done", parentId: top!.id },
        ]);
        await w.add(s.entryValues, [{ entryId: e!.id, field: "restSec", num: "90" }]);
      }
      changes.push(...w.changes);
    });
    const [one, two] = [await atOnce(changes), await byRow(changes)];
    expect({ ...one, statements: 0 }).toEqual({ ...two, statements: 0 });
    // the rows held, the lock (inside a transaction, by itself), those under them, the deletes with the line
    expect(one.statements).toBe(4);
    expect(two.statements).toBeGreaterThan(200);
  });
});
