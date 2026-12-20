/**
 * The read door alone (PAT-114, MOD-56; change 2026-12-19-read-door, slice 2): on random voci of
 * two people on PGlite — meals with their lines and servings, water, weigh-ins, sessions with
 * exercises and sets, in each state, some in the trash, some planned and fulfilled — what `ask`
 * answers is compared with the days as they are read today (`loadDays`: ten statements, the
 * app's own formulas), and held to its properties: the parts sum to the whole, the done and the
 * previsti are the day with the plan, an unlogged day is unknown, one statement a request,
 * another person's rows never answered.
 */
import Big from "big.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDays, type DayItem } from "../day";
import { addDays, daysOf, instantAt, isoWeek, type IsoDate } from "../engines/time";
import { lineTotals } from "../food/totals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, strayId, type Seeded } from "../verbs/property";
import { ask, type ReadAnswer, type ReadPoint } from "./door";
import { CUTS, PARTS, type ReadFrame, type ReadRequest } from "./request";
import { SET_FIELDS } from "./rows";

const FIRST = "2026-11-01";
const SPAN = 40;
/** The middle of the span: the days before are over, the ones after still to come. */
const NOW = new Date("2026-11-21T11:00:00Z");
const ROME = { timeZone: "Europe/Rome", boundaryMin: 240 };
/** The measures of each set of types the random requests ask. */
const ASKED: [string[], string[]][] = [
  [["meal"], ["kcal", "protein"]],
  [["water"], ["ml"]],
  [
    ["meal", "water"],
    ["kcal", "ml"],
  ],
  [["weigh_in"], ["weightKg"]],
  [["session_exercise"], [...SET_FIELDS, "sets"]],
];

type Made = { ids: Set<string>; sessions: string[] };

/** Random voci of one person over the span; every id made, to tell whose a row is. */
async function seed(db: Db, who: Owner, r: Seeded, count: number): Promise<Made> {
  const ids = new Set<string>();
  const sessions: string[] = [];
  const keep = (id: string) => (ids.add(id), id);
  const thing = async (catalog: string, name: string) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    return keep(row!.id);
  };
  const foods = [await thing("food", "Riso"), await thing("food", "Pollo"), null];
  const exercises = [await thing("exercise", "Panca"), await thing("exercise", "Squat")];
  const number = (max: number) => `${r.int(0, max)}.${r.int(0, 9999)}`;
  const entry = async (
    kind: string,
    day: IsoDate,
    more: Record<string, unknown> = {},
  ) => {
    const start = new Date(`${day}T00:00:00Z`);
    start.setUTCMinutes(r.int(0, 1439));
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind,
        day,
        status: r.pick([
          "done",
          "done",
          "done",
          "planned",
          "planned",
          "skipped",
        ] as const),
        startAt: r.next() < 0.9 ? start : null,
        deletedAt: r.next() < 0.06 ? new Date() : null,
        ...more,
      })
      .returning({ id: s.entries.id, status: s.entries.status });
    return { ...row!, id: keep(row!.id) };
  };
  const value = (entryId: string, field: string, num: string) =>
    db.insert(s.entryValues).values({ userId: who.id, entryId, field, num });
  const meal = async (day: IsoDate, more: Record<string, unknown> = {}) => {
    const e = await entry("meal", day, more);
    if (r.next() < 0.3) await value(e.id, "servings", r.pick(["0.5", "2", "1.25"]));
    for (let position = 0; position < r.int(0, 4); position++) {
      const [line] = await db
        .insert(s.entryLines)
        .values({
          userId: who.id,
          entryId: e.id,
          position,
          itemId: r.pick(foods),
          name: `riga ${position}`,
          quantity: `${r.int(1, 400)}.${r.int(0, 99)}`,
          unit: "g",
        })
        .returning({ id: s.entryLines.id });
      keep(line!.id);
      // some lines carry no protein: left out of its sum
      for (const field of r.next() < 0.7 ? ["kcal", "protein"] : ["kcal"])
        await db
          .insert(s.entryLineValues)
          .values({ userId: who.id, lineId: line!.id, field, num: number(900) });
    }
    return e;
  };
  for (let i = 0; i < count; i++) {
    const day = addDays(FIRST, r.int(0, SPAN - 1));
    const kind = r.pick(["meal", "meal", "water", "weigh_in", "session"]);
    if (kind === "meal") {
      const e = await meal(day);
      // a planned meal another one fulfils: on its day, or not — the day after, from the trash
      if (e.status === "planned" && r.next() < 0.5) {
        const by = await meal(addDays(day, r.pick([0, 1])), {
          status: "done",
          deletedAt: r.next() < 0.3 ? new Date() : null,
        });
        await db.insert(s.entryLinks).values({
          userId: who.id,
          fromId: by.id,
          toId: e.id,
          // a link that only relates folds nothing
          relation: r.pick(["fulfils", "fulfils", "related"] as const),
        });
      }
    } else if (kind === "water")
      await value((await entry(kind, day)).id, "ml", r.pick(["250", "500", "330"]));
    else if (kind === "weigh_in")
      await value((await entry(kind, day)).id, "weightKg", number(99));
    else {
      const session = await entry(kind, day);
      sessions.push(session.id);
      for (let n = 0; n < r.int(1, 3); n++) {
        const child = await entry("session_exercise", day, {
          parentId: session.id,
          itemId: r.pick(exercises),
          status: session.status,
          deletedAt: null,
        });
        await value(child.id, "sets", String(r.int(1, 5)));
        for (let position = 0; position < r.int(0, 6); position++) {
          const row = {
            userId: who.id,
            entryId: child.id,
            reps: r.pick([null, 5, 8, 12]),
            loadKg: r.pick([null, "42.50", "100.00"]),
            warmup: r.next() < 0.2,
            done: r.next() < 0.8,
          };
          // one side at a time: sx then dx at the next position, read as one set (TR-13)
          if (r.next() < 0.3) {
            await db.insert(s.trainingSets).values({ ...row, position, side: "left" });
            position += 1;
            await db.insert(s.trainingSets).values({ ...row, position, side: "right" });
          } else await db.insert(s.trainingSets).values({ ...row, position });
        }
      }
    }
  }
  return { ids, sessions };
}

/** A voce's amount of a field as the app computes it today from `loadDays`' items. */
function amountOf(i: DayItem, field: string): Big | null {
  const found: Big[] = [];
  const own = i.values[field];
  if (typeof own === "string") found.push(new Big(own));
  const servings = i.values["servings"];
  const lines = lineTotals(i.lines, typeof servings === "string" ? servings : null)[
    field
  ];
  if (lines !== undefined) found.push(new Big(lines));
  // `sessionPills` (features/day/boxes.ts): done sets with reps, no warm-up; reps × load
  const work = i.sets.filter((x) => x.done && !x.warmup && x.reps !== null);
  if (i.sets.length > 0 && field === "workingSets") found.push(new Big(work.length));
  if (i.sets.length > 0 && field === "tonnageKg")
    found.push(
      work.reduce((a, x) => a.plus(new Big(x.reps!).times(x.loadKg ?? 0)), new Big(0)),
    );
  return found.length === 0 ? null : found.reduce((a, b) => a.plus(b));
}

const big = (o: ReadPoint["done"]) => (o.known ? new Big(o.value) : null);
const total = (xs: readonly (Big | null)[]) =>
  xs.reduce<Big>((a, x) => a.plus(x ?? 0), new Big(0));
const said = (x: Big | null) => (x === null ? "unknown" : x.toString());
function answered(a: ReadAnswer) {
  if (!a.ok) throw new Error(`refused: ${a.detail}`);
  return a;
}

describe("the read door (PAT-114, MOD-56)", () => {
  let db: Db;
  let plain: Db;
  let statements = 0;
  const closing: (() => Promise<void>)[] = [];
  const people: { owner: Owner; made: Made }[] = [];
  let lone: { owner: Owner; made: Made };

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    // every read through the conditional layer, checked against the plain one (W-183)
    const t = await createTestDb();
    db = t.db as never as Db;
    closing.push(t.close);
    // a plain database whose client counts what is sent to it
    const p = await createTestDb({ reads: "plain" });
    plain = p.db as never as Db;
    closing.push(p.close);
    const query = p.client.query.bind(p.client);
    p.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof p.client.query;

    const person = async (
      on: Db,
      email: string,
      timing: object,
      seedOf: number,
      n: number,
    ) => {
      const owner = ownerFromVerifiedSession(await createTestUser(on as never, email));
      await on.insert(s.settings).values({
        userId: owner.id,
        timezone: ROME.timeZone,
        dayBoundaryMin: ROME.boundaryMin,
        prefs: { timing },
      });
      return { owner, made: await seed(on, owner, seeded(seedOf), n) };
    };
    // a past planned stays planned for the first, reads done for the second (Q-406 (a))
    people.push(await person(db, "a@example.invalid", {}, 114, 110));
    people.push(
      await person(db, "b@example.invalid", { pastPlanned: "confirmed" }, 56, 110),
    );
    lone = await person(plain, "c@example.invalid", {}, 61, 40);
  }, 120_000);
  afterAll(async () => {
    vi.useRealTimers();
    for (const close of closing) await close();
  });

  /** A random request the door takes: a sum or a count, cut and split every way. */
  function request(r: Seeded, made: Made): ReadRequest {
    const [types, fields] = r.pick(ASKED);
    const from = addDays(FIRST, r.int(-2, SPAN));
    const frame: ReadFrame = r.pick<ReadFrame>([
      { from, to: addDays(from, r.int(0, 20)) },
      { day: from },
      { week: from },
      { session: r.pick([...made.sessions, strayId(r)]) },
    ]);
    const count = r.next() < 0.3;
    return {
      types: "session" in frame ? ["session", "session_exercise"] : types,
      fields: count ? [] : fields,
      frame,
      per: r.pick(CUTS),
      aggregate: { type: count ? "count" : "sum" },
      parts: r.pick(PARTS.filter((p) => !count || p !== "line")),
    };
  }

  it("answers each day's done and previsti as the days read today say them, and their sum is the day with the plan (MOD-56, DT-12, DT-10)", async () => {
    const r = seeded(12);
    const known = { done: 0, planned: 0 };
    for (const { owner } of people)
      for (let run = 0; run < 40; run++) {
        const [types, fields] = r.pick(ASKED);
        const from = addDays(FIRST, r.int(-2, SPAN - 1));
        // short frames too, a day or two
        const frame = { from, to: addDays(from, r.int(0, run % 2 ? 16 : 1)) };
        const days = await loadDays(db, owner, frame.from, frame.to);
        const a = answered(
          await ask(db, owner, {
            types,
            fields,
            frame,
            per: "day",
            aggregate: { type: "sum" },
          }),
        );
        const logged: IsoDate[] = [];
        fields.forEach((field, f) =>
          days.forEach((day, d) => {
            const items = [...day.timed, ...day.untimed]
              .flatMap((i) => [i, ...i.children])
              .filter((i) => types.includes(i.kind.key));
            const of = (status: string) => {
              const mine = items.filter((i) => i.status === status);
              return mine.length === 0
                ? null
                : total(mine.map((i) => amountOf(i, field)));
            };
            const point = a.measures[f]!.points[d]!;
            const at = `${types} ${field} ${day.day}`;
            expect(point.window, at).toEqual({ from: day.day, to: day.day });
            expect(said(big(point.done)), `${at} done`).toBe(said(of("done")));
            expect(said(big(point.planned)), `${at} planned`).toBe(said(of("planned")));
            // done + previsti = the day with the plan
            const plan = items.filter((i) => i.status !== "skipped");
            expect(
              total([big(point.done), big(point.planned)]).toString(),
              `${at} with the plan`,
            ).toBe(total(plan.map((i) => amountOf(i, field))).toString());
            if (f === 0 && of("done") !== null) logged.push(day.day);
            if (point.done.known) known.done += 1;
            if (point.planned.known) known.planned += 1;
          }),
        );
        // the coverage: the frame's days with a done voce of the types (MOD-41)
        expect(a.coverage).toEqual({
          have: logged.length,
          of: days.length,
          missing: days.map((d) => d.day).filter((d) => !logged.includes(d)),
        });
      }
    // the random days held both: the comparison was not of unknowns
    expect(known.done).toBeGreaterThan(200);
    expect(known.planned).toBeGreaterThan(50);
  });

  it("each part is its line, its meal, its exercise, its voce on the day, by name (MOD-61, PAT-114)", async () => {
    type Row = { key: string; name: string | null; of: DayItem; amount: Big | null };
    const byKey = (a: { key: string }, b: { key: string }) => a.key.localeCompare(b.key);
    /** The parts the day's items say: each key's done and planned amounts, the skipped out. */
    const told = (rows: Row[]) => {
      const out = new Map<
        string,
        { key: string; name: string | null; done: Big; planned: Big }
      >();
      for (const { key, name, of, amount } of rows) {
        if (of.status === "skipped" || amount === null) continue;
        const part = out.get(key) ?? { key, name, done: new Big(0), planned: new Big(0) };
        part[of.status] = part[of.status].plus(amount);
        out.set(key, part);
      }
      return [...out.values()]
        .map((x) => ({ ...x, done: x.done.toString(), planned: x.planned.toString() }))
        .sort(byKey);
    };
    for (const { owner } of people) {
      const frame = { from: FIRST, to: addDays(FIRST, SPAN - 1) };
      const roots = (await loadDays(db, owner, frame.from, frame.to)).flatMap((d) => [
        ...d.timed,
        ...d.untimed,
      ]);
      const parts = async (types: string[], field: string, by: ReadRequest["parts"]) =>
        [
          ...answered(
            await ask(db, owner, {
              types,
              fields: [field],
              frame,
              per: "frame",
              aggregate: { type: "sum" },
              parts: by,
            }),
          ).measures[0]!.points[0]!.parts!,
        ].sort(byKey);
      const meals = roots.filter((i) => i.kind.key === "meal");
      const servings = (m: DayItem) =>
        (m.values["servings"] as string | undefined) ?? null;
      const lines = meals.flatMap((m) =>
        m.lines.map((l) => ({
          key: l.id,
          name: l.name,
          of: m,
          amount: new Big(lineTotals([l], servings(m))["kcal"]!),
        })),
      );
      expect(lines.length).toBeGreaterThan(20);
      expect(await parts(["meal"], "kcal", "line")).toEqual(told(lines));
      expect(await parts(["meal"], "kcal", "meal")).toEqual(
        told(
          meals.map((m) => ({
            key: m.id,
            name: null,
            of: m,
            amount: amountOf(m, "kcal"),
          })),
        ),
      );
      const done = roots.flatMap((session) =>
        session.children.map((c) => ({ session, c, amount: amountOf(c, "tonnageKg") })),
      );
      expect(done.length).toBeGreaterThan(10);
      expect(await parts(["session_exercise"], "tonnageKg", "exercise")).toEqual(
        told(
          done.map((x) => ({ ...x, key: x.c.item!.id, name: x.c.item!.name, of: x.c })),
        ),
      );
      expect(await parts(["session_exercise"], "tonnageKg", "entry")).toEqual(
        told(done.map((x) => ({ ...x, key: x.session.id, name: null, of: x.c }))),
      );
    }
  });

  it("cut per thing: each ingredient's kcal and the meals that hold it (PAT-114, DT-10)", async () => {
    for (const { owner } of people) {
      const frame = { from: FIRST, to: addDays(FIRST, SPAN - 1) };
      const meals = (await loadDays(db, owner, frame.from, frame.to))
        .flatMap((d) => [...d.timed, ...d.untimed])
        .filter((i) => i.kind.key === "meal" && i.status !== "skipped");
      const things = [
        ...new Set(meals.flatMap((m) => m.lines.flatMap((l) => l.itemId ?? []))),
      ];
      expect(things).toHaveLength(2);
      const of = async (more: Partial<ReadRequest>) =>
        Object.fromEntries(
          answered(
            await ask(db, owner, {
              types: ["meal"],
              fields: ["kcal"],
              frame,
              per: "thing",
              aggregate: { type: "sum" },
              ...more,
            }),
          ).measures[0]!.points.map((p) => [p.thing!.id, said(big(p.done))]),
        );
      const eaten = meals.filter((m) => m.status === "done");
      const servings = (m: DayItem) =>
        (m.values["servings"] as string | undefined) ?? null;
      expect(await of({})).toEqual(
        Object.fromEntries(
          things.map((id) => [
            id,
            total(
              eaten.flatMap((m) =>
                m.lines
                  .filter((l) => l.itemId === id)
                  .map((l) => new Big(lineTotals([l], servings(m))["kcal"]!)),
              ),
            ).toString(),
          ]),
        ),
      );
      expect(await of({ fields: [], aggregate: { type: "count" } })).toEqual(
        Object.fromEntries(
          things.map((id) => [
            id,
            String(eaten.filter((m) => m.lines.some((l) => l.itemId === id)).length),
          ]),
        ),
      );
      // a meal that holds a thing in two lines is one meal of it, in the parts too
      expect(
        eaten.some((m) => m.lines.filter((l) => l.itemId === things[0]).length > 1),
      ).toBe(true);
      const counted = answered(
        await ask(db, owner, {
          types: ["meal"],
          fields: [],
          frame,
          per: "thing",
          aggregate: { type: "count" },
          parts: "meal",
        }),
      ).measures[0]!.points;
      for (const p of counted)
        expect(total(p.parts!.map((x) => new Big(x.done))).toString()).toBe(
          said(big(p.done)),
        );
    }
  });

  it("a weigh-in's mean is the engine's, exact (DT-10, DT-12)", async () => {
    const { owner } = people[0]!;
    const frame = { from: FIRST, to: addDays(FIRST, SPAN - 1) };
    const days = await loadDays(db, owner, frame.from, frame.to);
    const kg = days
      .flatMap((d) => [...d.timed, ...d.untimed])
      .filter((i) => i.kind.key === "weigh_in" && i.status === "done")
      .map((i) => new Big(i.values["weightKg"] as string));
    expect(kg.length).toBeGreaterThan(3);
    const a = answered(
      await ask(db, owner, {
        types: ["weigh_in"],
        fields: ["weightKg"],
        frame,
        per: "frame",
        aggregate: { type: "mean" },
      }),
    );
    expect(said(big(a.measures[0]!.points[0]!.done))).toBe(
      said(total(kg).div(kg.length)),
    );
  });

  it("the parts sum to the whole exactly, the days to the frame, and no row is another person's (PAT-114, MOD-61, DT-10, DT-30)", async () => {
    const r = seeded(61);
    let parts = 0;
    for (const [i, { owner, made }] of people.entries()) {
      const theirs = people[1 - i]!.made.ids;
      for (let run = 0; run < 60; run++) {
        const req = request(r, made);
        const a = answered(await ask(db, owner, req));
        for (const m of a.measures) {
          for (const p of m.points) {
            const at = JSON.stringify([req, m.field, p.window, p.thing, p.hour]);
            expect(p.parts, at).toBeDefined();
            parts += p.parts!.length;
            for (const status of ["done", "planned"] as const)
              expect(total(p.parts!.map((x) => new Big(x[status]))).toString(), at).toBe(
                total([big(p[status])]).toString(),
              );
            for (const x of [...p.parts!.map((x) => x.key), p.thing?.id ?? ""])
              expect(theirs.has(x), at).toBe(false);
          }
          // a sum cut by days, weeks or months is the frame's (totals = parts)
          if (!["day", "week", "month"].includes(req.per) || req.aggregate.type !== "sum")
            continue;
          const whole = answered(await ask(db, owner, { ...req, per: "frame" }));
          const frame = whole.measures.find((x) => x.field === m.field)!.points;
          for (const status of ["done", "planned"] as const)
            expect(total(m.points.map((p) => big(p[status]))).toString()).toBe(
              total(frame.map((p) => big(p[status]))).toString(),
            );
        }
      }
    }
    expect(parts).toBeGreaterThan(200);
  });

  it("another person's session is never answered (DT-30)", async () => {
    const [a, b] = people;
    for (const session of b!.made.sessions) {
      const mine = answered(
        await ask(db, a!.owner, {
          types: ["session", "session_exercise"],
          fields: [],
          frame: { session },
          per: "frame",
          aggregate: { type: "count" },
        }),
      );
      expect(mine.measures[0]!.points).toEqual([]);
      expect(mine.coverage).toEqual({ have: 0, of: 0, missing: [] });
    }
  });

  it("a day with no voce of the type is unknown, a logged day without the thing is 0 (DT-03)", async () => {
    const { owner } = people[0]!;
    const [dry, wet, bare] = ["2027-03-01", "2027-03-02", "2027-03-03"] as const;
    const logged = async (kind: string, day: IsoDate, minute: number) => {
      const [row] = await db
        .insert(s.entries)
        .values({
          userId: owner.id,
          kind,
          day,
          status: "done",
          startAt: instantAt(day, minute, ROME),
        })
        .returning({ id: s.entries.id });
      return row!.id;
    };
    // a meal and no water on the first day; a glass at 10:00 on the second; nothing on the third
    const meal = await logged("meal", dry, 13 * 60);
    const water = await logged("water", wet, 10 * 60);
    await db
      .insert(s.entryValues)
      .values({ userId: owner.id, entryId: water, field: "ml", num: "250" });
    const of = async (more: Partial<ReadRequest>) =>
      answered(
        await ask(db, owner, {
          types: ["water"],
          fields: ["ml"],
          frame: { from: dry, to: bare },
          per: "day",
          aggregate: { type: "sum" },
          ...more,
        }),
      ).measures[0]!.points;
    expect((await of({})).map((p) => said(big(p.done)))).toEqual([
      "unknown",
      "250",
      "unknown",
    ]);
    // the day he drank: 250 ml in its hour, 0 in every other; the others: unknown in all 24
    const hours = await of({ frame: { day: wet }, per: "hour" });
    expect(hours.map((p) => said(big(p.done)))).toEqual(
      Array.from({ length: 24 }, (_, h) => (h === 10 ? "250" : "0")),
    );
    for (const day of [dry, bare])
      expect(
        (await of({ frame: { day }, per: "hour" })).every((p) => !p.done.known),
      ).toBe(true);
    // a meal with no line: a logged day, 0 kcal; and one voce counted
    const kcal = await of({ types: ["meal"], fields: ["kcal"], frame: { day: dry } });
    expect(kcal.map((p) => said(big(p.done)))).toEqual(["0"]);
    const count = await of({
      types: ["meal"],
      fields: [],
      frame: { day: dry },
      aggregate: { type: "count" },
      parts: "meal",
    });
    expect(count[0]).toMatchObject({
      done: { known: true, value: "1" },
      planned: { known: false },
      parts: [{ key: meal, name: null, done: "1", planned: "0" }],
    });
  });

  it("one statement a request, counted on the client (PAT-114)", async () => {
    const r = seeded(1);
    const frames: ReadFrame[] = [
      { from: FIRST, to: addDays(FIRST, SPAN - 1) },
      { day: addDays(FIRST, 3) },
      isoWeek(addDays(FIRST, 9)),
      { session: lone.made.sessions[0]! },
    ];
    let known = 0;
    for (let run = 0; run < 40; run++) {
      const req = { ...request(r, lone.made), frame: frames[run % frames.length]! };
      statements = 0;
      const a = answered(await ask(plain, lone.owner, req));
      expect(statements, JSON.stringify(req)).toBe(1);
      known += a.measures.flatMap((m) => m.points).filter((p) => p.done.known).length;
    }
    // the requests found his rows: the one statement is not an empty one
    expect(known).toBeGreaterThan(40);
    expect(daysOf(frames[0] as { from: IsoDate; to: IsoDate })).toHaveLength(SPAN);
  });

  it("a request that does not hold is refused invalid, and nothing is read (PAT-114, PAT-24)", async () => {
    const good = {
      types: ["meal"],
      fields: ["kcal"],
      frame: { day: FIRST },
      per: "day",
      aggregate: { type: "sum" },
    };
    const bad: unknown[] = [
      null,
      {},
      { ...good, types: [] },
      { ...good, types: ["meal'; drop table entries; --"] },
      { ...good, fields: ["kcal per 100"] },
      { ...good, frame: { day: "2026-02-30" } },
      { ...good, frame: { from: "2026-11-02", to: "2026-11-01" } },
      { ...good, frame: { session: "x" } },
      { ...good, frame: { day: FIRST, week: FIRST } },
      { ...good, per: "year" },
      { ...good, aggregate: { type: "median" } },
      { ...good, aggregate: { type: "share" } },
      { ...good, fields: [] },
      { ...good, aggregate: { type: "count" } },
      { ...good, aggregate: { type: "mean" }, parts: "line" },
      { ...good, fields: [], aggregate: { type: "count" }, parts: "line" },
      { ...good, owner: "someone" },
    ];
    statements = 0;
    for (const request of bad)
      expect(
        await ask(plain, lone.owner, request),
        JSON.stringify(request),
      ).toMatchObject({ ok: false, refused: "invalid" });
    expect(statements).toBe(0);
    expect(await ask(plain, lone.owner, good)).toMatchObject({ ok: true });
  });
});
