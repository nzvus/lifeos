// The writes of a day's line, folded in few statements (W-286 (2), floors.md 5): on random days and
// commands they leave the same rows, and the same after «Annulla», as the same writes sent one by one.
import { and, asc, eq, isNull, type SQL } from "drizzle-orm";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import * as s from "../db/schema";
import { createTestDb } from "../db/test-db";
import { addDays, instantAt, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { repeatEntry } from "../plans/repeat";
import { run, type Verb } from "../verbs/door";
import { seeded, strayId } from "../verbs/property";
import { PARENTS_FIRST, revert, type Change, type Writer } from "../verbs/writer";
import * as lines from "./lines";
import { setEntryStatusVerb } from "./status";
import { moveEntryVerb, setEntryTimeVerb } from "./times";
import { createEntryVerb, updateEntryVerb } from "./write";

const VERBS = {
  ...lines,
  ...{ setEntryStatusVerb, moveEntryVerb, setEntryTimeVerb },
  ...{ createEntryVerb, updateEntryVerb },
};
type Name = Extract<keyof typeof VERBS, `${string}Verb`>;
type Any = Verb<unknown, unknown>;
const folded = (name: Name) => VERBS[name] as unknown as Any;
/** The same verb, no write of it waiting for another. */
const oneByOne = (name: Name): Any => {
  const verb = folded(name);
  return {
    ...verb,
    write: (w, input, id) => {
      const now: Pick<Writer, "addLater" | "changeLater" | "dropLater"> = {
        addLater: async (t, rows) => void (await w.add(t, rows)),
        changeLater: async (t, where, set) => void (await w.change(t, where, set)),
        dropLater: async (t, where: SQL) => void (await w.drop(t, where)),
      };
      return verb.write(Object.assign(w, now), input, id);
    },
  };
};

const { entries, entryLines, entryLineValues, entryValues } = s;
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-12-20" as IsoDate;
const at = (minute: number, day = TODAY) => instantAt(day, minute, clock);

let sides: { db: Db; close: () => Promise<void>; verb: (name: Name) => Any }[];
beforeEach(async () => {
  const [a, b] = [
    await createTestDb({ reads: "plain" }),
    await createTestDb({ reads: "plain" }),
  ];
  const side = (t: typeof a, verb: (name: Name) => Any) => {
    return { db: t.db as unknown as Db, close: t.close, verb };
  };
  sides = [side(a, folded), side(b, oneByOne)];
});
afterEach(async () => {
  for (const x of sides) await x.close();
});

/** What the day holds; a line goes by its entry and place, its id being made by the command. */
async function rows(db: Db) {
  const its = await db.select().from(entryLines);
  const of = new Map(its.map((l) => [l.id, `${l.entryId} ${l.position}`]));
  const text = (all: object[]) => all.map((x) => JSON.stringify(x)).sort();
  return {
    entries: text(
      (await db.select().from(entries)).map(({ createdAt: _, updatedAt: __, ...e }) => e),
    ),
    values: text(await db.select().from(entryValues)),
    lines: text(its.map((l) => ({ ...l, id: null }))),
    numbers: text(
      (await db.select().from(entryLineValues)).map((v) => ({
        ...v,
        lineId: of.get(v.lineId),
      })),
    ),
  };
}

const met = new Map<string, number>();
const SEEDS = Number(process.env.LINE_SEEDS ?? 6);
it.each(Array.from({ length: SEEDS }, (_, i) => i + 1))(
  "random commands on a day, folded and one by one, then undone (seed %i)",
  async (seed) => {
    const r = seeded(seed);
    const o: Owner = ownerFromVerifiedSession(strayId(r));
    const first = sides[0]!.db;
    const own = { userId: o.id };
    await first.insert(s.user).values({ id: o.id, name: "a", email: "a@example.test" });
    const item = async (catalog: string, name: string, parentId: string | null) => {
      const id = strayId(r);
      await first.insert(s.catalogItems).values({ ...own, id, catalog, name, parentId });
      for (const field of ["vitC", "ca", "kcal"])
        if (r.next() < 0.7)
          await first
            .insert(s.catalogValues)
            .values({ ...own, itemId: id, field, num: String(r.int(1, 90)) });
      return id;
    };
    const foods: { id: string; brands: string[] }[] = [];
    for (let i = 0; i < 3; i++) {
      const id = await item("food", `Cibo ${i}`, null);
      const brands = [
        await item("product", "Lidl", id),
        await item("product", "Coop", id),
      ];
      foods.push({ id, brands });
    }
    const line = (food = r.pick(foods)) => ({
      ...{ itemId: food.id, name: "Riga", quantity: String(r.int(1, 200)), unit: "g" },
      productId: r.next() < 0.5 ? r.pick(food.brands) : null,
      // one that was kept, sent back by a sheet
      per100: { kcal: "100", ...(r.next() < 0.2 ? { "est.vitC": "7" } : {}) },
    });
    /** Typed by eye, of no food. */
    const rough = () => ({
      ...{ itemId: null, productId: null, name: "Torta", quantity: "100", unit: "g" },
      per100: { kcal: String(r.int(100, 103)) },
      ...(r.next() < 0.5 ? { sources: { kcal: "estimate" } } : {}),
    });
    const entry = () => {
      const kind = r.pick(["meal", "meal", "meal", "intake", "water"]);
      const day = r.pick([TODAY, TODAY, addDays(TODAY, 1), addDays(TODAY, -200)]);
      const eye = kind === "meal" && r.next() < 0.25;
      const foodLines = Array.from({ length: r.int(1, 2) }, () => line());
      return {
        ...{ kind, day, status: r.pick(["done", "planned"] as const), endAt: null },
        ...{ startAt: r.next() < 0.6 ? at(r.int(300, 1500), day) : null, note: "" },
        values: [
          ...(kind === "water" ? [{ field: "ml", num: "200" }] : []),
          ...(kind === "meal"
            ? [
                { field: "role", text: "lunch" },
                { field: "roleSource", text: r.pick(["auto", "typed"]) },
              ]
            : []),
          ...(eye ? [{ field: "estimated", bool: true }] : []),
          ...(r.next() < 0.2 ? [{ field: "dayPart", text: "evening" }] : []),
        ],
        ...(kind === "water" ? {} : { lines: eye ? [rough()] : foodLines }),
      };
    };
    const ids: string[] = [];
    const make = async (e: object) => {
      const id = strayId(r);
      const got = await run(first, o, createEntryVerb, e as never, { id });
      if (!got.ok) throw new Error(got.detail);
      ids.push(id);
      return id;
    };
    // a pasto and an acqua repeated each day, and the same put by hand over them
    const daily = [1, 2, 3, 4, 5, 6, 7];
    for (const minute of [480, 900]) {
      const e = { ...entry(), status: "done" as const, day: TODAY, startAt: at(minute) };
      const again = {
        ...{ id: await make(e), when: { days: daily, at: { minute } } },
        ...{ today: TODAY, clock, at: at(1200), amounts: false },
      };
      await repeatEntry(first, o, again);
      const next = addDays(TODAY, 1);
      await make({ ...e, status: "planned", day: next, startAt: at(minute, next) });
    }
    for (let i = 0; i < 6; i++) await make(entry());
    // the same rows on the other side, by the order their keys ask
    for (const table of PARENTS_FIRST) {
      const all = await first.select().from(table as typeof entries);
      if (all.length) await sides[1]!.db.insert(table as typeof entries).values(all);
    }
    expect(await rows(sides[1]!.db)).toEqual(await rows(first));

    const did: { why: string; changes: Change[][] }[] = [];
    // eslint-disable-next-line lifeos/no-own-undo-loop -- two ways compared, not one against its past
    for (let i = 0; i < 30; i++) {
      const id = r.pick(ids);
      const nth = r.int(0, 2);
      const to = { ...line(), formatId: null, quantity: undefined };
      const one = { minute: r.pick([null, r.int(0, 1439)]), clock, now: at(1200) };
      const [pick, qty, sheet] = [r.next() < 0.8, r.int(1, 300), entry()];
      const more = r.next() < 0.8 ? line() : rough();
      const status = r.pick(["done", "planned", "skipped"]);
      const ticked = r.next() < 0.7 ? { tick: { at: at(1200), today: TODAY } } : {};
      const hour = at(r.int(300, 1500));
      const managed = r.pick([[], ["role", "roleSource"], ["ml", "estimated"]]);
      const [whole, leaves, lineId] = [r.next() < 0.6, r.next() < 0.5, strayId(r)];
      const [name, input, given] = r.pick<[Name, (on: string) => object, string?]>([
        ["addEntryLineVerb", () => ({ id, line: more }), lineId],
        ["removeEntryLineVerb", (on) => ({ id, lineId: on })],
        ["removeEntryLineVerb", (on) => ({ id, lineId: on })],
        ["setEntryLineBrandVerb", (on) => ({ id, lineId: on, to })],
        ["setEntryLineQuantityVerb", (on) => ({ id, lineId: on, quantity: qty })],
        ["setEntryStatusVerb", () => ({ id, status, ...ticked })],
        ["setEntryStatusVerb", () => ({ id, status, ...ticked })],
        ["setEntryTimeVerb", () => ({ id, ...one })],
        ["moveEntryVerb", () => ({ id, startAt: hour, endAt: null })],
        ["updateEntryVerb", () => ({ id, e: sheet, managed, leaves })],
      ]);
      const why = `${name} at ${i}`;
      const got = [];
      for (const { db, verb } of sides) {
        const mine = await db
          .select({ id: entryLines.id, itemId: entryLines.itemId })
          .from(entryLines)
          .where(eq(entryLines.entryId, id))
          .orderBy(asc(entryLines.position));
        const [row] = await db
          .select({ kind: entries.kind })
          .from(entries)
          .where(and(eq(entries.id, id), isNull(entries.deletedAt)));
        const on = mine[nth % (mine.length || 1)];
        const asked = input(on?.id ?? strayId(seeded(1))) as Record<string, object>;
        // mostly what its screen can send: a marca of its own food, a sheet of its own kind
        if (name === "setEntryLineBrandVerb" && pick && on?.itemId)
          asked["to"] = { ...to, productId: null, itemId: on.itemId };
        if (name === "updateEntryVerb")
          asked["e"] = {
            ...{ ...sheet, kind: pick ? row!.kind : sheet.kind },
            ...(whole ? {} : { lines: undefined }),
          };
        // a day that has that repeat's row already refuses it, either way
        const ran = run(db, o, verb(name), asked, given ? { id: given } : {});
        got.push(await ran.catch((e: unknown) => pgError(e)?.code ?? String(e)));
      }
      const [x, y] = got;
      if (typeof x === "string" || typeof y === "string") {
        expect([x, y], why).toEqual(["23505", "23505"]);
        continue;
      }
      if (!x?.ok || !y?.ok) throw new Error(`${why}: ${JSON.stringify(got)}`);
      expect(x.value, why).toEqual(y.value);
      expect(await rows(sides[0]!.db), why).toEqual(await rows(sides[1]!.db));
      const key = name + (x.changes.length ? "" : " nothing");
      met.set(key, (met.get(key) ?? 0) + 1);
      if (x.changes.some((c) => c.after.some((e) => e["blockId"] && e["id"] === id)))
        met.set("named", (met.get("named") ?? 0) + 1);
      if (x.changes.length) did.push({ why, changes: [x.changes, y.changes] });
      if (did.length && r.next() < 0.35) {
        // the last one, or any before it: refused the same, or undone the same
        const [d] = did.splice(r.next() < 0.6 ? -1 : r.int(0, did.length - 1), 1);
        const undone = [];
        for (const [n, { db }] of sides.entries())
          undone.push(await revert(db, o, d!.changes[n]!));
        expect(undone[0], `${d!.why} undone at ${i}`).toEqual(undone[1]);
        expect(await rows(sides[0]!.db), `${d!.why} undone at ${i}`).toEqual(
          await rows(sides[1]!.db),
        );
        const how = `undone ${undone[0]!.ok}`;
        met.set(how, (met.get(how) ?? 0) + 1);
      }
    }
  },
  60_000,
);

it("every command came up, wrote, and was undone", () => {
  const names = Object.keys(VERBS).filter((n) => n.endsWith("Verb") && !/create/.test(n));
  for (const n of [...names, "named"]) expect(met.get(n), n).toBeGreaterThan(0);
  expect(met.get("undone true")).toBeGreaterThan(5);
});
