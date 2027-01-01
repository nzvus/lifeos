// A join in one read and one statement of writes leaves what the plain one leaves (W-286 (2)): the same
// rows, the same answer, and the same rows again after «Annulla». Random things, each joined both ways.
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { beforeAll, afterAll, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import { readClock } from "../day/read";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { logicalDay } from "../engines/time";
import { time } from "../entries/inputs";
import { MEAL_ESTIMATE_FIELDS } from "../food/meal-estimate";
import { ESTIMATE_MARK, mealCatalogs } from "../food/recipes";
import { WAY_FIELD } from "../kinds/object-types";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run } from "../verbs/door";
import { ownerTables, seeded } from "../verbs/property";
import { revert, type Writer } from "../verbs/writer";
import { makeBrandOfVerb } from "./brand-of";
import { keepPast } from "./keep-past";
import {
  ALIASES,
  foodsStay,
  MERGED_INTO,
  mergeIn,
  mergeItemsVerb,
  type MergeResult,
} from "./merge";
import { past } from "./test-past";
import { pairKey } from "./twins";

const {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  entries,
  entryLines,
  entryValues,
  moneyLines,
  priceObservations,
  receiptAliases,
  settings,
} = s;
/**
 * «Unisci» and «È una marca di» written plainly, a read or a write a statement, as they were before
 * they went in one (W-286 (2)).
 */
const plainJoinVerb = defineVerb({
  name: "plainJoin",
  input: z.object({
    keepId: z.string(),
    goneId: z.string(),
    at: time,
    how: z.enum(["join", "ways", "brand"]),
  }),
  write: (w, { keepId, goneId, at, how }): Promise<MergeResult> =>
    plainIn(
      w,
      keepId,
      goneId,
      at,
      how === "brand"
        ? { of: "food", first: () => toBrand(w, goneId, "Nuova") }
        : how === "ways"
          ? { ways: true }
          : { held: foodsStay },
    ),
});

const FOOD_ONLY = new Set([ALIASES, MERGED_INTO]);

const NAMED: Partial<
  Record<string, { line: "productId" | "formatId"; part: string; priced?: true }>
> = {
  product: { line: "productId", part: "preferredProduct" },
  format: { line: "formatId", part: "preferredFormat", priced: true },
};
const READ_BY: Partial<
  Record<string, (parent: string | null, ids: string[]) => string[]>
> = {
  food: (_, ids) => ids,
  product: (parent) => (parent ? [parent] : []),
};

async function plainIn(
  w: Writer,
  keepId: string,
  goneId: string,
  at: Date,
  opts: {
    held?: typeof foodsStay;
    of?: string;
    ways?: true;
    first?: () => Promise<void>;
  } = {},
): Promise<MergeResult> {
  const both = await w.db
    .select()
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        sql`${catalogItems.id} in (${keepId}, ${goneId})`,
      ),
    );
  const keep = both.find((i) => i.id === keepId);
  const gone = both.find((i) => i.id === goneId);
  if (!keep || !gone || (opts.of && keep.catalog !== opts.of)) return null;
  const alike = keep.catalog === gone.catalog && keep.parentId === gone.parentId;
  const ways = opts.ways && [keep, gone].every((i) => mealCatalogs().includes(i.catalog));
  if (!alike && !ways) return null;
  const { clock, dock, notTwins } = await readClock(w.db, w.owner);
  const foods = READ_BY[keep.catalog]?.(keep.parentId, [keepId, goneId]) ?? [];
  const done = await keepPast(w, foods, logicalDay(at, clock), async () => {
    await opts.first?.();
    return fold(w, keep, gone, at, opts.held);
  });
  await movePrefs(w, { dock: dock.pins, notTwins: [...notTwins] }, keepId, goneId);
  return done;
}

async function movePrefs(
  w: Writer,
  was: { dock: readonly string[]; notTwins: readonly string[] },
  keepId: string,
  goneId: string,
) {
  const to = (id: string) => (id === goneId ? keepId : id);
  const pairs = was.notTwins.map((k) => k.split("|").map(to) as [string, string]);
  const now = {
    dock: was.dock.map(to),
    notTwins: pairs.flatMap(([a, b]) => (a === b ? [] : [pairKey(a, b)])),
  };
  const moved = ([key]: [string, unknown]) =>
    was[key as keyof typeof was].some((x) => x.split("|").includes(goneId));
  const sets = Object.entries(now).filter(moved);
  if (sets.length === 0) return;
  const prefs = sets.reduce(
    (of, [key, list]) =>
      sql`jsonb_set(${of}, array[${key}], ${JSON.stringify([...new Set(list)])}::jsonb)`,
    sql`${settings.prefs}`,
  );
  await w.change(settings, sql`true`, { prefs } as never);
}

async function moveBought(w: Writer, keepId: string, goneId: string) {
  const to = { productId: keepId };
  await w.changeLater(receiptAliases, eq(receiptAliases.productId, goneId), to);
  await w.changeLater(moneyLines, eq(moneyLines.productId, goneId), to);
}

type Item = { id: string; name: string; catalog: string };
function staying(kept: Child, other: Child): [Child, Child] {
  const rank = (c: Child) => (!c.archived ? 0 : !c.merged ? 1 : 2);
  return rank(other) < rank(kept) ? [other, kept] : [kept, other];
}
type Child = Item & { archived: boolean; merged: boolean };

async function fold(
  w: Writer,
  keep: Item,
  gone: Item,
  at: Date,
  held?: typeof foodsStay,
): Promise<NonNullable<MergeResult>> {
  const db = w.db;
  const owner = w.owner;
  const keepId = keep.id;
  const goneId = gone.id;
  const outer = sql.raw('"catalog_items"."id"');
  const kids = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
      key: sql<string>`lower(${catalogItems.name})`,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
      merged: sql<boolean>`exists (select 1 from ${catalogValues}
        where ${catalogValues.userId} = ${owner.id} and ${catalogValues.itemId} = ${outer}
          and ${catalogValues.field} = ${MERGED_INTO})`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        isNull(catalogItems.deletedAt),
        sql`${catalogItems.parentId} in (${keepId}, ${goneId})`,
      ),
    );
  for (const g of kids.filter((k) => k.parentId === goneId)) {
    const twin = kids.find(
      (k) => k.parentId === keepId && k.catalog === g.catalog && k.key === g.key,
    );
    if (!twin) continue;
    const [stays, goes] = staying(twin, g);
    await fold(w, stays, goes, at, held);
    await w.change(catalogItems, eq(catalogItems.id, goes.id), { deletedAt: at });
  }
  const named = NAMED[gone.catalog];
  if (named) {
    const { line, part } = named;
    await w.change(entryLines, eq(entryLines[line], goneId), { [line]: keepId });
    if (named.priced)
      await w.change(priceObservations, eq(priceObservations.formatId, goneId), {
        formatId: keepId,
      });
    await w.change(catalogParts, sql`${catalogParts.defaults}->>${part} = ${goneId}`, {
      defaults: sql`jsonb_set(${catalogParts.defaults}, array[${part}], ${JSON.stringify(keepId)}::jsonb)`,
    } as never);
  }

  const moved = await w.change(entries, eq(entries.itemId, goneId), { itemId: keepId });
  const lines = await w.change(entryLines, eq(entryLines.itemId, goneId), {
    itemId: keepId,
  });
  await w.changeLater(entryValues, eq(entryValues.refItemId, goneId), {
    refItemId: keepId,
  });
  if (READ_BY[gone.catalog]) await moveBought(w, keepId, goneId);
  const steps = await w.change(cycleStepItems, eq(cycleStepItems.itemId, goneId), {
    itemId: keepId,
  });
  await held?.(w, keepId, goneId);
  await w.change(catalogParts, eq(catalogParts.partItemId, goneId), {
    partItemId: keepId,
  });
  await w.change(catalogValues, eq(catalogValues.refItemId, goneId), {
    refItemId: keepId,
  });
  const moves = (col: typeof catalogItems.parentId | typeof catalogItems.basedOnId) =>
    sql`case when ${col} = ${goneId} then ${keepId}::uuid else ${col} end`;
  await w.change(
    catalogItems,
    or(eq(catalogItems.parentId, goneId), eq(catalogItems.basedOnId, goneId))!,
    {
      parentId: moves(catalogItems.parentId),
      basedOnId: moves(catalogItems.basedOnId),
    } as never,
  );
  const values = await db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        sql`${catalogValues.itemId} in (${keepId}, ${goneId})`,
      ),
    );
  const has = new Set(values.filter((v) => v.itemId === keepId).map((v) => v.field));
  const [composed] = values.some((v) => v.itemId === goneId && v.field === ESTIMATE_MARK)
    ? await db
        .select({ id: catalogParts.itemId })
        .from(catalogParts)
        .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, keepId)))
        .limit(1)
    : [];
  const estimated = new Set<string>([ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS]);
  const take = values.filter(
    (v) =>
      v.itemId === goneId &&
      !has.has(v.field) &&
      !(composed && estimated.has(v.field)) &&
      ![ALIASES, MERGED_INTO, WAY_FIELD].includes(v.field),
  );
  await w.add(
    catalogValues,
    take.map(({ userId: _u, ...v }) => ({ ...v, itemId: keepId })),
  );
  const aliasesOf = (id: string) =>
    (values.find((v) => v.itemId === id && v.field === ALIASES)?.text ?? "")
      .split("\n")
      .filter(Boolean);
  const aliases = [
    ...new Set([...aliasesOf(keepId), gone.name, ...aliasesOf(goneId)]),
  ].filter((a) => a !== keep.name);
  const text = aliases.join("\n");
  await w.put(catalogValues, { itemId: keepId, field: ALIASES, text }, { text });
  await w.put(
    catalogValues,
    { itemId: goneId, field: MERGED_INTO, refItemId: keepId },
    { refItemId: keepId, text: null, num: null, bool: null },
  );
  await w.change(catalogItems, eq(catalogItems.id, goneId), { archivedAt: at });
  return {
    moved: { entries: moved.length, lines: lines.length, plans: steps.length },
  };
}

async function toBrand(w: Writer, goneId: string, name: string): Promise<void> {
  const owner = w.owner;
  const products: { id: string; archivedAt: Date | null }[] = await w.db
    .select({ id: catalogItems.id, archivedAt: catalogItems.archivedAt })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "product"),
        eq(catalogItems.parentId, goneId),
        isNull(catalogItems.deletedAt),
      ),
    )
    // no order was said there, so the database chose between two marche: the one made first, here
    .orderBy(catalogItems.createdAt, catalogItems.id);
  if (products.length === 0) {
    const [row] = await w.add(catalogItems, [
      { catalog: "product", name, parentId: goneId },
    ]);
    products.push({ id: row!.id, archivedAt: null });
  }
  const main = (products.find((p) => !p.archivedAt) ?? products[0]!).id;
  const values = await w.db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        inArray(catalogValues.itemId, [goneId, ...products.map((p) => p.id)]),
      ),
    );
  const own = values.filter((v) => v.itemId === goneId && !FOOD_ONLY.has(v.field));
  const has = new Set(values.map((v) => v.itemId + v.field));
  await w.add(
    catalogValues,
    products.flatMap((p) =>
      own.flatMap(({ userId: _u, ...v }) =>
        has.has(p.id + v.field) ? [] : [{ ...v, itemId: p.id }],
      ),
    ),
  );
  await moveBought(w, main, goneId);
  await w.change(
    entryLines,
    and(eq(entryLines.itemId, goneId), isNull(entryLines.productId))!,
    { productId: main },
  );
  const offered = products.filter((p) => !p.archivedAt);
  await w.change(
    catalogParts,
    and(
      eq(catalogParts.partItemId, goneId),
      sql`coalesce(${catalogParts.defaults}->>'preferredProduct', '') not in (${sql.join(
        (offered.length > 0 ? offered : products).map((p) => sql`${p.id}`),
        sql`, `,
      )})`,
    )!,
    {
      defaults: sql`(${catalogParts.defaults} - 'preferredFormat') || ${JSON.stringify({ preferredProduct: main })}::jsonb`,
    } as never,
  );
}

const AT = "2026-12-20T12:00:00.000Z";
let db: Db;
let close: () => Promise<void>;
let o: Owner;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());

const joinWith = z.object({ keepId: z.string(), goneId: z.string(), at: time });
const waysVerb = defineVerb({
  name: "waysAtOnce",
  input: joinWith,
  write: (w, { keepId, goneId, at }) => mergeIn(w, keepId, goneId, at, { ways: true }),
});
const readAgainVerb = defineVerb({
  name: "joinReadAgain",
  input: joinWith,
  write: (w, { keepId, goneId, at }) =>
    mergeIn(w, keepId, goneId, at, { held: foodsStay, way: "read again" }),
});

/** Every row, a thing made by the join called so, its writing's hour left out. */
async function rows(known: ReadonlySet<string>) {
  const tables = await ownerTables(db, o);
  const made = new Map(
    (tables["catalog_items"] ?? []).flatMap((x) => {
      const { id } = JSON.parse(x) as { id: string };
      return known.has(id) ? [] : [[id, "made"] as const];
    }),
  );
  const plain = (x: string) => {
    let text = x.replace(/"(updatedAt|createdAt)":"[^"]*",?/g, "");
    for (const [id, name] of made) text = text.replaceAll(id, name);
    return text;
  };
  return Object.fromEntries(
    Object.entries(tables).map(([k, x]) => [k, x.map(plain).sort()]),
  );
}

const FIELDS = ["kcal", "vitC", "ca", "carbs_free", "edible", "water", "cents", "fibre"];
const DAY = [
  "2026-12-20",
  "2026-12-01",
  "2026-09-22",
  "2026-09-21",
  "2026-09-20",
  "2026-09-19",
  "2026-06-01",
];

/** One person with foods, marche, packs, pasti and days, every table that names a thing filled. */
async function world(seed: number) {
  const r = seeded(seed);
  const u = `${crypto.randomUUID()}@example.test`;
  o = ownerFromVerifiedSession(await createTestUser(db as never, u));
  const own = { userId: o.id };
  const all: string[] = [];
  const old = new Date("2026-10-01T08:00:00Z");
  const taken = new Set<string>();
  const item = async (
    catalog: string,
    name: string,
    parentId: string | null,
    life = 0,
  ) => {
    const key = [catalog, parentId, name.toLowerCase(), life === 2].join();
    if (life !== 2 && taken.has(key)) return null;
    taken.add(key);
    const [x] = await db
      .insert(s.catalogItems)
      .values({
        ...{ ...own, catalog, name, parentId },
        ...{ archivedAt: life === 1 ? old : null, deletedAt: life === 2 ? old : null },
        basedOnId: all.length > 0 && r.next() < 0.2 ? r.pick(all) : null,
      })
      .returning({ id: s.catalogItems.id });
    all.push(x!.id);
    const says = FIELDS.filter(() => r.next() < 0.6).map((field) => ({
      ...{ ...own, itemId: x!.id, field, source: r.pick(["label", "off"]) },
      num: String(r.int(1, 90)),
    }));
    const more = [
      ...(r.next() < 0.3
        ? [
            {
              ...own,
              itemId: x!.id,
              field: "aliases",
              text: r.pick(["Uno\nDue", "Due", "Cibo 0"]),
            },
          ]
        : []),
      ...(r.next() < 0.3
        ? [{ ...own, itemId: x!.id, field: "near", refItemId: r.pick(all) }]
        : []),
      ...(r.next() < 0.5
        ? [{ ...own, itemId: x!.id, field: "group", text: r.pick(["fruit", "grains"]) }]
        : []),
      ...(life === 1 && r.next() < 0.5
        ? [{ ...own, itemId: x!.id, field: "mergedInto", refItemId: r.pick(all) }]
        : []),
    ];
    if (says.length) await db.insert(s.catalogValues).values(says);
    for (const v of more) await db.insert(s.catalogValues).values(v);
    return x!.id;
  };
  const life = () => r.pick([0, 0, 0, 0, 0, 1, 2]);
  const foods: string[] = [];
  const [brands, packs] = [new Map<string, string[]>(), new Map<string, string[]>()];
  for (let i = 0; i < 4; i++) {
    const f = (await item("food", `Cibo ${i}`, null))!;
    foods.push(f);
    const mine: string[] = [];
    // names that meet, more on some seeds than on others
    for (const name of [
      ["Lidl", "Nuova", "Mia"],
      ["lidl", "Coop", "Sua"],
      ["Mutti", "Una", "Due"],
      [],
    ][(i + seed) % 4]!) {
      const b = await item("product", seed % 3 ? name : name + i, f, life());
      if (!b) continue;
      mine.push(b);
      const p = await item("format", r.pick(["500 g", "500 G", "1 kg"]), b, life());
      packs.set(b, p ? [p] : []);
    }
    brands.set(f, mine);
  }
  const ex = [
    (await item("exercise", "Corsa", null))!,
    (await item("exercise", "Run", null))!,
  ];
  const meals: string[] = [];
  for (let i = 0; i < 4; i++) {
    const m = (await item("recipe", `Pasto ${i}`, null))!;
    meals.push(m);
    if (r.next() < 0.25)
      await db
        .insert(s.catalogValues)
        .values({ ...own, itemId: m, field: "estimate", bool: true });
    else
      for (let position = 0; position < 3; position++) {
        const f = r.pick(position === 2 && i > 0 ? meals.slice(0, i) : foods);
        const b = r.pick([...(brands.get(f) ?? []), null]);
        const pack = b && packs.get(b)?.[0];
        await db.insert(s.catalogParts).values({
          ...{ ...own, itemId: m, position, partItemId: f, quantity: "2" },
          defaults: {
            ...(b ? { preferredProduct: b } : {}),
            ...(pack ? { preferredFormat: pack } : {}),
            note: "x",
          },
        });
      }
  }
  const cycle = (await item("cycle", "Ciclo", null))!;
  const [step] = await db
    .insert(s.cycleSteps)
    .values({ ...own, cycleId: cycle, position: 0 })
    .returning({ id: s.cycleSteps.id });
  for (const [position, itemId] of [...ex, ...meals].entries())
    await db
      .insert(s.cycleStepItems)
      .values({ ...own, stepId: step!.id, position, itemId });
  for (let n = 0; n < 20; n++) {
    const [e] = await db
      .insert(s.entries)
      .values({
        ...{
          ...own,
          kind: r.pick(["meal", "intake", "meal", "drink"]),
          day: r.pick(DAY),
        },
        status: r.pick(["done", "done", "planned"] as const),
        itemId: r.pick([...meals, ...ex, ...foods, null]),
        deletedAt: r.next() < 0.1 ? old : null,
      })
      .returning({ id: s.entries.id });
    const entryId = e!.id;
    await db
      .insert(s.entryValues)
      .values({ ...own, entryId, field: "of", refItemId: r.pick(all) });
    for (let position = 0; position < 2; position++) {
      const food = r.pick([...foods, null]);
      // on some seeds a line names a marca of another food
      const at = seed % 5 === 0 ? r.pick(foods) : food;
      const b = r.pick([...((at && brands.get(at)) || []), null]);
      const [l] = await db
        .insert(s.entryLines)
        .values({
          ...{ ...own, entryId, position, itemId: food, productId: b, name: "Riga" },
          ...{ formatId: (b && packs.get(b)?.[0]) ?? null, quantity: "50", unit: "g" },
        })
        .returning({ id: s.entryLines.id });
      const of = { ...own, lineId: l!.id };
      await db
        .insert(s.entryLineValues)
        .values([
          { ...of, field: "kcal", num: "90" },
          ...(r.next() < 0.2 ? [{ ...of, field: "said.vitC", num: "7" }] : []),
          ...(r.next() < 0.2 ? [{ ...of, field: "stato.lessato", num: "1" }] : []),
        ]);
    }
  }
  const [paid] = await db
    .insert(s.entries)
    .values({ ...own, kind: "money", day: DAY[0]!, status: "done" })
    .returning({ id: s.entries.id });
  await db
    .insert(s.moneyMovements)
    .values({ ...own, entryId: paid!.id, amountCents: 900 });
  for (const [position, productId] of [
    ...foods,
    ...[...brands.values()].flat(),
  ].entries()) {
    const bought = { ...own, productId };
    await db.insert(s.receiptAliases).values({ ...bought, key: `k${position}` });
    await db.insert(s.moneyLines).values({
      ...{ ...bought, movementId: paid!.id, position, description: "x", amountCents: 9 },
    });
  }
  for (const formatId of [...packs.values()].flat())
    await db.insert(s.priceObservations).values({
      ...{ ...own, formatId, day: DAY[1]!, cents: 9, packageQty: "500", unit: "g" },
      source: "manual",
    });
  const pair = (a: string, b: string) => [a, b].sort().join("|");
  const prefs = {
    dock: [foods[0], "water", foods[1], meals[0]],
    notTwins: [
      pair(foods[0]!, foods[1]!),
      pair(foods[1]!, foods[2]!),
      pair(ex[0]!, meals[1]!),
    ],
    rack: [5],
  };
  const clock = { timezone: r.pick(["Europe/Rome", "Pacific/Kiritimati", "Etc/GMT+12"]) };
  const set = { prefs, ...clock, dayBoundaryMin: r.pick([0, 240, 1439]) };
  await db
    .insert(s.settings)
    .values({ ...own, ...set })
    .onConflictDoUpdate({ target: s.settings.userId, set });
  return { r, foods, brands, packs, meals, ex, all };
}

type Rows = Awaited<ReturnType<typeof rows>>;
/**
 * What the verb answers and the rows it leaves; undone, they are as at the start, but for a mean a line
 * may write then: the undo counts the ninety days of uses from today, these days are fixed.
 */
async function leaves(verb: unknown, input: object, known: Set<string>, start: Rows) {
  const did = await run<unknown, unknown>(db, o, verb as never, input);
  if (!did.ok) throw new Error(did.detail);
  const left = await rows(known);
  const { name } = verb as { name: string };
  expect(await revert(db, o, did.changes), `${name} undone`).toEqual({ ok: true });
  const undone = await rows(known);
  const table = "entry_line_values";
  const mean = (x: string) => x.includes('"field":"est') && !start[table]!.includes(x);
  const back = { ...undone, [table]: undone[table]!.filter((x) => !mean(x)) };
  expect(back, `${name} undone`).toEqual(start);
  // what is left of an undo goes, so that the other join starts from the same rows
  for (const x of undone[table]!.filter(mean)) {
    const { lineId, field } = JSON.parse(x) as { lineId: string; field: string };
    const { entryLineValues: v } = s;
    await db.delete(v).where(and(eq(v.lineId, lineId), eq(v.field, field)));
  }
  return { value: did.value, left, undone };
}

const SEEDS = Number(process.env.JOIN_SEEDS ?? 12);
const met = new Map<string, number>();
it.each(Array.from({ length: SEEDS }, (_, i) => i + 1))(
  "each join at once is the plain one, and is undone (seed %i)",
  async (seed) => {
    const { r, foods, brands, packs, meals, ex, all } = await world(seed);
    const known = new Set(all);
    const two = (of: string[]) => {
      const a = r.pick(of);
      const b = r.pick(of.filter((x) => x !== a));
      return b ? ([a, b] as const) : null;
    };
    const siblings = [...brands.values(), ...packs.values()].filter((x) => x.length > 1);
    const jobs = [
      ["join", two(foods), mergeItemsVerb],
      ["join", two(foods), readAgainVerb],
      ["brand", two(foods), makeBrandOfVerb],
      ["brand", two(foods), makeBrandOfVerb],
      ["join", siblings.length ? two(r.pick(siblings)) : null, mergeItemsVerb],
      ["join", two(meals), mergeItemsVerb],
      ["join", two(meals), mergeItemsVerb],
      ["ways", two(meals), waysVerb],
      ["join", two(ex), mergeItemsVerb],
    ] as const;
    const start = await rows(known);
    for (const [how, pair, verb] of jobs) {
      if (!pair) continue;
      const input = { keepId: pair[0], goneId: pair[1], at: AT };
      const more = how === "brand" ? { brand: "Nuova" } : {};
      const plain = await leaves(plainJoinVerb, { ...input, how }, known, start);
      const fast = await leaves(verb, { ...input, ...more }, known, start);
      // `makeBrandOf` says only whether it did
      const value = how === "brand" ? !!plain.value : plain.value;
      expect(fast, `${how} ${verb.name}`).toEqual({ ...plain, value });
      const key = `${how} ${value ? "done" : "refused"}`;
      met.set(key, (met.get(key) ?? 0) + 1);
    }
  },
);
/** At noon in London: the day of his clock is the twentieth, the one before, the one after. */
it.each([
  ["Europe/Rome", 240, "2026-09-21"],
  ["Etc/GMT+12", 1439, "2026-09-20"],
  ["Pacific/Kiritimati", 0, "2026-09-22"],
] as const)(
  "the first of the ninety days of uses, in %s from minute %i",
  async (timezone, from, edge) => {
    const u = `${crypto.randomUUID()}@example.test`;
    o = ownerFromVerifiedSession(await createTestUser(db as never, u));
    const set = { timezone, dayBoundaryMin: from };
    await db
      .insert(s.settings)
      .values({ userId: o.id, ...set })
      .onConflictDoUpdate({ target: s.settings.userId, set });
    const { item, eaten } = past(db, o);
    const [keep, gone] = [await item("food", "Latte"), await item("food", "Latte 2")];
    const a = await item("product", "Lidl", { vitC: 10 }, gone);
    const b = await item("product", "Coop", { vitC: 30 }, gone);
    const before = new Date(Date.parse(edge) - 86_400_000).toISOString().slice(0, 10);
    // the mean of the line of no marca: two of Lidl and one of Coop, the one too old left out
    await eaten(before, [{ food: gone, brand: b }]);
    await eaten(edge, [{ food: gone, brand: a }]);
    await eaten("2026-12-01", [
      { food: gone, brand: a },
      { food: gone, brand: b },
      { food: gone },
    ]);
    const known = new Set([keep, gone, a, b]);
    const start = await rows(known);
    const input = { keepId: keep, goneId: gone, at: AT };
    const plain = await leaves(plainJoinVerb, { ...input, how: "join" }, known, start);
    expect(await leaves(mergeItemsVerb, input, known, start)).toEqual(plain);
    expect(plain.left["entry_line_values"]!.join()).toContain('"num":"16.66');
  },
);

it("the joins above were joined, not refused", () => {
  if (process.env.JOIN_SEEDS) console.log([...met]);
  for (const how of ["join done", "brand done", "ways done"])
    expect(met.get(how) ?? 0, how).toBeGreaterThan(SEEDS / 2);
});
