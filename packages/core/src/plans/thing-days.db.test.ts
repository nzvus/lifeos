// The days of one thing (PAT-114, PL-40, DT-03, W-219; change 2026-12-26-front-map, calendar.md):
// its uses by state, what a repeat fills as Oggi works it out and as today's Piano then writes it,
// the pages core cuts, the other user's never, the statements the same for any span.
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { composeDay, readDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry, trashEntry } from "../entries";
import { TIMING_DEFAULTS } from "../entries/timing";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { dayBlocks, readPlanInput, startOf } from "./day-blocks";
import { readDayPlans } from "./read";
import { repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { addStep, createCycle } from "./test-cycles";
import {
  DAYS_ON,
  readThingDays,
  USES_BACK,
  type ThingDays,
  type ThingPage,
} from "./thing-days";
import { writeDayPlan } from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate; // a Wednesday
const NOW = instantAt(TODAY, 1200, clock);
const on = (n: number) => addDays(TODAY, n);
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

type Status = "planned" | "done" | "skipped";

describe("readThingDays (PAT-114, PL-40)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let n = 0;
  let statements = 0;

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as unknown as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
  });
  afterAll(() => close());
  const user = async () =>
    ownerFromVerifiedSession(
      await createTestUser(db as never, "u" + (n += 1) + "@example.test"),
    );
  beforeEach(async () => {
    a = await user();
  });

  const item = async (catalog: string, name: string, parentId: string | null = null) =>
    (
      await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const parts = (itemId: string, ids: string[]) =>
    db.insert(s.catalogParts).values(
      ids.map((partItemId, position) => ({
        userId: a.id,
        itemId,
        position,
        partItemId,
        quantity: "50",
        unit: "g",
      })),
    );
  /** A voce as it is stored: what it is of, the foods of its lines, its blocco. */
  const entry = async (
    day: IsoDate,
    status: Status,
    over: Partial<typeof s.entries.$inferInsert> = {},
    foods: string[] = [],
    minute: number | null = 480,
  ) => {
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: a.id,
        kind: "meal",
        day,
        status,
        startAt: minute === null ? null : instantAt(day, minute, clock),
        ...over,
      })
      .returning({ id: s.entries.id });
    if (foods.length)
      await db.insert(s.entryLines).values(
        foods.map((itemId, position) => ({
          userId: a.id,
          entryId: row!.id,
          position,
          itemId,
          name: "x",
          quantity: "50",
          unit: "g",
        })),
      );
    return row!.id;
  };
  const text = (entryId: string, field: string, value: string) =>
    db.insert(s.entryValues).values({ userId: a.id, entryId, field, text: value });
  const set = (entryId: string) =>
    db.insert(s.trainingSets).values({ userId: a.id, entryId, position: 0, reps: 8 });
  const repeat = async (id: string, when: RepeatWhen, today = TODAY) => {
    const r = await repeatEntry(db, a, {
      id,
      when,
      amounts: false,
      today,
      clock,
      at: NOW,
    });
    if (!r.ok) throw new Error(r.refused);
    return r.blockId;
  };
  const read = async (
    id: string,
    page: ThingPage = "open",
    timing = TIMING_DEFAULTS,
    owner = a,
  ) =>
    (await readThingDays(db, owner, id, page, {
      today: TODAY,
      known: { clock, timing },
    }))!;
  const dayOf = (r: ThingDays, day: IsoDate) => r.days.find((d) => d.day === day);

  /** What Oggi still plans on a day, as its page asks it (`oggi/plan-rows.ts`), with the foods
   *  that today's Piano knows its voci by (`write-day.ts`): each blocco, its hour, its part. */
  const shown = async (day: IsoDate) => {
    const d = composeDay(await readDay(db, a, day), kindRegistry());
    const steps = ((await readDayPlans(db, a, day, day, TODAY)).get(day)?.cycles ?? [])
      .filter((c) => !c.rest && !c.skipped)
      .map((c) => ({ ...c }));
    const input = await readPlanInput(
      db,
      a,
      day,
      clock,
      steps.flatMap((c) => (c.itemId ? [c.itemId] : [])),
    );
    return dayBlocks({
      day,
      blocks: input.blocks,
      kindOf: (id) => input.items.get(id)?.kind ?? null,
      live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
      voci: [...d.timed, ...d.untimed].map((i) => ({
        id: i.id,
        day,
        kind: i.kind.key,
        itemId: i.item?.id ?? null,
        category: i.subcategory,
        minute: i.minute,
        status: i.status,
        blockId: i.blockId,
        foods: i.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
      })),
      written: input.written,
      history: input.history,
      steps,
    }).map((p) => ({
      blockId: p.block?.id ?? null,
      minute: startOf(p, clock.boundaryMin),
      part: p.part,
    }));
  };
  const sorted = <T>(rows: T[]) => rows.map((r) => JSON.stringify(r)).sort();

  it("every coming day as Oggi shows it and as today's Piano writes it; looking writes nothing", async () => {
    const [oats, creatine, bench] = [
      await item("food", "Avena"),
      await item("food", "Creatina"),
      await item("exercise", "Panca"),
    ];
    const push = await item("routine", "Push");
    await parts(push, [bench]);
    const milk = await item("food", "Latte");
    // daily from today; Monday and Friday at 18; in the morning; not begun before four days from now
    const daily = await repeat(
      await entry(on(-1), "done", {}, [oats]),
      { days: EVERY_DAY, at: { minute: 480 } },
      on(-1),
    );
    const byWeekday = await repeat(
      await entry(on(-2), "done", { kind: "session", itemId: push }),
      { days: [1, 5], at: { minute: 1080 } },
    );
    const morning = await repeat(await entry(on(-2), "done", {}, [milk]), {
      days: [4, 6],
      at: { part: "morning" },
    });
    const late = await repeat(
      await entry(on(3), "planned", { kind: "intake" }, [creatine]),
      { days: EVERY_DAY, at: { minute: 90 } },
    );
    const byHand = await entry(on(1), "planned", {}, [oats], 600);
    const session = await entry(on(2), "planned", { kind: "session", itemId: push });
    // taken off one day: written on it for its blocco, and binned
    await trashEntry(
      db,
      a,
      await entry(on(5), "planned", { blockId: daily, source: "template" }, [oats]),
    );
    // another thing, planned where the repeat falls: it covers nothing
    await entry(on(4), "planned", {}, [creatine]);

    const before = (await db.select().from(s.entries)).length;
    const things = [oats, creatine, push, milk];
    const got = await Promise.all(things.map((id) => read(id)));
    expect((await db.select().from(s.entries)).length).toBe(before);

    const fills = (day: IsoDate) =>
      got.flatMap((r) =>
        (dayOf(r, day)?.fills ?? []).map(({ inside, ...f }) => {
          expect(inside).toBeNull();
          return f;
        }),
      );
    const days = Array.from({ length: DAYS_ON + 1 }, (_, i) => on(i));
    for (const day of days)
      expect(sorted(fills(day)), day).toEqual(sorted(await shown(day)));

    const [o, c, p, m] = got as [ThingDays, ThingDays, ThingDays, ThingDays];
    expect(dayOf(o, TODAY)).toMatchObject({ uses: [], fills: [{ blockId: daily }] });
    expect(dayOf(o, on(1))).toMatchObject({
      uses: [{ id: byHand, blockId: daily, status: "planned", minute: 600 }],
      fills: [],
    });
    expect(dayOf(o, on(5))).toEqual({ day: on(5), uses: [], fills: [], off: [daily] });
    expect(dayOf(p, on(2))).toMatchObject({
      uses: [{ id: session, blockId: byWeekday }],
      fills: [],
    });
    expect(dayOf(p, on(5))!.fills).toEqual([
      { blockId: byWeekday, minute: 1080, part: null, inside: null },
    ]);
    expect(m.days.filter((d) => d.day > TODAY)).toEqual(
      [on(1), on(3)].map((day) => ({
        ...{ day, uses: [], off: [] },
        fills: [{ blockId: morning, minute: null, part: "morning", inside: null }],
      })),
    );
    // 01:30 is the night of its day; nothing before its first one
    expect(c.days.map((d) => [d.day, d.uses.length, d.fills[0]?.minute])).toEqual([
      [on(3), 1, undefined],
      [on(4), 1, 1530],
      [on(5), 0, 1530],
      [on(6), 0, 1530],
      [on(7), 0, 1530],
    ]);
    expect(o.repeats).toEqual([
      { blockId: daily, days: EVERY_DAY, at: { minute: 480 }, from: TODAY, inside: null },
    ]);
    expect(p.repeats).toMatchObject([
      { blockId: byWeekday, days: [1, 5], at: { minute: 1080 }, from: on(1) },
    ]);
    expect(c.repeats).toMatchObject([{ blockId: late, at: { minute: 90 }, from: on(4) }]);
    // the esercizio says when its scheda comes back
    const b = await read(bench);
    expect(b.repeats).toMatchObject([
      { blockId: byWeekday, inside: { id: null, name: "Push" } },
    ]);
    expect(dayOf(b, on(5))!.fills).toMatchObject([{ inside: { name: "Push" } }]);

    // each day then opened as today: written what was said, no more and no less
    const said = days.map((day) => [day, fills(day).length] as const);
    for (const [day, count] of said)
      expect(await writeDayPlan(db, a, day, clock), day).toBe(count);
    expect((await read(oats)).days.flatMap((d) => d.fills)).toEqual([]);
  });

  it("a ciclo's step fills its days, with its blocco or none", async () => {
    const push = await item("routine", "Push");
    const cycle = await createCycle(db, a, "P", TODAY);
    await addStep(db, a, cycle, push);
    const r = await read(push);
    const filled = r.days.filter((d) => d.day >= TODAY);
    expect(filled.length).toBeGreaterThan(0);
    for (let i = 0; i <= DAYS_ON; i++)
      expect(
        sorted((dayOf(r, on(i))?.fills ?? []).map(({ inside: _, ...f }) => f)),
      ).toEqual(sorted(await shown(on(i))));
    expect(r.repeats).toEqual([]);
  });

  it("a cibo inside a pasto, at any depth, and inside what repeats it", async () => {
    const [oats, milk] = [await item("food", "Avena"), await item("food", "Latte")];
    const base = await item("recipe", "Base");
    const bowl = await item("recipe", "Porridge");
    await parts(base, [oats]);
    await parts(bowl, [base, milk]);
    const both = await entry(TODAY, "done", {}, [oats, milk]);
    await text(both, "label", "Colazione");
    const saved = await entry(on(-1), "done", { itemId: bowl }, [oats, oats, milk]);
    const alone = await entry(on(-2), "done", {}, [oats]);
    const blockId = await repeat(both, { days: EVERY_DAY, at: { part: "morning" } });
    // a blocco of a saved pasto, as the old Piano holds one
    const old = await item("block", "Cena");
    await parts(old, [bowl]);
    await db.insert(s.catalogValues).values(
      [
        ["area", "Cibo"],
        ["recurrence", '{"type":"daily"}'],
        ["when", "time"],
        ["at", "20:00"],
      ].map(([field, value]) => ({
        userId: a.id,
        itemId: old,
        field: field!,
        text: value!,
      })),
    );
    const r = await read(oats);
    expect(r.days.slice(0, 2).map((d) => d.uses)).toMatchObject([
      [{ id: alone, inside: null }],
      [{ id: saved, inside: { id: saved, name: "Porridge" } }],
    ]);
    expect(dayOf(r, TODAY)!.uses).toMatchObject([
      { id: both, inside: { id: both, name: "Colazione" }, blockId },
    ]);
    expect(dayOf(r, on(1))!.fills).toEqual([
      { blockId: old, minute: 1200, part: null, inside: { id: null, name: "Porridge" } },
      {
        blockId,
        minute: null,
        part: "morning",
        inside: { id: null, name: "Colazione" },
      },
    ]);
    // the pasto's own days: the one eaten, and its blocco by itself
    const p = await read(bowl);
    expect(p.days[0]).toMatchObject({ day: on(-1), uses: [{ id: saved, inside: null }] });
    expect(p.repeats).toMatchObject([{ blockId: old, inside: null }]);
  });

  it("each state: twice, never ticked, skipped, fulfilled, in the Cestino, a ricetta's", async () => {
    const dish = await item("recipe", "Torta");
    const way = await item("recipe_way", "Mele", dish);
    await entry(on(-6), "done", { itemId: way });
    await entry(on(-5), "done", { itemId: dish });
    await entry(on(-5), "done", { itemId: dish }, [], 1200);
    await entry(on(-4), "skipped", { itemId: dish });
    const plan = await entry(on(-3), "planned", { itemId: dish });
    const did = await entry(on(-3), "done", { itemId: dish });
    await db
      .insert(s.entryLinks)
      .values({ userId: a.id, fromId: did, toId: plan, relation: "fulfils" });
    await entry(on(-2), "planned", { itemId: dish }, [], null);
    await trashEntry(db, a, await entry(on(-1), "done", { itemId: dish }));
    const r = await read(dish);
    expect(r.days.map((d) => [d.day, d.uses.map((u) => u.status)])).toEqual([
      [on(-6), ["done"]],
      [on(-5), ["done", "done"]],
      [on(-3), ["done"]],
      [on(-2), ["planned"]],
    ]);
    // «confermato»: a day gone and never ticked reads as done
    const confirmed = await read(dish, "open", {
      slackMin: 20,
      pastPlanned: "confirmed",
    });
    expect(confirmed.days.at(-1)!.uses[0]).toMatchObject({
      status: "done",
      minute: null,
    });
    expect((await read(way)).days.map((d) => d.day)).toEqual([on(-6)]);
  });

  it("an esercizio in its session or alone, one running, a percorso walked and run", async () => {
    const [bench, squat] = [
      await item("exercise", "Panca"),
      await item("exercise", "Squat"),
    ];
    const push = await item("routine", "Push");
    const park = await item("route", "Parco");
    const session = async (
      day: IsoDate,
      status: Status,
      of: string | null,
      ids: string[],
    ) => {
      const id = await entry(day, status, { kind: "session", itemId: of });
      const kids: string[] = [];
      for (const itemId of ids)
        kids.push(
          await entry(day, status, { kind: "session_exercise", itemId, parentId: id }),
        );
      return { id, kids };
    };
    const inPush = await session(on(-3), "done", push, [bench, squat]);
    await db
      .update(s.entries)
      .set({ status: "skipped" })
      .where(eq(s.entries.id, inPush.kids[1]!));
    const alone = await session(on(-2), "done", null, [bench]);
    const running = await session(TODAY, "planned", push, [bench]);
    await set(running.kids[0]!);
    const r = await read(bench);
    expect(r.days.map((d) => d.uses[0])).toMatchObject([
      { id: inPush.kids[0], running: false, inside: { id: inPush.id, name: "Push" } },
      { id: alone.id, running: false, inside: null },
      { id: running.kids[0], running: true, status: "planned" },
    ]);
    // left undone in a finished session: not trained that day
    expect((await read(squat)).days).toEqual([]);
    expect((await read(push)).days.map((d) => d.uses[0])).toMatchObject([
      { id: inPush.id, running: false, inside: null },
      { id: running.id, running: true, inside: null },
    ]);
    const walk = await entry(on(-1), "done", { kind: "trip", itemId: park });
    await text(alone.id, "routeId", park);
    expect((await read(park)).days.map((d) => d.uses[0])).toMatchObject([
      { id: alone.id, inside: null },
      { id: walk, inside: null },
    ]);
  });

  it("a session is running as soon as it is begun: how ready one feels, and no set yet", async () => {
    const push = await item("routine", "Push");
    const [ready, still] = [
      await entry(TODAY, "planned", { kind: "session", itemId: push }),
      await entry(on(1), "planned", { kind: "session", itemId: push }),
    ];
    await text(ready, "readiness", "3");
    expect((await read(push)).days.map((d) => d.uses[0])).toMatchObject([
      { id: ready, running: true },
      { id: still, running: false },
    ]);
  });

  it("the pages: ten uses back, seven days on, the first planned one past them, none lost", async () => {
    const oats = await item("food", "Avena");
    // 23 uses, one every three days, the tenth and the eleventh back on one day
    const back = Array.from({ length: 23 }, (_, i) => on(-3 * (i >= 10 ? i : i + 1)));
    for (const day of back) await entry(day, "done", {}, [oats]);
    const far = await entry(on(40), "planned", {}, [oats]);
    await entry(on(50), "planned", {}, [oats]);
    const open = await read(oats);
    expect([open.from, open.to]).toEqual([on(-3 * USES_BACK), on(DAYS_ON)]);
    // the day the page ends on is whole: its two uses, eleven in all
    expect(open.days.flatMap((d) => d.uses)).toHaveLength(USES_BACK + 1);
    expect(open.more).toBe(true);
    expect(open.later).toMatchObject({ day: on(40), uses: [{ id: far }] });

    const seen = [...open.days];
    let page = open;
    while (page.more) {
      page = await read(oats, { before: page.from });
      expect(page.later).toBeNull();
      seen.unshift(...page.days);
    }
    expect(seen.map((d) => d.day)).toEqual([...new Set(back)].sort());
    expect(seen.flatMap((d) => d.uses)).toHaveLength(back.length);

    const next = await read(oats, { after: open.to });
    expect([next.from, next.to]).toEqual([on(DAYS_ON + 1), on(2 * DAYS_ON)]);
    expect(next.days).toEqual([]);
    const month = await read(oats, { from: on(-6), to: on(-1) });
    expect(month.days.map((d) => d.day)).toEqual([on(-6), on(-3)]);
    // never used: today and the seven days on, nothing before
    const none = await read(await item("food", "Riso"));
    expect(none).toEqual({
      ...{ from: TODAY, to: on(DAYS_ON), days: [], more: false },
      ...{ later: null, repeats: [] },
    });
  });

  it("a stopped repeat fills nothing; its row done stays a use", async () => {
    const oats = await item("food", "Avena");
    const id = await createEntry(db, a, {
      kind: "meal",
      day: TODAY,
      status: "done",
      startAt: instantAt(TODAY, 480, clock),
      endAt: null,
      note: "",
      values: [],
      lines: [
        {
          ...{ itemId: oats, productId: null, name: "Avena", quantity: "60", unit: "g" },
          per100: { kcal: "370" },
        },
      ],
    });
    const blockId = await repeat(id, { days: EVERY_DAY, at: { minute: 480 } });
    expect(dayOf(await read(oats), TODAY)).toMatchObject({
      uses: [{ blockId }],
      fills: [],
    });
    await stopRepeat(db, a, { id, today: TODAY, clock, at: NOW });
    const r = await read(oats);
    expect(r.repeats).toEqual([]);
    expect(r.days).toMatchObject([
      { day: TODAY, uses: [{ id, blockId: null }], fills: [], off: [] },
    ]);
  });

  it("another user's: refused by id, and never among one's own (ADR-0057)", async () => {
    const mine = await item("food", "Avena");
    await repeat(await entry(on(-1), "done", {}, [mine]), {
      days: EVERY_DAY,
      at: { minute: 480 },
    });
    const own = await read(mine);
    const me = a;
    a = await user();
    const theirs = await item("food", "Avena");
    await repeat(await entry(on(-2), "done", {}, [theirs]), {
      days: [1],
      at: { minute: 600 },
    });
    expect(
      await readThingDays(db, a, mine, "open", {
        today: TODAY,
        known: { clock, timing: TIMING_DEFAULTS },
      }),
    ).toBeNull();
    const other = await read(theirs);
    expect(other.days.flatMap((d) => d.uses)).toHaveLength(1);
    expect(other.repeats).toMatchObject([{ days: [1] }]);
    expect(await read(mine, "open", TIMING_DEFAULTS, me)).toEqual(own);
  });

  it("one statement for a week, two years, the first open and the days gone", async () => {
    const [oats, bench] = [await item("food", "Avena"), await item("exercise", "Panca")];
    const push = await item("routine", "Push");
    await parts(push, [bench]);
    await repeat(await entry(on(-1), "done", {}, [oats]), {
      days: EVERY_DAY,
      at: { minute: 480 },
    });
    await repeat(await entry(on(-1), "done", { kind: "session", itemId: push }), {
      days: [2, 4],
      at: { minute: 1080 },
    });
    for (let i = 2; i < 60; i++) await entry(on(-7 * i), "done", {}, [oats]);
    const cost = async (page: ThingPage) => {
      const was = statements;
      const r = await read(oats, page);
      return { n: statements - was, days: r.days.length };
    };
    const week = await cost({ from: TODAY, to: on(6) });
    const years = await cost({ from: on(-400), to: on(330) });
    expect(years.days).toBeGreaterThan(week.days + 300);
    expect(years.n).toBe(week.n);
    // all in one, whatever the page (the floors' box-open P1)
    expect(week.n).toBe(1);
    expect((await cost("open")).n).toBe(1);
    expect((await cost({ before: on(-30) })).n).toBe(1);
  });
});
