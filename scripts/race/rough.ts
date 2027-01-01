/**
 * scripts/race/rough.ts — the bed of a rough food's typed numbers (`pairs.ts`): set aside when a food is
 * added to it, back when the last is taken out or by hand, beside what moves its entry or its meal.
 */
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../../packages/core/src/db/db";
import { standsShelf, type Core as Base, type Foods, type Race } from "./foods";

type Core = Base &
  typeof import("../../packages/core/src/entries/aside") &
  typeof import("../../packages/core/src/entries/estimate") &
  typeof import("../../packages/core/src/food/way-verbs");

/**
 * The same rough food of the saved «Panino», five times: as typed (`fresh`), with one food in its place
 * (`one`) or two (`two`), with its numbers put back beside the food (`back`), with the food taken out again
 * (`alone`); of the last change of each, what it wrote. «Other» is a meal «Panino» may be joined to.
 */
async function make(db: Db, c: Core, { a, thing, other }: Foods, at: Date) {
  const totals = { kcal: "900", protein: "40", vitC: "12" };
  const panino = await c.createEstimateRecipe(db, a, "Panino", totals);
  const into = await c.createRecipe(db, a, "Other", []);
  const rough = (name: string) =>
    c.call(db, a, c.createEntryVerb, {
      ...{ kind: "meal", day: "2026-11-11", status: "done", startAt: at, endAt: null },
      ...{ note: "", values: [{ field: "estimated", bool: true }], itemId: panino },
      confidence: "0.6",
      lines: [
        {
          ...{ itemId: null, productId: null, name, quantity: "100", unit: "g" },
          per100: totals,
        },
      ],
    });
  const line = (itemId: string) => ({
    ...{ itemId, productId: null, name: itemId === thing ? "Oats" : "Rye" },
    ...{ quantity: "50", unit: "g", per100: { kcal: "300" } },
  });
  const ran = async (verb: Parameters<typeof c.run>[2], input: unknown) => {
    const r = await c.run(db, a, verb, input);
    if (!r.ok || r.value === undefined) throw new Error("the rough bed: refused");
    return r;
  };
  const add = (id: string, food: string) =>
    ran(c.addEntryLineVerb as never, { id, line: line(food) });
  const [fresh, one, two, back, alone] = [
    await rough("Fresh"),
    await rough("One"),
    await rough("Two"),
    await rough("Back"),
    await rough("Alone"),
  ];
  const added = await add(one, thing);
  const firstOf = await add(two, thing);
  const secondOf = await add(two, other);
  const beside = await add(back, thing);
  const put = await ran(c.putBackAsideVerb as never, { id: back });
  const lineId = (await add(alone, thing)).value as string;
  const out = await ran(c.removeEntryLineVerb as never, { id: alone, lineId });
  return {
    ...{ panino, into, fresh, one, two, back, alone, line },
    lines: {
      one: added.value as string,
      two: firstOf.value as string,
      more: secondOf.value as string,
      back: beside.value as string,
    },
    wrote: {
      one: added.changes,
      two: secondOf.changes,
      back: put.changes,
      alone: out.changes,
    },
  };
}
type Made = Awaited<ReturnType<typeof make>>;
type Kind = "fresh" | "one" | "two" | "back" | "alone";

/** What each entry says: its values, the line set aside among them, and its lines' numbers; by name. */
async function stands(db: Db, c: Core, userId: string) {
  const items = await db
    .select()
    .from(c.catalogItems)
    .where(eq(c.catalogItems.userId, userId));
  const nameOf = (id: unknown) => items.find((i) => i.id === id)?.name ?? null;
  const values = await db
    .select()
    .from(c.entryValues)
    .where(eq(c.entryValues.userId, userId));
  const rows = await db
    .select()
    .from(c.entries)
    .where(and(eq(c.entries.userId, userId), isNull(c.entries.blockId)));
  const lines = await db
    .select()
    .from(c.entryLines)
    .where(eq(c.entryLines.userId, userId))
    .orderBy(c.entryLines.position);
  const numbers = await db
    .select()
    .from(c.entryLineValues)
    .where(eq(c.entryLineValues.userId, userId));
  const said = (v: (typeof values)[number]) => {
    const a = v.field === c.ASIDE_FIELD ? c.asideOf(v.text) : null;
    if (!a) return [v.field, v.num, v.text, v.bool];
    const per100 = Object.entries(a.per100).sort().join();
    return [v.field, a.name, a.quantity, per100, nameOf(a.itemId), a.confidence];
  };
  const each = rows.map((e) =>
    JSON.stringify([
      ...[e.confidence, nameOf(e.itemId)],
      values
        .filter((v) => v.entryId === e.id)
        .map((v) => said(v).join())
        .sort(),
      lines
        .filter((l) => l.entryId === e.id)
        .map((l) => [
          ...[l.name, l.quantity],
          ...numbers
            .filter((v) => v.lineId === l.id)
            .map((v) => `${v.field}=${v.num}`)
            .sort(),
        ]),
    ]),
  );
  return (await standsShelf(db, c, userId)) + each.sort().join();
}

/** The typed numbers of each of the five: there once, aside or as a line, whole. */
async function wrong(db: Db, c: Core, made: Made) {
  const bad: string[] = [];
  for (const id of [made.fresh, made.one, made.two, made.back, made.alone]) {
    const aside = await db
      .select()
      .from(c.entryValues)
      .where(and(eq(c.entryValues.entryId, id), eq(c.entryValues.field, c.ASIDE_FIELD)));
    const typed = await db
      .select({ kcal: c.entryLineValues.num })
      .from(c.entryLines)
      .leftJoin(
        c.entryLineValues,
        and(
          eq(c.entryLineValues.lineId, c.entryLines.id),
          eq(c.entryLineValues.field, "kcal"),
        ),
      )
      .where(and(eq(c.entryLines.entryId, id), isNull(c.entryLines.itemId)));
    const kcal = [
      ...aside.map((v) => c.asideOf(v.text)?.per100["kcal"]),
      ...typed.map((l) => l.kcal),
    ].map(Number);
    if (kcal.length > 1) bad.push("the typed numbers are there twice");
    if (!kcal.length) bad.push("the typed numbers are lost");
    if (kcal.some((n) => ![900, 950].includes(n)))
      bad.push("the typed numbers are not whole");
  }
  return bad;
}

export function roughRace(c: Core): Race {
  const its = (b: { made: unknown }) => b.made as Made;
  type Command = Race["commands"][string];
  const add =
    (of: Kind, food: "thing" | "other"): Command =>
    (db, b) => {
      const line = its(b).line(b[food]);
      return c.call(db, b.a, c.addEntryLineVerb, { id: its(b)[of], line });
    };
  const off =
    (of: Kind, line: keyof Made["lines"]): Command =>
    (db, b) =>
      c.removeEntryLine(db, b.a, its(b)[of], its(b).lines[line]);
  const put =
    (of: Kind): Command =>
    (db, b) =>
      c.putBackAside(db, b.a, its(b)[of]);
  const name =
    (of: Kind): Command =>
    (db, b) =>
      c.setEstimateName(db, b.a, its(b)[of], "Renamed");
  const undo =
    (of: keyof Made["wrote"]): Command =>
    (db, b) =>
      c.revert(db, b.a, its(b).wrote[of]);
  /** By the entry they change: those of two never meet. */
  const of: Record<Kind, Record<string, Command>> = {
    fresh: {
      addOats: add("fresh", "thing"),
      addRye: add("fresh", "other"),
      nameFresh: name("fresh"),
      kcalFresh: (db, b) => c.setEstimateNum(db, b.a, its(b).fresh, "kcal", 950),
    },
    one: {
      addToOne: add("one", "other"),
      offLast: off("one", "one"),
      putOne: put("one"),
      nameOne: name("one"),
      undoAdd: undo("one"),
    },
    two: {
      offFirst: off("two", "two"),
      offSecond: off("two", "more"),
      putTwo: put("two"),
      undoSecond: undo("two"),
    },
    back: {
      addToBack: add("back", "other"),
      offBack: off("back", "back"),
      nameBack: name("back"),
      undoPut: undo("back"),
    },
    alone: {
      addAlone: add("alone", "other"),
      nameAlone: name("alone"),
      undoOff: undo("alone"),
    },
  };
  const ofMeal: Record<string, Command> = {
    joined: (db, b) => c.joinMeal(db, b.a, its(b).panino, its(b).into),
    archived: (db, b) => c.act(db, b.a, "archive", "recipe", its(b).panino, {}),
    gone: (db, b) => c.act(db, b.a, "delete", "recipe", its(b).panino, {}),
  };
  const groups = Object.values(of).map((g) => Object.keys({ ...g, ...ofMeal }));
  return {
    commands: Object.assign({}, ...Object.values(of), ofMeal) as Race["commands"],
    meets: (x, y) =>
      !(x in ofMeal && y in ofMeal) && groups.some((g) => g.includes(x) && g.includes(y)),
    make: (db, foods, at) => make(db, c, foods, at),
    stands: (db, userId) => stands(db, c, userId),
    wrong: (db, b) => wrong(db, c, its(b)),
  };
}
