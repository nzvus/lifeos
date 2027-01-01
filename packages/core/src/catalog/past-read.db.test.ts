// What a food's write keeps on the days eaten, worked out from what was read before it (`past-read.ts`
// `written`, W-286 (2), floors.md 5): the same rows, and the same after «Annulla», as the plain way —
// each write a statement, and what the lines read read again after it — on random foods and commands.
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb } from "../db/test-db";
import { nextPosition } from "../entries/aside";
import { addEntryLineVerb, setEntryLineBrandVerb } from "../entries/lines";
import { setEntryStatusVerb } from "../entries/status";
import { createEntryVerb, updateEntryVerb } from "../entries/write";
import { createProductVerb, setEstimateVerb } from "../food/edit";
import { KIND_FIELDS } from "../food/kinds";
import { removeBrandVerb } from "../food/remove";
import { setSourceVerb } from "../food/set-source";
import { saidAs } from "../food/source";
import type { IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { actVerb } from "../verbs";
import { defineVerb, run } from "../verbs/door";
import { seeded, strayId } from "../verbs/property";
import { revert, Writer, type Change } from "../verbs/writer";
import { keepDrift, keepSaid, keepStatus } from "./keep-past";
import { pastOf, readPast, written, type Past } from "./past-read";

const { catalogItems, catalogValues, entries, entryLines, entryLineValues } = s;

let sides: { db: Db; close: () => Promise<void> }[];
beforeEach(async () => {
  const both = [
    await createTestDb({ reads: "plain" }),
    await createTestDb({ reads: "plain" }),
  ];
  sides = both.map((t) => ({ db: t.db as unknown as Db, close: t.close }));
});
afterEach(async () => {
  for (const x of sides) await x.close();
});

/** A command the plain way: `write` its statements, one after the other. */
const plain = (write: (w: Writer) => Promise<unknown>) =>
  defineVerb({ name: "plain", input: z.object({}), write });
const again = (w: Writer, food: string, change: () => Promise<unknown>) =>
  keepSaid(w, [food], change, "read again");
const valueAt = (itemId: string, field: string) =>
  and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field))!;

/** What is eaten of these foods, in one order. */
async function eatenOf(db: Db, o: Owner, foods: string[]) {
  const w = new Writer(db, o);
  return inOrder(await readPast(w, pastOf(w, foods, "2026-12-20" as IsoDate)));
}
const by = (a: object, b: object) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
const inOrder = ({ lines, things }: Past): Past => ({
  ...{ drift: [], counts: false },
  lines: [...lines].sort(by),
  things: things.map((t) => ({ ...t, says: [...t.says].sort(by) })).sort(by),
});

/** The rows a food's write may touch, but their times. */
async function rows(db: Db) {
  const items = await db.select().from(catalogItems);
  return {
    kept: (await db.select().from(entryLineValues)).map((r) => JSON.stringify(r)).sort(),
    values: (await db.select().from(catalogValues)).map((r) => JSON.stringify(r)).sort(),
    items: items.map((r) => [r.id, r.name, !!r.archivedAt, !!r.deletedAt].join()).sort(),
  };
}

const SEEDS = Number(process.env.PAST_SEEDS ?? 6);
const met = new Map<string, number>();
it.each(Array.from({ length: SEEDS }, (_, i) => i + 1))(
  "random writes, each as the plain way, then undone (seed %i)",
  async (seed) => {
    const r = seeded(seed);
    const o = ownerFromVerifiedSession(strayId(r));
    const put = async (table: unknown, values: object[]) => {
      if (values.length)
        for (const { db } of sides)
          await db.insert(table as typeof entries).values(values as never);
    };
    await put(s.user, [{ id: o.id, name: "a", email: "a@example.test" }]);
    const own = { userId: o.id };
    const field = () =>
      r.pick(["vitC", "ca", "caffeine", "water", "carbs_whole", "carbs_free", "kcal"]);
    // more decimals than are stored, at times
    const num = () => String(r.int(1, 999_999) / r.pick([1e4, 1e4, 1e6]));
    const foods: string[] = [];
    const brands: { id: string; food: string }[] = [];
    const item = async (name: string, parentId: string | null) => {
      const id = strayId(r);
      const catalog = parentId ? "product" : "food";
      const said = new Map(
        Array.from({ length: r.int(0, 6) }, () => {
          const f = field();
          return [f, { field: f, num: num(), source: r.pick(["label", "typed"]) }];
        }),
      );
      const values = [
        ...said.values(),
        ...(r.next() < 0.3 ? [{ field: "edible", num: String(r.int(40, 99)) }] : []),
      ];
      await put(catalogItems, [{ ...own, id, catalog, name, parentId }]);
      await put(
        catalogValues,
        values.map((v) => ({ ...own, itemId: id, ...v })),
      );
      if (parentId) brands.push({ id, food: parentId });
      else foods.push(id);
    };
    for (let i = 0; i < 3; i++) {
      await item(`Cibo ${i}`, null);
      for (const n of ["Lidl", "Coop", "Mutti"])
        if (r.next() < 0.6) await item(n, foods.at(-1)!);
    }
    // one food is held by a pasto
    const dish = strayId(r);
    await put(catalogItems, [{ ...own, id: dish, catalog: "recipe", name: "Pasto" }]);
    const part = { itemId: dish, partItemId: foods[0], position: 0, quantity: "50" };
    await put(s.catalogParts, [{ ...own, ...part, unit: "g" }]);
    const line = () => {
      const food = r.pick(foods);
      const of = brands.filter((b) => b.food === food);
      return {
        ...{ itemId: food, name: "Riga", quantity: "100", unit: "g" },
        productId: of.length && r.next() < 0.5 ? r.pick(of).id : null,
        per100: { kcal: "100", ...(r.next() < 0.2 ? { "stato.lessato": "1" } : {}) },
      };
    };
    const meals: string[] = [];
    for (let i = 0; i < 8; i++) {
      const [id, lineId, { per100, ...l }] = [strayId(r), strayId(r), line()];
      const day = r.pick(["2026-08-01", "2026-12-19", "2026-12-20"]);
      const status = r.pick(["done", "done", "planned"]);
      await put(entries, [{ ...own, id, kind: "meal", day, status }]);
      await put(entryLines, [{ ...own, ...l, id: lineId, entryId: id, position: 0 }]);
      await put(
        entryLineValues,
        Object.entries(per100).map(([f, n]) => ({ ...own, lineId, field: f, num: n })),
      );
      meals.push(id);
    }

    type Did = { ok: boolean; value: unknown; changes: Change[] };
    type Way = [verb: unknown, input: unknown, id?: string];
    const did: { why: string; changes: Change[][] }[] = [];
    const both = async (why: string, here: Way, there: (got: unknown) => Way | null) => {
      const go = (db: Db, [verb, input, id]: Way) =>
        run<unknown, unknown>(db, o, verb as never, input as never, {
          id,
        }) as Promise<Did>;
      const was = await eatenOf(sides[0]!.db, o, foods);
      const one = await go(sides[0]!.db, here);
      expect(one.ok, why).toBe(true);
      const way = there(one.value);
      const two = way
        ? await go(sides[1]!.db, way)
        : { ok: true, value: null, changes: [] };
      expect(await rows(sides[0]!.db), why).toEqual(await rows(sides[1]!.db));
      if (!one.changes.length) return;
      did.push({ why, changes: [one.changes, two.changes] });
      // what the lines read, worked out from the rows written: as the database reads it after them
      const is = written(was, one.changes);
      const counted = one.changes.some((c) => /^entr(ies|y_lines)$/.test(c.table));
      expect(is === null, why).toBe(counted);
      if (is) expect(inOrder(is), why).toEqual(await eatenOf(sides[0]!.db, o, foods));
      const kept = one.changes.some((c) => c.table === "entry_line_values");
      const [name] = why.split(" ");
      met.set(name!, (met.get(name!) ?? 0) + 1);
      if (kept) met.set(name + " kept", (met.get(name + " kept") ?? 0) + 1);
    };
    let now = new Date();
    const act = (verb: string, type: string, id: string, payload: unknown = {}): Way => [
      actVerb,
      { verb, type, id, payload, at: now },
    ];

    for (let i = 0; i < 18; i++) {
      // each at its own minute: a food comes back with what its own archiving stamped
      now = new Date(Date.UTC(2026, 11, 20, 12, i));
      const brand = brands.length ? r.pick(brands) : { id: strayId(r), food: foods[0]! };
      const food = r.pick(foods);
      const [its, id] = r.next() < 0.5 ? [food, food] : [brand.food, brand.id];
      const f = field();
      const n = num();
      const what = r.pick([
        "value",
        "value",
        "gone",
        "source",
        "group",
        "made",
        "binned",
        "archived",
        "back",
        "tick",
        "line",
      ]);
      const why = `${what} at ${i}, seed ${seed}`;
      if (what === "value" || what === "gone") {
        const to = what === "gone" ? null : n;
        // the act writes the label's own
        if (f === "kcal") continue;
        const row = { itemId: id, field: f, num: n, source: "typed", confidence: "1" };
        await both(why, [setEstimateVerb, { itemId: id, field: f, num: to }], (got) =>
          got === "gone" || got === "field"
            ? null
            : [
                plain((w) =>
                  again(w, its, async () => {
                    await w.drop(catalogValues, valueAt(id, f));
                    if (to !== null) await w.add(catalogValues, [row]);
                  }),
                ),
                {},
              ],
        );
      }
      // where a vitamin comes from moves no day, nor does a source it has already
      if (what === "source")
        await both(
          why,
          [setSourceVerb, { of: "item", id, field: f, source: "table" }],
          (got) =>
            got
              ? [
                  plain(async (w) => {
                    const [had] = await w.db
                      .select()
                      .from(catalogValues)
                      .where(valueAt(id, f));
                    const source = had && saidAs(f, had.source, "table");
                    const set = () =>
                      w.change(catalogValues, valueAt(id, f), { source: source! });
                    if (source)
                      await (KIND_FIELDS.includes(f) ? again(w, its, set) : set());
                  }),
                  {},
                ]
              : null,
        );
      if (what === "group") {
        const group = r.pick(["fruit", "legumes"]);
        await both(why, act("edit", "food", food, { values: { group } }), () => [
          plain((w) =>
            again(w, food, async () => {
              await w.drop(catalogValues, valueAt(food, "group"));
              await w.add(catalogValues, [{ itemId: food, field: "group", text: group }]);
            }),
          ),
          {},
        ]);
      }
      if (what === "made") {
        const made = strayId(r);
        const ask = {
          foodId: food,
          brand: r.pick(["Lidl", `M${i}`]),
          values: { [f]: n },
        };
        await both(why, [createProductVerb, ask, made], (got) => {
          if (typeof got === "string") return null;
          brands.push({ id: made, food });
          const row = { id: made, catalog: "product", name: ask.brand, parentId: food };
          return [
            plain(async (w) => {
              await w.add(catalogItems, [row]);
              const says = () =>
                w.add(catalogValues, [{ itemId: made, field: f, num: n }]);
              await (f === "kcal" ? says() : again(w, food, says));
            }),
            {},
          ];
        });
      }
      if (what === "binned")
        await both(why, [removeBrandVerb, { productId: brand.id, at: now }], (got) => {
          if (got === "gone") return null;
          const { how, ids } = got as { how: string; ids: string[] };
          const set = how === "deleted" ? { deletedAt: now } : { archivedAt: now };
          return [
            plain((w) =>
              again(w, brand.food, () =>
                w.change(catalogItems, inArray(catalogItems.id, ids), set),
              ),
            ),
            {},
          ];
        });
      if (what === "archived" || what === "back") {
        const set = what === "back" ? null : now;
        const [type, verb] = [
          id === food ? "food" : "product",
          set ? "archive" : "restore",
        ];
        await both(why, act(verb, type, id), (got) =>
          (got as { ok: boolean }).ok
            ? [
                plain(async (w) => {
                  const at = eq(catalogItems.id, id);
                  const [was] = await w.db.select().from(catalogItems).where(at);
                  // one deleted comes back where it was, archived if it was
                  const to = was!.deletedAt ? { deletedAt: null } : { archivedAt: set };
                  await again(w, its, () => w.change(catalogItems, at, to));
                }),
                {},
              ]
            : null,
        );
      }
      const meal = r.pick(meals);
      if (what === "tick") {
        const status = r.pick(["done", "planned"] as const);
        await both(why, [setEntryStatusVerb, { id: meal, status }], (was) => [
          plain(async (w) => {
            await w.change(entries, eq(entries.id, meal), { status });
            await keepStatus(w, meal, was as string, status);
          }),
          {},
        ]);
      }
      if (what === "line") {
        const [lineId, l] = [strayId(r), line()];
        const { per100, ...rest } = l;
        await both(why, [addEntryLineVerb, { id: meal, line: l }, lineId], () => [
          plain(async (w) => {
            const [e] = await w.db.select().from(entries).where(eq(entries.id, meal));
            const position = await nextPosition(w, meal);
            await w.add(entryLines, [{ ...rest, id: lineId, entryId: meal, position }]);
            // there already, the line counts as a use by itself
            const [kept] = e!.status === "done" ? await keepDrift(w, [l]) : [];
            const all = Object.entries<string>({ ...per100, ...kept });
            await w.add(
              entryLineValues,
              all.map(([k, x]) => ({ lineId, field: k, num: x })),
            );
          }),
          {},
        ]);
      }
      if (did.length && r.next() < 0.3) {
        // the last one, or any before it: refused the same, or undone the same
        const at = r.next() < 0.6 ? did.length - 1 : r.int(0, did.length - 1);
        const [d] = did.splice(at, 1);
        const [one, two] = [
          await revert(sides[0]!.db, o, d!.changes[0]!),
          await revert(sides[1]!.db, o, d!.changes[1]!),
        ];
        expect(one, `${d!.why} undone at ${i}`).toEqual(two);
        expect(await rows(sides[0]!.db), `${d!.why} undone at ${i}`).toEqual(
          await rows(sides[1]!.db),
        );
        // a marca whose making is undone is no more
        const there = await sides[0]!.db
          .select({ id: catalogItems.id })
          .from(catalogItems);
        const live = new Set(there.map((x) => x.id));
        brands.splice(0, brands.length, ...brands.filter((b) => live.has(b.id)));
        met.set("undone " + one.ok, (met.get("undone " + one.ok) ?? 0) + 1);
      }
    }
  },
  60_000,
);

it("every write came up, and kept something on a day eaten", () => {
  const names = [
    "value",
    "gone",
    "source",
    "group",
    "made",
    "binned",
    "archived",
    "back",
  ];
  for (const n of [...names, "tick", "line"]) expect(met.get(n), n).toBeGreaterThan(0);
  for (const n of ["value", "group", "made", "binned", "tick"])
    expect(met.get(n + " kept"), n + " kept").toBeGreaterThan(0);
  expect(met.get("undone true")).toBeGreaterThan(5);
});

it("a row to be written is read as it will be stored; a use is the database's to count", () => {
  const thing = { id: "k", name: "Kiwi", parentId: null, gone: false, archived: false };
  const says = [{ field: "ca", num: "1.0000", text: null, source: "label" }];
  const line = { id: "l", itemId: "k", productId: null, values: {} };
  const things = [{ ...thing, parts: 1, uses: 0, says }];
  const past: Past = { lines: [line], things, drift: [], counts: false };
  const stored = (rows: object[]) =>
    written(past, [{ table: "catalog_values", before: [], after: rows as never }])!
      .things;
  // four decimals, half up, and typed unless it says where it is from
  expect(stored([{ itemId: "k", field: "ca", num: "2.00005" }])[0]!.says).toEqual([
    { field: "ca", num: "2.0001", text: null, source: "typed" },
  ]);
  const part = { table: "catalog_parts", before: [{ partItemId: "k" }], after: [] };
  expect(written(past, [part])!.things[0]!.parts).toBe(0);
  for (const table of ["entries", "entry_lines"])
    expect(written(past, [{ table, before: [], after: [{ id: "x" }] }])).toBeNull();
});

it("an undo counts the lines and uses it moves, but those of an entry eaten no more beside a line that is", () => {
  const product = (id: string, parentId: string, uses: number) => ({
    ...{ id, name: id, parentId, gone: false, archived: false },
    ...{ parts: 0, uses, says: [] },
  });
  const line = (id: string) => ({ id, itemId: "pear", productId: "lidl", values: {} });
  const past: Past = {
    ...{ lines: [line("a"), line("b")], drift: [], counts: false },
    things: [product("lidl", "pear", 3), product("coop", "kiwi", 0)],
    moves: { on: { a: "1", b: "2" }, counts: ["1"], uses: [["lidl", "pear", 3]] },
  };
  const row = (id: string, entryId: string, to: object) => ({
    ...line(id),
    entryId,
    ...to,
  });
  const back = { itemId: "kiwi", productId: "coop" };
  const both = (to: object) => [row("a", "1", to), row("b", "2", to)];
  const moved = { table: "entry_lines", before: both({}), after: both(back) };
  const is = written(past, [moved])!;
  // the second's entry is no use: planned, or of long ago
  expect(is.things.map((t) => t.uses)).toEqual([2, 1]);
  expect(is.lines.map((l) => l.productId)).toEqual(["coop", "coop"]);
  const entry = (id: string, status: string) => ({ id, kind: "meal", day: "1", status });
  const unticked = (...ids: string[]) => ({
    table: "entries",
    before: ids.map((id) => entry(id, "done")),
    after: ids.map((id) => entry(id, "planned")),
  });
  expect(written(past, [unticked("1")])).toBeNull();
  expect(written(past, [unticked("1", "2")])!.lines).toEqual([]);
  const noted = { ...unticked("1"), after: [{ ...entry("1", "done"), note: "x" }] };
  expect(written(past, [noted])!.lines).toHaveLength(2);
});

it("a line about to be written counts as a use, one it takes the place of no more (ADR-0068)", async () => {
  const { db } = sides[0]!;
  const o = ownerFromVerifiedSession(strayId(seeded(1)));
  await db.insert(s.user).values({ id: o.id, name: "a", email: "a@example.test" });
  const item = async (
    name: string,
    vitC: string | null,
    parentId: string | null = null,
  ) => {
    const catalog = parentId ? "product" : "food";
    const row = { userId: o.id, catalog, name, parentId };
    const [i] = await db.insert(catalogItems).values(row).returning();
    const value = { userId: o.id, itemId: i!.id, field: "vitC", num: vitC };
    if (vitC) await db.insert(catalogValues).values(value);
    return i!.id;
  };
  const food = await item("Kiwi", null);
  const [lidl, coop] = [await item("Lidl", "10", food), await item("Coop", "70", food)];
  const line = (productId: string | null) => ({
    ...{ itemId: food, productId, name: "Riga", quantity: "100", unit: "g" },
    per100: { kcal: "100" },
  });
  // a day of now: its uses are of the last ninety
  const day = new Date().toISOString().slice(0, 10);
  const does = async (verb: unknown, input: unknown, id?: string) => {
    const done = await run(db, o, verb as never, input as never, { id });
    if (!done.ok) throw new Error(done.detail);
    return done.value;
  };
  const meal = (status: string, ...lines: ReturnType<typeof line>[]) => ({
    ...{ kind: "meal", day, status, startAt: null, endAt: null, note: "", values: [] },
    lines,
  });
  const kept = async (entry: string) => {
    const on = await db
      .select({ field: entryLineValues.field, num: entryLineValues.num })
      .from(entryLineValues)
      .innerJoin(entryLines, eq(entryLines.id, entryLineValues.lineId))
      .where(and(eq(entryLines.entryId, entry), eq(entryLineValues.field, "est.vitC")));
    return on.map((x) => Number(x.num));
  };
  await does(createEntryVerb, meal("done", line(lidl), line(coop)));
  const [ticked, sheet] = [strayId(seeded(2)), strayId(seeded(3))];
  // (2 × 10 + 70) / 3: the entry's own marca counts once it is ticked
  await does(createEntryVerb, meal("planned", line(lidl), line(null)), ticked);
  await does(setEntryStatusVerb, { id: ticked, status: "done" });
  expect(await kept(ticked)).toEqual([30]);
  // (3 × 10 + 70) / 4: its foods written again from its sheet
  await does(createEntryVerb, meal("planned", line(null)), sheet);
  const e = meal("done", line(lidl), line(null));
  await does(updateEntryVerb, { id: sheet, e, managed: [] });
  expect(await kept(sheet)).toEqual([25]);
  // back to (2 × 10 + 70) / 3: the marca taken off its line
  const [on] = await db
    .select()
    .from(entryLines)
    .where(and(eq(entryLines.entryId, sheet), eq(entryLines.productId, lidl)));
  const to = { ...line(null), formatId: null };
  await does(setEntryLineBrandVerb, { id: sheet, lineId: on!.id, to });
  expect((await kept(sheet)).sort()).toEqual([25, 30]);
});
