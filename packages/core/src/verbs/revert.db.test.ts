/**
 * «Annulla» in a few statements (W-250) is «Annulla» a row at a time (floors.md 5): random writes
 * over the tables that point to each other — a name taken by another row, a child moved, a parent
 * and its children gone and made again, two verbs' rows in one list, a stranger's write in between
 * — each list put back both ways from the same state: the same answer, the same tables, the same
 * rows for his list of changes. The other person's rows never move.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { dryRun } from "../db/dry-run";
import { pgError } from "../db/pg-error";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, type Seeded } from "./property";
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

  const by = (way: "at once" | "by row") => (changes: Change[]) =>
    after(async (tx) => {
      const back: Change[] = [];
      return (await revert(tx, a, changes, back, way)).ok ? back : "refused";
    });
  const [atOnce, byRow] = [by("at once"), by("by row")];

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
        const [one, two] = [await atOnce(changes), await byRow(changes)];
        const said = `REVERT_FROM=${seed} REVERT_SEEDS=1, list ${i}: ${changes.map((c) => `${c.table} ${c.before.length}→${c.after.length}`).join(", ")}`;
        expect({ ...one, statements: 0 }, said).toEqual({ ...two, statements: 0 });
        expect(one.tables.b, said).toEqual(others);
        if (one.said === "done") {
          seen.done++;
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
    const under = [...TABLES.values()]
      .flatMap((t) => getTableConfig(t).foreignKeys)
      .filter((f) =>
        ["entries", "entry_values"].includes(
          getTableConfig(f.reference().foreignTable).name,
        ),
      );
    const [one, two] = [await atOnce(changes), await byRow(changes)];
    expect({ ...one, statements: 0 }).toEqual({ ...two, statements: 0 });
    // two reads, a look under each foreign key, two deletes, his list's line
    expect(one.statements).toBe(2 + under.length + 2 + 1);
    expect(two.statements).toBeGreaterThan(200);
  });
});
