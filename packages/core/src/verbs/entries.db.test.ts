import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ENTRY_VERBS } from "./all";
import { run, type Verb } from "./door";
import { ownerTables, seeded, strayId, undoLoop, type Seeded } from "./property";
import { revert } from "./writer";

// PAT-24, PAT-21 on a voce (the entries storage, task 5a of change 2026-12-15-write-door):
// every verb on 60 seeded inputs or more over entries earlier runs left (meals with lines,
// an estimate, a drink, a check-in, a sleep, a session with its exercises, one in the trash, one done with
// its planned time kept), ids of the other person's and of nothing among them: do then
// `revert` = every `V2_TABLES` table as before; a write that throws leaves nothing; the
// command parsed again from its JSON is the same input; the other person untouched.

const TODAY = "2026-12-15";
const DAYS = ["2026-12-14", TODAY, "2026-12-16"];
const CLOCK = { timeZone: "Europe/Rome", boundaryMin: 240 };
const T0 = Date.parse("2026-12-15T10:00:00Z");
const at = (r: Seeded) => new Date(T0 + r.int(-600, 600) * 60_000);
const iso = (r: Seeded) => at(r).toISOString();

/** What the inputs pick from: the owner's entries and lines now, and ids that are not his. */
type Pool = {
  entries: { id: string; kind: string }[];
  lines: { id: string; entryId: string; itemId: string | null }[];
  foods: string[];
  /** The ricette of his one dish, and a voce of it. */
  ways: string[];
  stranger: string;
};
/** An entry id: mostly one of `kinds` (the ones the verb acts on), now and then not his. */
const anEntry = (r: Seeded, p: Pool, kinds?: readonly string[]) => {
  if (r.next() < 0.08) return p.stranger;
  if (r.next() < 0.05) return strayId(r);
  const of = kinds ? p.entries.filter((e) => kinds.includes(e.kind)) : [];
  return r.pick(of.length && r.next() < 0.8 ? of : p.entries).id;
};
const EATEN = ["meal", "intake"];
/** A line of his (its entry's id and its own), now and then of no entry; and the line. */
const aLine = (r: Seeded, p: Pool) => {
  const l = p.lines.length ? r.pick(p.lines) : null;
  const lineId = !l || r.next() < 0.1 ? strayId(r) : l.id;
  const at = { id: r.next() < 0.85 && l ? l.entryId : anEntry(r, p), lineId };
  return [at, l] as const;
};
const aFood = (r: Seeded, p: Pool) => r.pick([...p.foods, null]);
const line = (r: Seeded, p: Pool) => ({
  itemId: aFood(r, p),
  productId: null,
  name: r.pick(["Riso", "Pane", "Èé x"]),
  quantity: r.pick(["100", "35.5", "0", "6000"]),
  unit: "g",
  per100: r.pick([{}, { kcal: "130", protein: "2.7" }, { kcal: String(r.int(1, 900)) }]),
});
const anEntryInput = (r: Seeded, p: Pool) => {
  const start = r.next() < 0.2 ? null : at(r);
  const kind = r.pick(["meal", "water", "checkin", "sleep"]);
  return {
    kind,
    day: r.next() < 0.05 ? "2026-12-1" : r.pick(DAYS),
    status: r.pick(["planned", "done", "skipped"] as const),
    startAt: start,
    endAt: kind === "sleep" && start ? new Date(start.getTime() + 7 * 3600_000) : null,
    note: r.pick(["", "a note"]),
    values: r.pick([
      [],
      [{ field: "ml", num: "250" }],
      [
        { field: "mood", num: "3" },
        { field: "moment", text: "morning" },
      ],
      [{ field: "estimated", bool: true }],
    ]),
    ...(kind === "meal" && r.next() < 0.7
      ? { lines: [line(r, p), line(r, p)].slice(0, r.int(0, 2)) }
      : {}),
    ...(r.next() < 0.3 ? { itemId: r.pick([aFood(r, p), null]) } : {}),
    ...(r.next() < 0.2 ? { confidence: "0.6" } : {}),
  };
};

const INPUTS: Record<string, (r: Seeded, p: Pool) => unknown> = {
  createEntry: (r, p) => anEntryInput(r, p),
  updateEntry: (r, p) => {
    const e = anEntryInput(r, p);
    return {
      id: anEntry(r, p),
      e: r.next() < 0.5 ? { ...e, lines: undefined } : e,
      managed: r.pick([[], ["ml"], ["mood", "moment"], ["estimated", "servings"]]),
    };
  },
  setEntryStatus: (r, p) => ({
    // half of them a water: one of his keeps its planned time (W-235)
    id: r.next() < 0.5 ? anEntry(r, p, ["water"]) : anEntry(r, p),
    status: r.pick(["planned", "done", "skipped"] as const),
    ...(r.next() < 0.6 ? { tick: { at: iso(r), today: TODAY } } : {}),
  }),
  swapPlannedStart: (r, p) => ({ id: anEntry(r, p, ["water"]) }),
  linkEntryItem: (r, p) => ({ id: anEntry(r, p), itemId: r.pick(p.foods) }),
  setEntryNote: (r, p) => ({
    id: r.next() < 0.5 ? anEntry(r, p, ["journal"]) : anEntry(r, p),
    note: r.pick(["", " a note ", "x".repeat(2001), "Èé"]),
    now: iso(r),
  }),
  moveEntry: (r, p) => {
    const start = at(r);
    return {
      id: anEntry(r, p),
      startAt: start.toISOString(),
      endAt: r.pick([null, new Date(start.getTime() + 1800_000).toISOString()]),
    };
  },
  setEntryTime: (r, p) => ({
    id: anEntry(r, p),
    minute: r.pick([null, r.int(0, 1439), r.int(0, 239), 1440, 2.5]),
    clock: CLOCK,
    now: iso(r),
  }),
  setEntryEnd: (r, p) => ({
    id: anEntry(r, p, ["sleep", "session", "session_exercise"]),
    end: r.pick(["start", "end"] as const),
    minute: r.pick([r.int(0, 1439), -1]),
    clock: CLOCK,
  }),
  trashEntry: (r, p) => ({ id: anEntry(r, p), at: iso(r) }),
  trashPlanned: (r, p) => ({
    ids: [anEntry(r, p), anEntry(r, p), anEntry(r, p)].slice(0, r.int(0, 3)),
    at: iso(r),
  }),
  restoreEntry: (r, p) => ({ id: anEntry(r, p) }),
  addEntryLine: (r, p) => ({
    id: anEntry(r, p, EATEN),
    line: { ...line(r, p), quantity: r.pick(["100", "35.5", "0"]) },
  }),
  removeEntryLine: (r, p) => aLine(r, p)[0],
  setEntryLineBrand: (r, p) => {
    const [at, l] = aLine(r, p);
    return {
      ...at,
      to: {
        itemId: r.next() < 0.85 && l?.itemId ? l.itemId : r.pick(p.foods),
        productId: r.pick([null, ...p.foods]),
        formatId: null,
        name: r.pick(["Riso Scotti", "Pane"]),
        unit: r.pick(["g", "ml"]),
        per100: r.pick([{}, { kcal: "350" }, { kcal: "120", fat: "1.5" }]),
      },
    };
  },
  setEntryLineQuantity: (r, p) => ({
    ...aLine(r, p)[0],
    quantity: r.pick([50, 0, 5001, 12.345, 250]),
  }),
  setEntryWay: (r, p) => ({
    id: anEntry(r, p, ["meal"]),
    wayId: r.next() < 0.9 ? r.pick(p.ways) : r.pick([strayId(r), ...p.foods]),
    lines: [line(r, p), line(r, p)].slice(0, r.int(1, 2)),
    estimated: r.next() < 0.4,
    confidence: r.pick(["1", "0.6"]),
  }),
  setEntryNum: (r, p) => {
    const [kind, field, value] = r.pick([
      ["water", "ml", r.pick([300, 0, 2.5, null])],
      ["checkin", "mood", r.pick([1, 3, 6, null])],
      ["meal", "servings", r.pick([2, 0.5, null])],
      ["meal", "nope", 3],
    ] as const);
    return { id: anEntry(r, p, [kind]), field, value, now: iso(r) };
  },
  setEntryChoice: (r, p) => {
    const [kind, field, value] = r.pick([
      ["meal", "role", r.pick(["lunch", "dinner", null, "bad"])],
      ["meal", "estimated", r.pick([true, false, null])],
      ["checkin", "moment", r.pick(["morning", "evening", null])],
      ["water", "ml", "bad"],
    ] as const);
    return { id: anEntry(r, p, [kind]), field, value, now: iso(r) };
  },
  setEntryServings: (r, p) => ({
    id: anEntry(r, p, EATEN),
    servings: r.pick(["1", "2", "0.5", "21", "abc", "1.25", "3"]),
  }),
  setEstimateNum: (r, p) => ({
    id: anEntry(r, p, ["meal"]),
    field: r.pick(["kcal", "protein", "salt", "kcal", "cents", "vitC", "nope"]),
    value: r.pick([450, null, 12.5, 3, -1, 20000]),
  }),
  putBackAside: (r, p) => ({ id: anEntry(r, p, ["meal"]) }),
  setEstimateName: (r, p) => ({
    id: anEntry(r, p, ["meal"]),
    name: r.pick(["Panino", " Panino  grande ", "", "x".repeat(121)]),
  }),
};

const asVerb = (v: (typeof ENTRY_VERBS)[number]) => v as Verb<unknown, unknown>;

describe("a voce through the door (PAT-24, ADR-0070)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let pool: Pool;

  const tables = (o: Owner) => ownerTables(db, o);

  /** The owner's entries and lines as they are now. */
  async function refresh() {
    pool.entries = await db
      .select({ id: s.entries.id, kind: s.entries.kind })
      .from(s.entries)
      .where(eq(s.entries.userId, a.id));
    pool.lines = await db
      .select({
        id: s.entryLines.id,
        entryId: s.entryLines.entryId,
        itemId: s.entryLines.itemId,
      })
      .from(s.entryLines)
      .where(eq(s.entryLines.userId, a.id));
  }

  /** The days a person has logged: each kind of voce the verbs act on, written as rows. */
  async function seed(o: Owner) {
    const foods = await db
      .insert(s.catalogItems)
      .values(
        ["Riso", "Pane", "Mela"].map((name) => ({ userId: o.id, catalog: "food", name })),
      )
      .returning({ id: s.catalogItems.id });
    const entry = async (
      e: Omit<typeof s.entries.$inferInsert, "userId">,
      values: Omit<typeof s.entryValues.$inferInsert, "userId" | "entryId">[] = [],
    ) => {
      const [row] = await db
        .insert(s.entries)
        .values({ userId: o.id, ...e })
        .returning({ id: s.entries.id });
      if (values.length)
        await db
          .insert(s.entryValues)
          .values(values.map((v) => ({ userId: o.id, entryId: row!.id, ...v })));
      return row!.id;
    };
    const child = async (catalog: string, name: string, parentId: string) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({ userId: o.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id });
      return row!.id;
    };
    const product = await child("product", "Scotti", foods[0]!.id);
    const pack = await child("format", "1 kg", product);
    const lineOf = async (
      entryId: string,
      i: number,
      itemId: string | null,
      of: { productId?: string; formatId?: string } = {},
    ) => {
      const [l] = await db
        .insert(s.entryLines)
        .values({
          userId: o.id,
          entryId,
          position: i,
          itemId,
          productId: of.productId ?? null,
          formatId: of.formatId ?? null,
          name: "x",
          quantity: "100",
          unit: "g",
        })
        .returning({ id: s.entryLines.id });
      await db.insert(s.entryLineValues).values([
        { userId: o.id, lineId: l!.id, field: "kcal", num: "130" },
        { userId: o.id, lineId: l!.id, field: "protein", num: "3" },
        // what it kept of its food, changed since (W-286)
        ...(itemId ? [{ userId: o.id, lineId: l!.id, field: "est.vitC", num: "4" }] : []),
      ]);
    };
    const t = (min: number) => new Date(T0 + min * 60_000);
    const meal = await entry(
      {
        kind: "meal",
        day: TODAY,
        status: "done",
        startAt: t(0),
        note: "a note",
        itemId: foods[2]!.id,
      },
      [
        { field: "role", text: "lunch" },
        { field: "roleSource", text: "auto" },
        { field: "servings", num: "2" },
      ],
    );
    await lineOf(meal, 0, foods[0]!.id, { productId: product, formatId: pack });
    await lineOf(meal, 1, foods[1]!.id);
    const estimate = await entry(
      {
        kind: "meal",
        day: TODAY,
        status: "done",
        startAt: t(60),
        confidence: "0.6",
        itemId: foods[1]!.id,
      },
      // as `logEstimate` writes it
      [{ field: "label", text: "Panino fuori" }],
    );
    await lineOf(estimate, 0, null);
    // a rough food, and one a food took the place of: its line aside (W-56)
    const rough = await entry(
      { kind: "meal", day: TODAY, status: "done", itemId: foods[1]!.id },
      [{ field: "estimated", bool: true }],
    );
    await lineOf(rough, 0, null);
    const line = { name: "x", quantity: "100", unit: "g", per100: { kcal: "900" } };
    const aside = JSON.stringify({ ...line, itemId: foods[1]!.id, confidence: "0.6" });
    const replaced = await entry({ kind: "meal", day: TODAY, status: "done" }, [
      { field: "aside", text: aside },
    ]);
    await lineOf(replaced, 0, foods[0]!.id);
    await entry({
      kind: "intake",
      day: TODAY,
      status: "planned",
      startAt: t(120),
      itemId: foods[2]!.id,
    });
    await entry({ kind: "water", day: TODAY, status: "planned", startAt: t(30) }, [
      { field: "ml", num: "500" },
    ]);
    await entry({ kind: "checkin", day: TODAY, status: "done", startAt: t(-60) }, [
      { field: "mood", num: "3" },
    ]);
    await entry({
      kind: "sleep",
      day: TODAY,
      status: "done",
      startAt: t(-720),
      endAt: t(-240),
    });
    const session = await entry({
      kind: "session",
      day: TODAY,
      status: "planned",
      startAt: t(300),
      endAt: t(360),
    });
    for (const i of [0, 1])
      await entry({
        kind: "session_exercise",
        day: TODAY,
        status: "planned",
        parentId: session,
        startAt: t(300 + i * 20),
        endAt: t(315 + i * 20),
      });
    const gone = new Date(T0 - 3600_000);
    const trashed = await entry({
      kind: "session",
      day: "2026-12-14",
      status: "done",
      startAt: t(-1440),
      endAt: t(-1380),
      deletedAt: gone,
    });
    await entry({
      kind: "session_exercise",
      day: "2026-12-14",
      status: "done",
      parentId: trashed,
      startAt: t(-1440),
      endAt: t(-1420),
      deletedAt: gone,
    });
    await entry({ kind: "water", day: TODAY, status: "done", startAt: t(-30) }, [
      { field: "ml", num: "250" },
      { field: "plannedStart", text: t(-90).toISOString() },
    ]);
    // its planned hour put back once: the tick's own is kept beside it (`swapPlannedStart`)
    await entry({ kind: "water", day: TODAY, status: "done", startAt: t(-120) }, [
      { field: "ml", num: "250" },
      { field: "plannedStart", text: t(-120).toISOString() },
      { field: "tickedStart", text: t(-45).toISOString() },
    ]);
    // one planned for a part of the day (PL-44): back to planned, it has no hour again
    await entry({ kind: "water", day: TODAY, status: "done", startAt: t(-20) }, [
      { field: "ml", num: "250" },
      { field: "dayPart", text: "morning" },
    ]);
    // one given an hour of its own since: done at that hour, it is for the part no more
    await entry({ kind: "meal", day: TODAY, status: "planned", startAt: t(45) }, [
      { field: "dayPart", text: "evening" },
    ]);
    // a night ticked for a part of the day: back to planned, it has no hours again (W-283)
    await entry(
      { kind: "sleep", day: TODAY, status: "done", startAt: t(-500), endAt: t(-15) },
      [{ field: "dayPart", text: "morning" }],
    );
    // a run ticked: back to planned, the set its tick wrote goes (W-283)
    const run = await entry(
      { kind: "session", day: TODAY, status: "done", startAt: t(-300), endAt: t(-270) },
      [
        { field: "routeId", text: foods[0]!.id },
        { field: "durationMin", num: "30" },
      ],
    );
    const part = { kind: "session_exercise", day: TODAY, status: "done" } as const;
    const along = await entry({ ...part, parentId: run });
    await db.insert(s.trainingSets).values({
      ...{ id: along, userId: o.id, entryId: along, position: 0, done: true },
      durationS: 1800,
    });
    // a reminder ticked once, planned again: a note typed on it is its tick (W-283)
    await entry({ kind: "journal", day: TODAY, status: "planned", startAt: t(-90) }, [
      { field: "plannedStart", text: t(-200).toISOString() },
    ]);
    // a dish of two ricette: a voce of each, one of them typed by eye with a name of its own (MOD-21)
    const [dish] = await db
      .insert(s.catalogItems)
      .values({ userId: o.id, catalog: "recipe", name: "Porridge" })
      .returning({ id: s.catalogItems.id });
    const way = await child("recipe_way", "Ricco", dish!.id);
    const ofDish = {
      kind: "meal",
      day: TODAY,
      status: "done",
      itemId: dish!.id,
    } as const;
    await lineOf(await entry(ofDish), 0, foods[0]!.id);
    await lineOf(
      await entry({ ...ofDish, itemId: way }, [
        { field: "estimated", bool: true },
        { field: "label", text: "Porridge del bar" },
      ]),
      0,
      null,
    );
    return { foods: foods.map((f) => f.id), ways: [dish!.id, way], meal };
  }

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const theirs = await seed(b);
    const mine = await seed(a);
    const { foods, ways } = mine;
    pool = { entries: [], lines: [], foods, ways, stranger: theirs.meal };
    await refresh();
  });
  afterAll(() => close());

  it("every voce verb has random inputs here", () => {
    for (const v of ENTRY_VERBS) expect(INPUTS[v.name], v.name).toBeDefined();
    expect(new Set(ENTRY_VERBS.map((v) => v.name)).size).toBe(ENTRY_VERBS.length);
  });

  it.each(ENTRY_VERBS.map((v) => [v.name, v] as const))(
    "%s: a bad input is refused and writes nothing",
    async (_name, verb) => {
      const before = await tables(a);
      const r = await run(db, a, asVerb(verb), 42);
      expect(r.ok).toBe(false);
      expect(await tables(a)).toEqual(before);
    },
  );

  it.each(ENTRY_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      // each verb from the same days (the runs before it kept their moves)
      const again = async () => {
        await db.delete(s.entries).where(eq(s.entries.userId, a.id));
        await db.delete(s.catalogItems).where(eq(s.catalogItems.userId, a.id));
        Object.assign(pool, await seed(a));
        await refresh();
      };
      await again();
      const r = seeded(verb.name.length * 15485863 + verb.name.charCodeAt(3));
      await undoLoop(
        { db, a, b },
        ENTRY_VERBS.map(asVerb),
        asVerb(verb),
        r,
        (name) => INPUTS[name]!(r, pool),
        { refresh, again },
      );
    },
  );

  it("createEntry takes the id it is given (a device makes its rows' ids, ADR-0070)", async () => {
    const id = "00000000-0000-4000-8000-00000000c0de";
    const e = { ...anEntryInput(seeded(7), pool), day: TODAY };
    const done = await run(db, a, asVerb(ENTRY_VERBS[0]), e, { id });
    expect(done.ok && done.value).toBe(id);
    if (done.ok) expect(await revert(db, a, done.changes)).toEqual({ ok: true });
  });
});
