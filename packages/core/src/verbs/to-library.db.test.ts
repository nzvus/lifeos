import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser, type TestDb } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createEntry, trashEntry } from "../entries/write";
import { createFood, createProduct } from "../food/edit";
import {
  createEstimateRecipe,
  createRecipe,
  readRecipe,
  setRecipeParts,
} from "../food/recipes";
import { toLibrary, toLibraryVerb } from "../food/to-library";
import { LIBRARY_VERBS } from "./all";
import { run, type Verb } from "./door";
import { ownerTables, seeded, strayId } from "./property";
import { expectTaken, takenIn } from "./test-deletes";
import { revert } from "./writer";

// «Nell'Elenco» (W-56, Q-263 (a); PAT-24, PAT-21; task 7b of change 2026-12-15-write-door):
// the verb on 60 seeded inputs per case over a person's day — a meal from the Elenco changed,
// the same, lines by hand, a stima, a stima of a saved one, an intake, a meal holding another
// meal (its foods kept, or one lowered and it is let go), a name already taken, a voce with no line, one in the trash, the other person's and
// stray ids: do then `revert` = every `V2_TABLES` table as before; refused = nothing written;
// the command parsed again from its JSON = the same input; the other person untouched. Then
// one test per kind: the Elenco really holds the result.

const DAY = "2026-12-15";
const T = new Date("2026-12-15T11:00:00Z");
const NOW = new Date("2026-12-15T18:00:00Z");
const asVerb = toLibraryVerb as Verb<unknown, unknown>;

type Case =
  | "changed"
  | "same"
  | "byHand"
  | "estimate"
  | "savedEstimate"
  | "intake"
  | "kin"
  | "kinMore"
  | "heldMealEstimate"
  | "taken"
  | "noLines"
  | "trashed";
/** The cases that never write, whatever runs kept before (`same` may, once its meal changed). */
const STILL: readonly Case[] = ["taken", "noLines", "trashed"];
const WRITES: readonly Case[] = [
  "changed",
  "byHand",
  "estimate",
  "intake",
  "kin",
  "kinMore",
  "heldMealEstimate",
];
/** A changed saved meal, asked and answered (Q-568 (a)): its voce's case, and what was tapped. */
const ASKED: readonly (readonly [Case, "ask" | "new"])[] = [
  ["changed", "ask"],
  ["kin", "ask"],
  ["changed", "new"],
  ["kin", "new"],
  ["kinMore", "new"],
];

const line = (
  itemId: string | null,
  name: string,
  quantity: string,
  productId: string | null = null,
  per100: Record<string, string> = { kcal: "100" },
) => ({ itemId, productId, name, quantity, unit: "g", per100 });

/** A person's foods, meals and day, written as rows; the voci by case. */
async function seed(db: Db, o: Owner) {
  const food = async (n: string) =>
    ((await createFood(db, o, n, "g", { kcal: "100" })) as { id: string }).id;
  const rice = await food("Riso");
  const egg = await food("Uova");
  const oil = await food("Olio");
  const brand = (
    (await createProduct(db, o, rice, "Scotti", { kcal: "350" })) as { id: string }
  ).id;
  const meal = await createRecipe(db, o, "Riso e uova", [
    line(rice, "Riso", "80", brand),
    line(egg, "Uova", "120"),
  ]);
  const parent = await createRecipe(db, o, "Riso doppio", []);
  await setRecipeParts(db, o, parent, [
    { partItemId: meal, quantity: "2", unit: null, defaults: {} },
    { partItemId: oil, quantity: "10", unit: "g", defaults: {} },
  ]);
  const est = await createEstimateRecipe(db, o, "Panino fuori", {
    kcal: "650",
    protein: "30",
  });
  // a pasto with a stima × 2 among its lines (W-56)
  const withMealEstimate = await createRecipe(db, o, "Uova e panino", []);
  await setRecipeParts(db, o, withMealEstimate, [
    { partItemId: egg, quantity: "60", unit: "g", defaults: {} },
    { partItemId: est, quantity: "2", unit: null, defaults: {} },
  ]);
  const estimated = [{ field: "estimated", bool: true }];
  const entry = (
    lines: ReturnType<typeof line>[] | undefined,
    more: { kind?: string; itemId?: string; values?: typeof estimated } = {},
  ) =>
    createEntry(
      db,
      o,
      {
        kind: more.kind ?? "meal",
        day: DAY,
        status: "done",
        startAt: T,
        endAt: null,
        note: "",
        values: more.values ?? [],
        ...(lines ? { lines } : {}),
        ...(more.itemId ? { itemId: more.itemId } : {}),
      },
      NOW,
    );
  const ids: Record<Case, string> = {
    changed: await entry(
      [
        line(rice, "Riso", "100", brand),
        line(egg, "Uova", "120"),
        line(oil, "Olio", "5"),
      ],
      { itemId: meal },
    ),
    same: await entry([line(rice, "Riso", "80", brand), line(egg, "Uova", "120")], {
      itemId: meal,
    }),
    byHand: await entry([line(egg, "Uova", "60"), line(oil, "Olio", "5")]),
    estimate: await entry(
      [line(null, "Sweetburger", "150", null, { kcal: "300", protein: "12" })],
      { values: estimated },
    ),
    savedEstimate: await entry(
      [line(null, "Panino fuori", "100", null, { kcal: "650", protein: "30" })],
      { itemId: est, values: estimated },
    ),
    intake: await entry([line(oil, "Olio", "5")], { kind: "intake" }),
    kin: await entry([line(rice, "Riso", "100")], { itemId: parent }),
    kinMore: await entry(
      [
        line(rice, "Riso", "220", brand),
        line(egg, "Uova", "260"),
        line(oil, "Olio", "25"),
      ],
      { itemId: parent },
    ),
    heldMealEstimate: await entry(
      [
        line(egg, "Uova", "90"),
        line(null, "Panino fuori", "300", null, { kcal: "650", protein: "30" }),
      ],
      { itemId: withMealEstimate, values: estimated },
    ),
    taken: await entry([line(egg, "Uova", "60")], {
      values: [{ field: "label", text: "Riso e uova" } as never],
    }),
    noLines: await entry(undefined, {
      kind: "water",
      values: [{ field: "ml", num: "250" } as never],
    }),
    trashed: await entry([line(egg, "Uova", "30")]),
  };
  await trashEntry(db, o, ids.trashed);
  return { ids, meal, parent, est, rice, egg, oil, brand };
}

describe("«Nell'Elenco» through the door (W-56, Q-263 (a), PAT-24)", () => {
  let t: { db: TestDb; close: () => Promise<void> };
  let db: Db;
  let b: Owner;
  let theirs: Record<Case, string>;
  let people = 0;
  /** A new person with the seeded day: each case starts from it. */
  const person = async () => {
    const o = ownerFromVerifiedSession(
      await createTestUser(t.db, `p${++people}@example.test`),
    );
    return { o, ...(await seed(db, o)) };
  };

  beforeAll(async () => {
    t = await createTestDb();
    db = t.db as unknown as Db;
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    theirs = (await seed(db, b)).ids;
  });
  afterAll(() => t.close());

  it("is the one verb of its list, and a bad input is refused with nothing written", async () => {
    expect(LIBRARY_VERBS.map((v) => v.name)).toEqual(["toLibrary"]);
    const { o } = await person();
    const before = await ownerTables(db, o);
    for (const bad of [42, {}, { id: 7 }, null]) {
      const r = await run(db, o, asVerb, bad);
      expect(r.ok).toBe(false);
    }
    expect(await ownerTables(db, o)).toEqual(before);
  });

  /** Runs that wrote, by case: printed once, the floor's «enough runs really wrote». */
  const wrote: Record<string, number> = {};
  afterAll(() => console.log("toLibrary, runs that wrote of 60:", JSON.stringify(wrote)));

  const CASES: readonly Case[] = [...WRITES, "same", "savedEstimate", ...STILL];
  it.each([
    ...CASES.map((c) => [c, "this", c] as const),
    ...ASKED.map(([c, as]) => [c, as, c + " " + as] as const),
  ])("%s, %s: do then undo leaves every table as it was", async (c, as, said) => {
    const { o, ids, est } = await person();
    // the saved stima holds one value more than the voce: saved over, it goes (W-235)
    if (c === "savedEstimate")
      await db
        .insert(s.catalogValues)
        .values({ userId: o.id, itemId: est, field: "fibre", num: "5" });
    const rest = Object.values(ids).filter((x) => x !== ids[c]);
    // each run its own seed: the ids it makes are one table's keys, for every person
    const more = as === "this" ? 0 : as.charCodeAt(0) * 104729;
    const r = seeded(c.length * 7919 + c.charCodeAt(1) + more);
    const others = await ownerTables(db, b);
    let moved = 0;
    const taken = new Set<string>();
    // eslint-disable-next-line lifeos/no-own-undo-loop -- its own: every run is answered, some must change nothing
    for (let i = 0; i < 60; i++) {
      // a state to act on: now and then «Nell'Elenco» on another voce of his, kept
      if (i % 6 === 5) await toLibrary(db, o, r.pick(rest), strayId(r));
      const roll = r.next();
      const id =
        roll < 0.08 ? r.pick(Object.values(theirs)) : roll < 0.12 ? strayId(r) : ids[c];
      const made = strayId(r);
      const before = await ownerTables(db, o);
      const asked = as === "this" ? { id } : { id, as };
      const done = await run(db, o, asVerb, asked, { id: made });
      expect(done.ok, c).toBe(true);
      if (!done.ok) continue;
      // the command, sent as JSON, is the same input once parsed (ADR-0070)
      expect([done.command.verb, done.command.id]).toEqual(["toLibrary", made]);
      expect(asVerb.input.parse(JSON.parse(JSON.stringify(done.command.input)))).toEqual(
        done.command.input,
      );
      const after = await ownerTables(db, o);
      const changed = JSON.stringify(after) !== JSON.stringify(before);
      const value = done.value as { ok: boolean; did?: string };
      // refused, or the same: nothing written
      if (!value.ok || value.did === "same" || value.did === "asks")
        expect(changed, `${c} ${id}`).toBe(false);
      if (id !== ids[c] || STILL.includes(c)) expect(changed, `${c} ${id}`).toBe(false);
      if (changed && id === ids[c]) moved++;
      for (const t of takenIn(done.changes)) taken.add(t);
      expect(await revert(db, o, done.changes)).toEqual({ ok: true });
      expect(await ownerTables(db, o), `${c} ${id}`).toEqual(before);
    }
    wrote[said] = moved;
    expectTaken(`toLibrary ${said}`, taken);
    if (as === "ask") expect(moved, "asked: nothing written").toBe(0);
    else if (WRITES.includes(c)) expect(moved, "runs that wrote").toBeGreaterThan(5);
    expect(await ownerTables(db, b)).toEqual(others);
  });

  const partsOf = async (o: Owner, id: string) =>
    (await readRecipe(db, o, id))!.parts.map((p) => [p.name, Number(p.quantity)]);
  /** The same of a ricetta, whose row is no dish's. */
  const linesOf = async (id: string) =>
    (
      await db
        .select({ name: s.catalogItems.name, quantity: s.catalogParts.quantity })
        .from(s.catalogParts)
        .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogParts.partItemId))
        .where(eq(s.catalogParts.itemId, id))
        .orderBy(s.catalogParts.position)
    ).map((p) => [p.name, Number(p.quantity)]);
  const linkOf = async (id: string) =>
    (
      await db
        .select({ itemId: s.entries.itemId })
        .from(s.entries)
        .where(eq(s.entries.id, id))
    )[0]!.itemId;
  const totalsOf = async (o: Owner, id: string) =>
    Object.fromEntries(
      (
        await db
          .select({ field: s.catalogValues.field, num: s.catalogValues.num })
          .from(s.catalogValues)
          .where(
            and(
              eq(s.catalogValues.userId, o.id),
              eq(s.catalogValues.itemId, id),
              inArray(s.catalogValues.field, ["kcal", "protein"]),
            ),
          )
      ).map((v) => [v.field, Number(v.num)]),
    );

  it("a meal from the Elenco with changed lines: that meal holds the voce's lines, its brand kept", async () => {
    const { o, ids, meal, brand } = await person();
    const r = await toLibrary(db, o, ids.changed);
    expect(r).toEqual({ ok: true, did: "updated", itemId: meal, name: "Riso e uova" });
    expect(await partsOf(o, meal)).toEqual([
      ["Riso", 100],
      ["Uova", 120],
      ["Olio", 5],
    ]);
    const [rice] = await db
      .select({ defaults: s.catalogParts.defaults })
      .from(s.catalogParts)
      .where(and(eq(s.catalogParts.itemId, meal), eq(s.catalogParts.position, 0)));
    expect(rice!.defaults).toEqual({ preferredProduct: brand });
    // its sister voce, now different from the meal, would write; the changed one is the same
    expect(await toLibrary(db, o, ids.changed)).toMatchObject({ did: "same" });
  });

  it("a meal holding a meal, its foods all there and more: the parent kept, the rest its own", async () => {
    const { o, ids, parent } = await person();
    expect(await toLibrary(db, o, ids.kinMore)).toMatchObject({
      did: "updated",
      itemId: parent,
    });
    // Riso 220 − 80 × 2, Uova 260 − 120 × 2 its own; Olio its own line, 10 → 25
    expect(await partsOf(o, parent)).toEqual([
      ["Riso e uova", 2],
      ["Riso", 60],
      ["Uova", 20],
      ["Olio", 25],
    ]);
    expect(await toLibrary(db, o, ids.kinMore)).toMatchObject({ did: "same" });
  });

  it("the same lines as its meal: nothing written", async () => {
    const { o, ids, meal } = await person();
    const before = await ownerTables(db, o);
    expect(await toLibrary(db, o, ids.same)).toEqual({
      ok: true,
      did: "same",
      itemId: meal,
      name: "Riso e uova",
    });
    expect(await ownerTables(db, o)).toEqual(before);
  });

  it("lines by hand: a new meal named by its foods, with its id, the voce linked to it", async () => {
    const { o, ids } = await person();
    const made = "10000000-0000-4000-8000-000000000001";
    const r = await toLibrary(db, o, ids.byHand, made);
    expect(r).toEqual({ ok: true, did: "made", itemId: made, name: "Uova, Olio" });
    expect(await partsOf(o, made)).toEqual([
      ["Uova", 60],
      ["Olio", 5],
    ]);
    expect(await linkOf(ids.byHand)).toBe(made);
    expect(await toLibrary(db, o, ids.byHand)).toMatchObject({ did: "same" });
  });

  it("an intake: a meal of its one food, linked", async () => {
    const { o, ids } = await person();
    const r = await toLibrary(db, o, ids.intake);
    expect(r).toMatchObject({ ok: true, did: "made", name: "Olio" });
    const id = (r as { itemId: string }).itemId;
    expect(await partsOf(o, id)).toEqual([["Olio", 5]]);
    expect(await linkOf(ids.intake)).toBe(id);
  });

  it("a stima: a saved stima of its totals (per 100 × its amount), linked; again, the same", async () => {
    const { o, ids } = await person();
    const r = await toLibrary(db, o, ids.estimate);
    expect(r).toMatchObject({ ok: true, did: "made", name: "Sweetburger" });
    const id = (r as { itemId: string }).itemId;
    expect(await totalsOf(o, id)).toEqual({ kcal: 450, protein: 18 });
    expect((await readRecipe(db, o, id))!.parts).toEqual([]);
    expect(await linkOf(ids.estimate)).toBe(id);
    expect(await toLibrary(db, o, ids.estimate)).toMatchObject({ did: "same" });
  });

  it("a stima of a saved stima, its numbers changed: the saved stima takes them", async () => {
    const { o, ids, est } = await person();
    expect(await toLibrary(db, o, ids.savedEstimate)).toMatchObject({ did: "same" });
    await db
      .update(s.entryLineValues)
      .set({ num: "700" })
      .where(
        and(
          eq(s.entryLineValues.userId, o.id),
          eq(s.entryLineValues.field, "kcal"),
          inArray(
            s.entryLineValues.lineId,
            db
              .select({ id: s.entryLines.id })
              .from(s.entryLines)
              .where(eq(s.entryLines.entryId, ids.savedEstimate)),
          ),
        ),
      );
    expect(await toLibrary(db, o, ids.savedEstimate)).toEqual({
      ok: true,
      did: "updated",
      itemId: est,
      name: "Panino fuori",
    });
    expect(await totalsOf(o, est)).toEqual({ kcal: 700, protein: 30 });
  });

  it("asks once: a saved meal's voce with changed lines, nothing written; every other does its job at once (Q-568 (a))", async () => {
    const { o, ids, meal } = await person();
    const before = await ownerTables(db, o);
    const asks = { ok: true, did: "asks", itemId: meal, name: "Riso e uova" };
    expect(await toLibrary(db, o, ids.changed, undefined, "ask")).toMatchObject(asks);
    for (const c of ["same", "savedEstimate"] as const)
      expect(await toLibrary(db, o, ids[c], undefined, "ask")).toMatchObject({
        did: "same",
      });
    expect(await ownerTables(db, o)).toEqual(before);
    for (const c of ["byHand", "estimate", "intake"] as const)
      expect(await toLibrary(db, o, ids[c], undefined, "ask")).toMatchObject({
        did: "made",
      });
    // its dish in the archive: a new ricetta would never be offered, so it is as before
    await db
      .update(s.catalogItems)
      .set({ archivedAt: NOW })
      .where(eq(s.catalogItems.id, meal));
    expect(await toLibrary(db, o, ids.changed, undefined, "new")).toMatchObject({
      refused: "gone",
    });
    expect(await toLibrary(db, o, ids.changed, undefined, "ask")).toMatchObject({
      did: "updated",
    });
  });

  it("auto (recipe-rough, R1): other foods make a ricetta beside, the dish keeps its own; the same ones change nothing", async () => {
    const { o, ids, meal } = await person();
    const kept = await partsOf(o, meal);
    expect(await toLibrary(db, o, ids.changed, undefined, "auto")).toMatchObject({
      did: "made",
    });
    expect(await partsOf(o, meal)).toEqual(kept);
    expect(await toLibrary(db, o, ids.same, undefined, "auto")).toMatchObject({
      did: "same",
    });
  });

  it("a new ricetta: the dish keeps its lines, the new one has the voce's, the voce names it, the day's lines are the same rows (MOD-21)", async () => {
    const { o, ids, meal, brand } = await person();
    const before = await ownerTables(db, o);
    const made = "10000000-0000-4000-8000-000000000002";
    expect(await toLibrary(db, o, ids.changed, made, "new")).toMatchObject({
      ok: true,
      did: "made",
      itemId: made,
      name: "Riso e uova, Olio",
    });
    const [row] = await db
      .select()
      .from(s.catalogItems)
      .where(eq(s.catalogItems.id, made));
    expect(row).toMatchObject({
      catalog: "recipe_way",
      parentId: meal,
      basedOnId: meal,
      name: "Riso e uova, Olio",
    });
    expect(await linesOf(made)).toEqual([
      ["Riso", 100],
      ["Uova", 120],
      ["Olio", 5],
    ]);
    expect(await partsOf(o, meal)).toEqual([
      ["Riso", 80],
      ["Uova", 120],
    ]);
    const [rice] = await db
      .select({ defaults: s.catalogParts.defaults })
      .from(s.catalogParts)
      .where(and(eq(s.catalogParts.itemId, made), eq(s.catalogParts.position, 0)));
    expect(rice!.defaults).toEqual({ preferredProduct: brand });
    expect(await linkOf(ids.changed)).toBe(made);
    const after = await ownerTables(db, o);
    for (const t of ["entry_lines", "entry_line_values", "entry_values"])
      expect(after[t], t).toEqual(before[t]);
    // again: it is its own ricetta now
    expect(await toLibrary(db, o, ids.changed, undefined, "ask")).toMatchObject({
      did: "same",
      itemId: made,
    });
    // changed once more, a second one is of the same dish, never of the ricetta; its name is free
    await db
      .update(s.entryLines)
      .set({ quantity: "7.5" })
      .where(and(eq(s.entryLines.entryId, ids.changed), eq(s.entryLines.name, "Olio")));
    const next = await toLibrary(db, o, ids.changed, undefined, "new");
    expect(next).toMatchObject({ did: "made", name: "Riso e uova, Olio 7,5 g" });
    const [second] = await db
      .select()
      .from(s.catalogItems)
      .where(eq(s.catalogItems.id, (next as { itemId: string }).itemId));
    expect(second).toMatchObject({ parentId: meal, basedOnId: made });
  });

  it("a food only taken out: the dish's name with a number, each time the next free one", async () => {
    const { o, meal, egg } = await person();
    const day = (quantity: string) =>
      createEntry(
        db,
        o,
        {
          kind: "meal",
          day: DAY,
          status: "done",
          startAt: T,
          endAt: null,
          note: "",
          values: [],
          lines: [line(egg, "Uova", quantity)],
          itemId: meal,
        },
        NOW,
      );
    const named = async (id: string) =>
      (await toLibrary(db, o, id, undefined, "new")) as { name: string };
    expect((await named(await day("120"))).name).toBe("Riso e uova 2");
    expect((await named(await day("120"))).name).toBe("Riso e uova 3");
    expect((await named(await day("90"))).name).toBe("Riso e uova, Uova 90 g");
  });

  it("a meal held inside with a food lowered is let go in the one saved alone (Q-568 (a), MOD-23)", async () => {
    const one = await person();
    expect(await toLibrary(db, one.o, one.ids.kin, undefined, "new")).toMatchObject({
      did: "made",
      name: "Riso doppio, Riso 100 g",
    });
    // the dish still holds the other meal, × 2
    expect(await partsOf(one.o, one.parent)).toEqual([
      ["Riso e uova", 2],
      ["Olio", 10],
    ]);
    expect(await linesOf((await linkOf(one.ids.kin))!)).toEqual([["Riso", 100]]);
    const two = await person();
    expect(await toLibrary(db, two.o, two.ids.kin, undefined, "this")).toMatchObject({
      did: "updated",
      itemId: two.parent,
    });
    expect(await partsOf(two.o, two.parent)).toEqual([["Riso", 100]]);
    expect(await partsOf(two.o, two.meal)).toEqual([
      ["Riso", 80],
      ["Uova", 120],
    ]);
  });

  it("refused, nothing written: a name taken, no line, the trash, another person's", async () => {
    const { o, ids } = await person();
    const before = await ownerTables(db, o);
    expect(await toLibrary(db, o, ids.taken)).toEqual({
      ok: false,
      refused: "taken",
      name: "Riso e uova",
    });
    expect(await toLibrary(db, o, ids.noLines)).toMatchObject({ refused: "empty" });
    expect(await toLibrary(db, o, ids.trashed)).toMatchObject({ refused: "gone" });
    expect(await toLibrary(db, o, theirs.byHand)).toMatchObject({ refused: "gone" });
    expect(await ownerTables(db, o)).toEqual(before);
  });

  it.each(["deletedAt", "archivedAt"] as const)(
    "a riga whose marca is gone (%s) counts as one with none: the same, updated with its stati, held by a genitore (W-252)",
    async (gone) => {
      const { o, meal, parent, rice, egg, oil, brand } = await person();
      const other = (
        (await createProduct(db, o, rice, "Altra", { kcal: "340" })) as { id: string }
      ).id;
      const defaults = { preferredProduct: brand, stati: ["lessato"] };
      await setRecipeParts(db, o, meal, [
        { partItemId: rice, quantity: "80", unit: "g", defaults },
        { partItemId: egg, quantity: "120", unit: "g", defaults: {} },
      ]);
      await db
        .update(s.catalogItems)
        .set({ [gone]: NOW })
        .where(eq(s.catalogItems.id, brand));
      // put on a day, the riga lands on the food's usual marca, another one
      const day = (itemId: string, x: number, more: ReturnType<typeof line>[] = []) =>
        createEntry(
          db,
          o,
          {
            kind: "meal",
            day: DAY,
            status: "done",
            startAt: T,
            endAt: null,
            note: "",
            values: [],
            lines: [
              line(rice, "Riso", String(x), other),
              line(egg, "Uova", itemId === parent ? "240" : "120"),
              ...more,
            ],
            itemId,
          },
          NOW,
        );
      const before = await ownerTables(db, o);
      const same = await day(meal, 80);
      const held = await day(parent, 160, [line(oil, "Olio", "25")]);
      const parts = async (id: string) =>
        (
          await db
            .select()
            .from(s.catalogParts)
            .where(eq(s.catalogParts.itemId, id))
            .orderBy(s.catalogParts.position)
        ).map((p) => [p.partItemId, Number(p.quantity), p.defaults]);
      expect(await toLibrary(db, o, same)).toMatchObject({ did: "same" });
      expect((await ownerTables(db, o))["catalog_parts"]).toEqual(
        before["catalog_parts"],
      );
      expect(await toLibrary(db, o, held)).toMatchObject({ ok: true, did: "updated" });
      expect(await parts(parent)).toEqual([
        [meal, 2, {}],
        [oil, 25, {}],
      ]);
      expect(await toLibrary(db, o, await day(meal, 90))).toMatchObject({
        did: "updated",
      });
      expect(await parts(meal)).toEqual([
        [rice, 90, defaults],
        [egg, 120, {}],
      ]);
    },
  );

  it("a voce on the gone marca itself and one on a live one: each riga its own, the same (W-252)", async () => {
    const { o, meal, rice, brand } = await person();
    const other = (
      (await createProduct(db, o, rice, "Altra", { kcal: "340" })) as { id: string }
    ).id;
    await setRecipeParts(
      db,
      o,
      meal,
      [brand, other].map((b) => ({
        partItemId: rice,
        quantity: "50",
        unit: "g",
        defaults: { preferredProduct: b },
      })),
    );
    await db
      .update(s.catalogItems)
      .set({ archivedAt: NOW })
      .where(eq(s.catalogItems.id, brand));
    const e = await createEntry(
      db,
      o,
      {
        kind: "meal",
        day: DAY,
        status: "done",
        startAt: T,
        endAt: null,
        note: "",
        values: [],
        lines: [line(rice, "Riso", "50", other), line(rice, "Riso", "50", brand)],
        itemId: meal,
      },
      NOW,
    );
    expect(await toLibrary(db, o, e)).toMatchObject({ did: "same" });
  });
});
