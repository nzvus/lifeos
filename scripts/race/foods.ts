/**
 * scripts/race/foods.ts — what two commands on a food left (`pairs.ts`), to hold against the two
 * orders; and the bed of «Nell'Elenco»: the voci it keeps, what moves beside it, what is left.
 */
import { eq } from "drizzle-orm";
import type { Db } from "../../packages/core/src/db/db";
import type { Owner } from "../../packages/core/src/identity/owner";

/** The foods with what they say, and what each line of them says itself; by name: an id is new. */
export async function standsFood(
  db: Db,
  c: typeof import("../../packages/core/src/db/schema"),
  b: { userId: string; thing: string; other: string },
) {
  const items = await db
    .select()
    .from(c.catalogItems)
    .where(eq(c.catalogItems.userId, b.userId));
  const nameOf = (id: string | null) => items.find((i) => i.id === id)?.name ?? null;
  const values = await db
    .select()
    .from(c.catalogValues)
    .where(eq(c.catalogValues.userId, b.userId));
  const lines = await db
    .select({ l: c.entryLines, e: c.entries })
    .from(c.entryLines)
    .innerJoin(c.entries, eq(c.entries.id, c.entryLines.entryId))
    .where(eq(c.entryLines.userId, b.userId));
  const kept = await db
    .select()
    .from(c.entryLineValues)
    .where(eq(c.entryLineValues.userId, b.userId));
  return JSON.stringify([
    items
      .filter((i) => i.catalog !== "block")
      .map((i) => [i.name, nameOf(i.parentId), !!i.archivedAt, !!i.deletedAt].join())
      .sort(),
    values
      .filter((v) => [b.thing, b.other].includes(v.itemId) || nameOf(v.itemId) === "Coop")
      .map((v) => [nameOf(v.itemId), v.field, v.num, v.text, nameOf(v.refItemId)].join())
      .sort(),
    lines
      .map(({ l, e }) =>
        [
          ...[e.day, e.status, nameOf(l.itemId)],
          ...kept
            .filter((v) => v.lineId === l.id)
            .map((v) => `${v.field}=${v.num}`)
            .sort(),
        ].join(),
      )
      .sort(),
  ]);
}

/**
 * What repeats the food: a repeat of three foods with no row yet (`block8`), a voce of two foods that
 * may repeat (`e8`), and the marca as made just now, for its «Annulla» (`brandMade`).
 */
export async function repeatsFood(
  db: Db,
  c: Core & typeof import("../../packages/core/src/plans/repeat"),
  b: { a: Owner; thing: string; other: string; brand: string },
  meal: { lines: object[] },
  at: Omit<Parameters<typeof c.repeatEntry>[2], "id" | "amounts">,
) {
  const made = { userId: b.a.id, catalog: "food", name: "Rice" };
  const [rice] = await db.insert(c.catalogItems).values(made).returning();
  const entry = (foods: string[]) =>
    c.call(db, b.a, c.createEntryVerb, {
      ...{ ...meal, startAt: null },
      lines: foods.map((itemId) => ({ ...meal.lines[0], itemId })),
    });
  const e8 = await entry([b.other, b.thing]);
  const id = await entry([b.thing, b.other, rice!.id]);
  const r = await c.repeatEntry(db, b.a, { ...at, id, amounts: false });
  if (!r.ok) throw new Error(r.refused);
  const { catalogItems: items, catalogValues: values } = c;
  const [row] = await db.select().from(items).where(eq(items.id, b.brand));
  const says = await db.select().from(values).where(eq(values.itemId, b.brand));
  const brandMade = [
    { table: "catalog_items", before: [], after: [row!] },
    { table: "catalog_values", before: [], after: says },
  ];
  return { e8, block8: r.blockId, brandMade };
}

export type Core = typeof import("../../packages/core/src/db/schema") &
  typeof import("../../packages/core/src/verbs/door") &
  typeof import("../../packages/core/src/verbs/writer") &
  typeof import("../../packages/core/src/verbs/index") &
  typeof import("../../packages/core/src/catalog/merge") &
  typeof import("../../packages/core/src/entries/write") &
  typeof import("../../packages/core/src/entries/lines") &
  typeof import("../../packages/core/src/food/recipes") &
  typeof import("../../packages/core/src/food/to-library");
export type Foods = { a: Owner; thing: string; other: string };
/** A bed with things of its own (`made`), on the two foods of every one: what meets what, and how it is judged. */
export type Race = {
  make: (db: Db, foods: Foods, at: Date) => Promise<unknown>;
  commands: Record<string, (db: Db, b: Foods & { made: unknown }) => Promise<unknown>>;
  meets: (x: string, y: string) => boolean;
  /** What is left, held against the two orders. */
  stands: (db: Db, userId: string) => Promise<string>;
  /** What no order leaves. */
  wrong: (db: Db, b: { userId: string; made: unknown }) => Promise<string[]>;
};

/**
 * The voci «Nell'Elenco» is asked on: two named «Porridge» of other foods, kept by none; one of the
 * saved «Soup» with a food more; numbers typed by hand; and «Cream», kept already (`kept`: what that
 * wrote). «Other» is a saved meal that may take a name.
 */
async function shelfBed(db: Db, c: Core, { a, thing, other }: Foods, at: Date) {
  const line = (itemId: string | null, quantity: string) => ({
    ...{ itemId, productId: null, quantity, unit: "g" },
    ...{ name: itemId === thing ? "Oats" : itemId ? "Rye" : "Toast" },
    per100: { kcal: "300" },
  });
  const entry = (label: string, lines: object[], itemId?: string) =>
    c.call(db, a, c.createEntryVerb, {
      ...{ kind: "meal", day: "2026-11-11", status: "done", startAt: at, endAt: null },
      ...{ note: "", values: label ? [{ field: "label", text: label }] : [], lines },
      ...(itemId ? { itemId } : {}),
    });
  const soup = await c.createRecipe(db, a, "Soup", [line(thing, "60")]);
  const meal = await c.createRecipe(db, a, "Other", [line(other, "20")]);
  const cream = await entry("Cream", [line(thing, "40"), line(other, "10")]);
  const made = await c.run(db, a, c.toLibraryVerb, { id: cream, as: "auto" });
  if (!made.ok || !made.value.ok) throw new Error("the bed's «Cream» is not kept");
  const one = await entry("Porridge", [line(thing, "60"), line(other, "30")]);
  const lines = await db.select().from(c.entryLines).where(eq(c.entryLines.entryId, one));
  return {
    ...{ one, soup, meal, cream, more: line(other, "15") },
    lineId: lines.find((l) => l.itemId === other)!.id,
    two: await entry("porridge", [line(other, "50")]),
    saved: await entry("", [line(thing, "60"), line(other, "30")], soup),
    rough: await entry("", [line(null, "100")]),
    creamAgain: await entry("Cream", [line(other, "70")]),
    creamMeal: made.value.itemId,
    kept: made.changes,
  };
}
type Shelf = Awaited<ReturnType<typeof shelfBed>>;

type Command = Race["commands"][string];
/** «Nell'Elenco» and its «Annulla» (`keeps`), each met by itself, by another, and by what moves beside. */
export function shelfRace(c: Core): Race {
  const its = (b: { made: unknown }) => b.made as Shelf;
  type Act = "edit" | "archive" | "delete";
  type Kind = "one" | "two" | "saved" | "rough" | "cream" | "creamAgain";
  const keep =
    (of: Kind, as?: "auto" | "way"): Command =>
    (db, b) =>
      c.toLibrary(db, b.a, its(b)[of], undefined, as);
  const meal =
    (verb: Act, of: "soup" | "meal" | "creamMeal", payload: object = {}): Command =>
    (db, b) =>
      c.act(db, b.a, verb, "recipe", its(b)[of], payload);
  const food =
    (verb: Act): Command =>
    (db, b) =>
      c.act(db, b.a, verb, "food", b.other, {});
  const more =
    (of: Kind): Command =>
    (db, b) =>
      c.call(db, b.a, c.addEntryLineVerb, { id: its(b)[of], line: its(b).more });
  const keeps: Record<string, Command> = {
    keep: keep("one", "auto"),
    keepTwo: keep("two", "auto"),
    keepTwoWay: keep("two", "way"),
    keepWay: keep("saved", "auto"),
    keepOver: keep("saved"),
    keepRough: keep("rough", "auto"),
    keepCream: keep("cream", "auto"),
    keepCreamAgain: keep("creamAgain", "way"),
    undoKeep: (db, b) => c.revert(db, b.a, its(b).kept),
  };
  const beside: Record<string, Command> = {
    line: more("one"),
    lineOff: (db, b) =>
      c.call(db, b.a, c.removeEntryLineVerb, {
        id: its(b).one,
        lineId: its(b).lineId,
      }),
    lineSaved: more("saved"),
    lineCream: more("cream"),
    /** A name taken is the database's to refuse here, one after the other too. */
    made: (db, b) =>
      c.createRecipe(db, b.a, "Porridge", []).catch((e: unknown) => {
        if ((e as { cause?: { code?: string } }).cause?.code !== "23505") throw e;
      }),
    named: meal("edit", "meal", { name: "Porridge" }),
    namedToast: meal("edit", "meal", { name: "Toast" }),
    soupNamed: meal("edit", "soup", { name: "Broth" }),
    soupArchived: meal("archive", "soup"),
    soupGone: meal("delete", "soup"),
    soupLines: (db, b) => c.setRecipeFood(db, b.a, its(b).soup, b.thing, 90),
    creamNamed: meal("edit", "creamMeal", { name: "Custard" }),
    creamArchived: meal("archive", "creamMeal"),
    creamLines: (db, b) => c.setRecipeFood(db, b.a, its(b).creamMeal, b.thing, 90),
    joined: (db, b) => c.mergeItems(db, b.a, b.thing, b.other),
    foodArchived: food("archive"),
    foodGone: food("delete"),
  };
  return {
    commands: { ...keeps, ...beside },
    meets: (x, y) => x in keeps || y in keeps,
    make: (db, foods, at) => shelfBed(db, c, foods, at),
    stands: (db, userId) => standsShelf(db, c, userId),
    wrong: (db, { userId }) => mealsTwice(db, c, userId),
  };
}

/** The live meals of one name under one parent: never two. */
async function mealsTwice(db: Db, c: Core, userId: string) {
  const items = await db
    .select()
    .from(c.catalogItems)
    .where(eq(c.catalogItems.userId, userId));
  const live = items
    .filter((i) => i.catalog.startsWith("recipe") && !i.deletedAt)
    .map((i) => `${i.parentId} ${i.name.toLowerCase()}`);
  return new Set(live).size < live.length ? ["two live meals of one name"] : [];
}

/** The saved meals with their lines and numbers, and each voce with its meal and lines; by name: an id is new. */
export async function standsShelf(db: Db, c: Core, userId: string) {
  const items = await db
    .select()
    .from(c.catalogItems)
    .where(eq(c.catalogItems.userId, userId));
  const nameOf = (id: string | null) => items.find((i) => i.id === id)?.name ?? null;
  const parts = await db
    .select()
    .from(c.catalogParts)
    .where(eq(c.catalogParts.userId, userId))
    .orderBy(c.catalogParts.position);
  const values = await db
    .select()
    .from(c.catalogValues)
    .where(eq(c.catalogValues.userId, userId));
  const rows = await db.select().from(c.entries).where(eq(c.entries.userId, userId));
  const lines = await db
    .select()
    .from(c.entryLines)
    .where(eq(c.entryLines.userId, userId))
    .orderBy(c.entryLines.position);
  return JSON.stringify([
    items
      .filter((i) => i.catalog !== "block")
      .map((i) =>
        JSON.stringify([
          ...[i.catalog, i.name, nameOf(i.parentId), nameOf(i.basedOnId)],
          ...[!!i.archivedAt, !!i.deletedAt],
          parts
            .filter((p) => p.itemId === i.id)
            .map((p) => [nameOf(p.partItemId), p.quantity, p.unit, p.defaults]),
          values
            .filter((v) => v.itemId === i.id && i.catalog.startsWith("recipe"))
            .map((v) => [v.field, v.num, v.text].join())
            .sort(),
        ]),
      )
      .sort(),
    rows
      .filter((e) => !e.blockId)
      .map((e) =>
        JSON.stringify([
          ...[nameOf(e.itemId), !!e.deletedAt],
          lines
            .filter((l) => l.entryId === e.id)
            .map((l) => [l.name, nameOf(l.itemId), l.quantity]),
        ]),
      )
      .sort(),
  ]);
}
