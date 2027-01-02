/**
 * The door's rows by spec (PAT-114, MOD-56, DT-30, DT-10; change 2026-12-19-read-door, slice 3a):
 * on random voci of two people, each `RowSpec` answers what plain selects of the same tables
 * give, in one statement whatever it asks, and never another person's row; and a running total
 * (steps, BD-40) gives the door one reading a day, as `readNumberFields` reads it.
 */
import Big from "big.js";
import { and, asc, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { counting, createTestDb, createTestUser } from "../db/test-db";
import { addDays, daysOf, type IsoDate } from "../engines/time";
import { readNumberFields } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, type Seeded } from "../verbs/property";
import { ask } from "./door";
import {
  entryRows,
  type AskedRow,
  type EntryRow,
  type RowSpec,
  type SetRow,
} from "./rows";
import { FIRST, SPAN, seedEntries, seedTraining, seedWhole } from "./seed";

const TYPES = ["meal", "intake", "water", "weigh_in", "steps", "sleep", "nap"];
const FIELDS = ["servings", "ml", "weightKg", "waistCm", "steps"];
/** The keys a spec may narrow to (`RowSpec.columns`): `sets`, `itemName`, `fulfilled` are the
 * door's, tested in `door.db.test.ts`. */
const ENTRY_KEYS = [
  "id",
  "kind",
  "day",
  "status",
  "startAt",
  "endAt",
  "confidence",
  "parentId",
  "itemId",
  "values",
  "plain",
  "lines",
] as const;
const LINE_KEYS = ["id", "name", "itemId", "quantity", "unit", "values"] as const;

const SET_KEYS = [
  "position",
  "side",
  "warmup",
  "done",
  "reps",
  "loadKg",
  "rir",
  "durationS",
  "distanceM",
  "inclinePct",
  "startedAt",
  "endedAt",
] as const;

/** The same rows by plain selects, one table at a time, as the old reads did. */
async function plainRows(
  db: Db,
  owner: Owner,
  spec: RowSpec<keyof AskedRow>,
): Promise<EntryRow[]> {
  const f = spec.frame as { from?: IsoDate; to?: IsoDate };
  const only = spec.only ?? {};
  const mine = await db.select().from(s.entries).where(eq(s.entries.userId, owner.id));
  const types = spec.types === "all" ? [...new Set(mine.map((e) => e.kind))] : spec.types;
  const all = await db
    .select()
    .from(s.entries)
    .where(
      and(
        eq(s.entries.userId, owner.id),
        inArray(s.entries.kind, [
          ...types,
          ...(spec.children ?? []),
          ...(spec.also?.types ?? []),
        ]),
      ),
    )
    .orderBy(asc(s.entries.day), asc(s.entries.startAt), asc(s.entries.id));
  const trashed = new Set(mine.filter((e) => e.deletedAt !== null).map((e) => e.id));
  const framed = (e: (typeof all)[number]) =>
    types.includes(e.kind) &&
    (!f.from || e.day >= f.from) &&
    (!f.to || e.day <= f.to) &&
    (!only.status || only.status.includes(e.status)) &&
    (!only.top || e.parentId === null);
  const also = spec.also;
  /** A row of the spec's `also`: its types and states in its own frame (slice 4). */
  const alsoKept = (e: (typeof all)[number]) =>
    !!also &&
    also.types.includes(e.kind) &&
    (!also.frame.from || e.day >= also.frame.from) &&
    (!also.frame.to || e.day <= also.frame.to) &&
    (!also.status || also.status.includes(e.status));
  const byId = new Map(mine.map((e) => [e.id, e]));
  const kept = all.filter(
    (e) =>
      e.deletedAt === null &&
      !(e.parentId && trashed.has(e.parentId)) &&
      (framed(e) ||
        alsoKept(e) ||
        // a child of a row the frame keeps, whatever its own day or status
        ((spec.children ?? []).includes(e.kind) &&
          e.parentId !== null &&
          byId.has(e.parentId) &&
          framed(byId.get(e.parentId)!))),
  );
  const sets = await db
    .select()
    .from(s.trainingSets)
    .where(eq(s.trainingSets.userId, owner.id))
    .orderBy(asc(s.trainingSets.position));
  const setKeys: readonly (keyof SetRow)[] = Array.isArray(spec.sets)
    ? spec.sets
    : SET_KEYS.slice(0, 6);
  const values = await db
    .select()
    .from(s.entryValues)
    .where(eq(s.entryValues.userId, owner.id));
  const lines = await db
    .select()
    .from(s.entryLines)
    .where(eq(s.entryLines.userId, owner.id))
    .orderBy(asc(s.entryLines.position));
  const lineValues = await db
    .select()
    .from(s.entryLineValues)
    .where(eq(s.entryLineValues.userId, owner.id));
  const things = await db
    .select()
    .from(s.catalogValues)
    .where(eq(s.catalogValues.userId, owner.id));
  const links = await db
    .select()
    .from(s.entryLinks)
    .where(eq(s.entryLinks.userId, owner.id));
  const money = await db
    .select()
    .from(s.moneyMovements)
    .where(eq(s.moneyMovements.userId, owner.id));
  /** A row as `readDays` selected it: every column but its owner's. */
  const own = <T extends { userId: string }>({ userId: _u, ...x }: T) => x;
  /** The order `whole` fixes, by code point (the test database's collation). */
  const by =
    <T>(...keys: ((x: T) => string | number)[]) =>
    (a: T, b: T) => {
      for (const k of keys) if (k(a) !== k(b)) return k(a) < k(b) ? -1 : 1;
      return 0;
    };
  const wholeOf = (e: (typeof all)[number]) => ({
    entry: own(e),
    values: values
      .filter((v) => v.entryId === e.id)
      .sort(by((v) => v.field))
      .map(own),
    lines: lines
      .filter((l) => l.entryId === e.id)
      .map((l) => ({
        ...own(l),
        values: lineValues
          .filter((v) => v.lineId === l.id)
          .sort(by((v) => v.field))
          .map(own),
      })),
    sets: sets.filter((x) => x.entryId === e.id).map(own),
    links: links
      .filter((x) => x.fromId === e.id)
      .sort(
        by(
          (x) => x.toId,
          (x) => x.relation,
        ),
      )
      .map(own),
    money: money.filter((x) => x.entryId === e.id).map(own)[0] ?? null,
  });
  const pick = <T extends { field: string }>(
    rows: T[],
    fields: readonly string[],
    of: (r: T) => unknown,
  ) =>
    Object.fromEntries(
      rows.flatMap((r) =>
        fields.includes(r.field) && of(r) != null ? [[r.field, of(r)]] : [],
      ),
    );
  /** `ILIKE`: `%` any letters, case aside (the seed's names are ASCII). */
  const like = (name: string, pattern: string) =>
    new RegExp(
      `^${pattern
        .split("%")
        .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*")}$`,
      "i",
    ).test(name);
  const L = spec.lines;
  const keepLine = (l: (typeof lines)[number]) => !L?.named || like(l.name, L.named);
  const pickKeys = <T extends object>(o: T, keys: readonly string[] | undefined) =>
    keys ? (Object.fromEntries(keys.map((k) => [k, o[k as keyof T]])) as T) : o;
  const full = kept.map((e) => {
    const own = values.filter((v) => v.entryId === e.id);
    return {
      id: e.id,
      kind: e.kind,
      day: e.day,
      status: e.status,
      startAt: e.startAt,
      endAt: e.endAt,
      confidence: e.confidence,
      parentId: e.parentId,
      itemId: e.itemId,
      itemName: null,
      createdAt: e.createdAt,
      parentItemId: e.parentId ? (byId.get(e.parentId)?.itemId ?? null) : null,
      things: pick(
        things.filter((t) => t.itemId === e.itemId && t.text !== null),
        spec.things ?? [],
        (t) => t.text,
      ),
      values: pick(own, spec.fields, (v) => v.num),
      plain: pick(own, spec.plain ?? [], (v) => v.text ?? v.bool),
      lines: !spec.lines
        ? []
        : lines
            .filter((l) => l.entryId === e.id && keepLine(l))
            .map((l) => ({
              id: l.id,
              name: l.name,
              itemId: l.itemId,
              quantity: l.quantity,
              unit: l.unit,
              values: pick(
                lineValues.filter((v) => v.lineId === l.id),
                spec.lines!.fields,
                (v) => v.num,
              ),
            })),
      sets: !spec.sets
        ? []
        : sets
            .filter((x) => x.entryId === e.id)
            .map((x) =>
              Object.fromEntries(
                setKeys.map((k) => [k, (x as Record<string, unknown>)[k] ?? null]),
              ),
            ),
      fulfilled: false,
      whole: wholeOf(e),
    };
  });
  const ASKED_ONLY = ["createdAt", "parentItemId", "things", "whole"];
  return full
    .filter((e) => !L?.needed || e.lines.length > 0)
    .map((e) =>
      pickKeys(
        { ...e, lines: e.lines.map((l) => pickKeys(l, L?.columns)) },
        spec.columns ?? Object.keys(e).filter((k) => !ASKED_ONLY.includes(k)),
      ),
    ) as unknown as EntryRow[];
}

/** Numbers as values, not as their text: the database prints `350.0000` where JS has `350`. */
const exact = (rows: EntryRow[]) =>
  JSON.parse(
    JSON.stringify(rows, (_k, v: unknown) =>
      typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? new Big(v).toString() : v,
    ),
  ) as unknown;

describe("the door's rows by spec (PAT-114, DT-30)", () => {
  let db: Db;
  let sent: ReturnType<typeof counting>;
  let close: () => Promise<void>;
  const people: {
    owner: Owner;
    ids: Set<string>;
  }[] = [];

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-21T11:00:00Z") });
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    sent = counting(t.client);
    for (const [email, n] of [
      ["a@example.invalid", 31],
      ["b@example.invalid", 7],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const ids = await seedEntries(db, owner, seeded(n), 160);
      const training = await seedTraining(db, owner, seeded(n + 1), 90);
      for (const id of training.ids) ids.add(id);
      for (const id of await seedWhole(db, owner, seeded(n + 2))) ids.add(id);
      people.push({ owner, ids });
    }
  }, 120_000);
  afterAll(async () => {
    vi.useRealTimers();
    await close();
  });

  const some = <T>(r: Seeded, xs: readonly T[]) => xs.filter(() => r.next() < 0.4);
  function spec(r: Seeded): RowSpec {
    const from = addDays(FIRST, r.int(-2, SPAN));
    const to = addDays(from, r.int(0, 20));
    return {
      types: [r.pick(TYPES), ...some(r, TYPES)],
      frame: r.pick([{ from, to }, { from }, { to }, {}]),
      fields: some(r, FIELDS),
      plain: some(r, ["role", "label"]),
      ...(r.next() < 0.4
        ? { columns: [r.pick(ENTRY_KEYS), ...some(r, ENTRY_KEYS)] }
        : {}),
      only: {
        ...(r.next() < 0.5
          ? { status: [r.pick(["done", "planned", "skipped"] as const)] }
          : {}),
        ...(r.next() < 0.3 ? { top: true } : {}),
      },
      ...(r.next() < 0.6
        ? {
            lines: {
              fields: some(r, ["kcal", "protein"]),
              ...(r.next() < 0.4 ? { columns: some(r, LINE_KEYS) } : {}),
              ...(r.next() < 0.3
                ? { named: r.pick(["%creatin%", "%riga%", "CREATINA", "riso"]) }
                : {}),
              ...(r.next() < 0.3 ? { needed: true } : {}),
            },
          }
        : {}),
    };
  }

  it("each spec answers the plain selects, in one statement, his rows only", async () => {
    const r = seeded(3);
    for (let i = 0; i < 60; i++) {
      const sp = spec(r);
      for (const [n, { owner, ids }] of people.entries()) {
        sent.n = 0;
        const got = await entryRows(db, owner, sp);
        expect(sent.n, JSON.stringify(sp)).toBe(1);
        expect(got.settings).toBeNull();
        expect(exact(got.entries), JSON.stringify(sp)).toEqual(
          exact(await plainRows(db, owner, sp)),
        );
        const other = people[1 - n]!.ids;
        // a narrowed row may leave its ids out: the ids it carries are his
        const seen = got.entries
          .flatMap((e) => [e.id, ...(e.lines ?? []).map((l) => l.id)])
          .filter((id) => id !== undefined);
        expect(seen.every((id) => ids.has(id) && !other.has(id))).toBe(true);
      }
    }
  });

  it("only top rows asked: no search for a trashed parent; any other row, the search (W-249)", async () => {
    const { owner } = people[0]!;
    const base: RowSpec = { types: ["weigh_in"], frame: {}, fields: [], columns: ["id"] };
    const searches = async (sp: RowSpec) => {
      await entryRows(db, owner, sp);
      return sent.text.includes("p.deleted_at is not null");
    };
    const top = { ...base, only: { top: true } };
    expect(await searches(top)).toBe(false);
    expect(await searches(base)).toBe(true);
    expect(await searches({ ...top, children: ["session_exercise"] })).toBe(true);
    expect(await searches({ ...top, also: { types: ["meal"], frame: {} } })).toBe(true);
  });

  it("a spec with `also` answers the plain selects of both frames, in one statement, his rows only (slice 4)", async () => {
    const r = seeded(4);
    for (let i = 0; i < 60; i++) {
      const base = spec(r);
      const from = addDays(FIRST, r.int(-10, SPAN));
      const sp: RowSpec = {
        ...base,
        also: {
          types: [r.pick(TYPES), ...some(r, TYPES)],
          frame: r.pick([
            { from, to: addDays(from, r.int(0, 12)) },
            { from },
            { to: from },
          ]),
          ...(r.next() < 0.7
            ? { status: [r.pick(["done", "planned", "skipped"] as const)] }
            : {}),
        },
      };
      for (const [n, { owner, ids }] of people.entries()) {
        sent.n = 0;
        const got = await entryRows(db, owner, sp);
        expect(sent.n, JSON.stringify(sp)).toBe(1);
        expect(exact(got.entries), JSON.stringify(sp)).toEqual(
          exact(await plainRows(db, owner, sp)),
        );
        const other = people[1 - n]!.ids;
        const seen = got.entries.map((e) => e.id).filter((id) => id !== undefined);
        expect(seen.every((id) => ids.has(id) && !other.has(id))).toBe(true);
      }
    }
  });

  /** A spec of the training knobs (slice 3c): a session and its exercises, their sets, their
   * things' words, a parent's item, a yes / no. */
  function trainingSpec(r: Seeded): RowSpec<keyof AskedRow> {
    const from = addDays(FIRST, r.int(-2, SPAN));
    const to = addDays(from, r.int(0, 20));
    const top = r.next() < 0.6;
    return {
      types: top ? ["session"] : [r.pick(["session_exercise", "weigh_in", "session"])],
      ...(top && r.next() < 0.7 ? { children: ["session_exercise"] } : {}),
      frame: r.pick([{ from, to }, { from }, { to }, {}]),
      fields: some(r, ["durationMin", "position", "weightKg"]),
      plain: some(r, ["fasted", "afterToilet", "level"]),
      only: {
        ...(r.next() < 0.5
          ? { status: [r.pick(["done", "planned", "skipped"] as const)] }
          : {}),
      },
      ...(r.next() < 0.8
        ? {
            sets: r.pick<RowSpec["sets"]>([
              true,
              [r.pick(SET_KEYS), ...some(r, SET_KEYS)],
            ]),
          }
        : {}),
      things: some(r, ["pattern", "kind", "muscleGroups"]),
      ...(r.next() < 0.6
        ? {
            columns: [
              r.pick(ENTRY_KEYS),
              ...some(r, [
                ...ENTRY_KEYS,
                "sets",
                "createdAt",
                "parentItemId",
                "things",
              ] as const),
            ],
          }
        : {}),
    };
  }

  it("each training spec answers the plain selects, in one statement, his rows only", async () => {
    const r = seeded(5);
    let answered = 0;
    for (let i = 0; i < 60; i++) {
      const sp = trainingSpec(r);
      for (const [n, { owner, ids }] of people.entries()) {
        sent.n = 0;
        const got = await entryRows(db, owner, sp);
        expect(sent.n, JSON.stringify(sp)).toBe(1);
        const want = await plainRows(db, owner, sp);
        expect(exact(got.entries as EntryRow[]), JSON.stringify(sp)).toEqual(exact(want));
        if (want.length > 0) answered += 1;
        const other = people[1 - n]!.ids;
        const seen = got.entries
          .flatMap((e) => [e.id, e.parentId, e.itemId, e.parentItemId])
          .filter((id): id is string => typeof id === "string");
        expect(seen.every((id) => ids.has(id) && !other.has(id))).toBe(true);
      }
    }
    expect(answered).toBeGreaterThan(60);
  });

  // a column read only for some types is the same for those, empty for the others, its type kept
  it("`for`: each part's columns on its own rows only, in one statement, his rows only (Q-602 (a))", async () => {
    const r = seeded(52);
    const spec = {
      types: ["meal", "intake", "weigh_in", "steps", "sleep", "session"],
      children: ["session_exercise"],
      fields: ["servings", "weightKg", "steps", "durationMin"],
      plain: ["fasted", "level"],
      lines: { fields: ["kcal"] },
      sets: ["reps", "loadKg"],
      things: ["pattern"],
      columns: ["id", "kind", "values", "plain", "lines", "sets", "things"],
    } as const;
    const empty = { values: {}, plain: {}, lines: [], sets: [], things: {} };
    const parts = Object.keys(empty) as (keyof typeof empty)[];
    /** The rows that held something in a part, kept and left out: none would prove nothing. */
    const met = Object.fromEntries(
      parts.flatMap((p) => [
        [p, 0],
        [`no ${p}`, 0],
      ]),
    );
    for (let i = 0; i < 30; i++) {
      const from = addDays(FIRST, r.int(-5, SPAN));
      const frame = { from, to: addDays(from, r.int(0, 30)) };
      const of = Object.fromEntries(
        parts.map((p) => [p, some(r, [...spec.types, ...spec.children])]),
      ) as Record<keyof typeof empty, string[]>;
      for (const [n, { owner, ids }] of people.entries()) {
        const { entries: whole } = await entryRows(db, owner, { ...spec, frame });
        sent.n = 0;
        const { entries: got } = await entryRows(db, owner, { ...spec, frame, for: of });
        expect(sent.n).toBe(1);
        const want = whole.map((row) => {
          const own = { ...row };
          for (const p of parts) {
            const his = of[p].includes(row.kind);
            if (Object.keys(row[p]).length > 0) met[his ? p : `no ${p}`]! += 1;
            if (!his) Object.assign(own, { [p]: empty[p] });
          }
          return own;
        });
        expect(got).toEqual(want);
        const other = people[1 - n]!.ids;
        expect(got.every((row) => ids.has(row.id) && !other.has(row.id))).toBe(true);
      }
    }
    for (const [part, n] of Object.entries(met)) expect(n, part).toBeGreaterThan(10);
  });

  it("an entry whole answers every column of the plain selects, in one statement, his rows only", async () => {
    const r = seeded(13);
    let answered = 0;
    const met = { money: 0, links: 0, sets: 0, lineValues: 0 };
    for (let i = 0; i < 60; i++) {
      const from = addDays(FIRST, r.int(-2, SPAN));
      const sp: RowSpec<keyof AskedRow> = {
        types: r.next() < 0.7 ? "all" : [r.pick(TYPES), "session", "session_exercise"],
        frame: r.pick([
          { from, to: addDays(from, r.int(0, 14)) },
          { from },
          { to: from },
        ]),
        fields: [],
        columns: r.pick([["whole"], ["id", "day", "whole"]] as const),
        ...(r.next() < 0.3 ? { only: { status: ["done" as const] } } : {}),
      };
      for (const [n, { owner, ids }] of people.entries()) {
        sent.n = 0;
        const got = await entryRows(db, owner, sp);
        expect(sent.n, JSON.stringify(sp)).toBe(1);
        // key by key: the number texts and the `Date`s as drizzle gives them
        expect(got.entries, JSON.stringify(sp)).toEqual(await plainRows(db, owner, sp));
        const other = people[1 - n]!.ids;
        const wholes = got.entries.map((e) => e.whole);
        const seen = [
          ...wholes.map((w) => w.entry.id),
          ...wholes.flatMap((w) => w.lines.map((l) => l.id)),
          ...wholes.flatMap((w) => w.sets.map((x) => x.entryId)),
          ...wholes.flatMap((w) => w.links.map((x) => x.toId)),
        ];
        expect(seen.every((id) => ids.has(id) && !other.has(id))).toBe(true);
        if (wholes.length > 0) answered += 1;
        met.money += wholes.filter((w) => w.money).length;
        met.links += wholes.flatMap((w) => w.links).length;
        met.sets += wholes.flatMap((w) => w.sets).length;
        met.lineValues += wholes.flatMap((w) => w.lines.flatMap((l) => l.values)).length;
      }
    }
    expect(answered).toBeGreaterThan(60);
    for (const [key, n] of Object.entries(met)) expect(n, key).toBeGreaterThan(0);
  });

  it("a running total gives the door one reading a day, as readNumberFields (BD-40)", async () => {
    const r = seeded(9);
    for (let i = 0; i < 20; i++) {
      const from = addDays(FIRST, r.int(-2, SPAN - 5));
      const to = addDays(from, r.int(0, 15));
      const { owner } = r.pick(people);
      const answer = await ask(db, owner, {
        types: ["steps"],
        fields: ["steps"],
        frame: { from, to },
        per: "day",
        aggregate: { type: "sum" },
      });
      if (!answer.ok) throw new Error(answer.detail);
      const old = (await readNumberFields(db, owner, "steps", ["steps"], from, to))[
        "steps"
      ]!;
      const byDay = new Map(old.map((x) => [x.day, x.n]));
      expect(old.length).toBe(byDay.size);
      const points = answer.measures[0]!.points;
      expect(points.map((p) => p.window.from)).toEqual(daysOf({ from, to }));
      for (const p of points)
        expect(p.done.known ? Number(p.done.value) : null).toEqual(
          byDay.get(p.window.from) ?? null,
        );
    }
  });
});
