import { deflateRawSync, inflateRawSync } from "node:zlib";
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act, actVerb, undo, type ActVerb } from "./index";
import type { Verb } from "./door";
import { ownerTables, seeded, strayId, undoLoop, type Seeded } from "./property";
import { openUndo, recorded, revertSealed, sealUndo } from "./undo";
import { revert } from "./writer";

// PAT-24, PAT-21, Q-544 (a) (task 6b-2 of change 2026-12-15-write-door): `act` is one verb of
// the door, its «Annulla» the rows it wrote. Every action on 60 seeded inputs over a person's
// catalog and days (foods with a brand and a pack, a meal held by another, an archived food,
// exercises and a routine, a route, a tracker, a meal and a session logged, one in the trash),
// types, ids of the other person's and of nothing among them: do then `revert` = every
// `V2_TABLES` table as before; refused or thrown = nothing written; the command parsed again
// from its JSON is the same input; the other person untouched. Then the sealed token: it reverts
// for its owner only, a forged or another person's token is refused, a later write refuses it.

const VERBS: ActVerb[] = [
  "create",
  "startFrom",
  "edit",
  "merge",
  "archive",
  "restore",
  "delete",
  "trash",
  "saveAs",
];
const TYPES = [
  "food",
  "product",
  "format",
  "recipe",
  "intake_item",
  "exercise",
  "routine",
  "route",
  "tracker",
  "meal",
  "session",
  "nope",
];
const KEY = "test-undo-key";

type Pool = {
  items: { id: string; catalog: string }[];
  entries: { id: string; kind: string }[];
  kinds: string[];
  /** Archived or in the trash: what «Ripristina» is for. */
  gone: { type: string; id: string }[];
  /** Meals another meal is made of: archived or deleted, it lets them go. */
  parents: string[];
  theirs: string[];
};

/** A thing to act on, and its type: mostly one of his, of its own type; now and then any. */
function target(r: Seeded, p: Pool, verb: ActVerb): { type: string; id: string | null } {
  if (r.next() < 0.06) return { type: r.pick(TYPES), id: r.pick(p.theirs) };
  if (r.next() < 0.04) return { type: r.pick(TYPES), id: strayId(r) };
  if (verb === "saveAs") {
    const e = r.pick(p.entries);
    return {
      type: e.kind === "meal" ? "recipe" : r.pick(["routine", "recipe"]),
      id: e.id,
    };
  }
  // the things whose loss the action can make, half the time (W-235)
  if (verb === "restore" && p.gone.length && r.next() < 0.5) return r.pick(p.gone);
  if ((verb === "archive" || verb === "delete") && p.parents.length && r.next() < 0.5)
    return { type: "recipe", id: r.pick(p.parents) };
  const pick = r.next();
  if (pick < (verb === "trash" ? 0.85 : 0.15)) {
    const e = r.pick(p.entries);
    return { type: r.next() < 0.9 ? e.kind : "food", id: e.id };
  }
  if (pick < 0.27) return { type: "tracker", id: r.pick(p.kinds) };
  const i = r.pick(p.items);
  return {
    type: r.next() < 0.9 ? i.catalog : r.pick(TYPES),
    id: verb === "create" ? null : i.id,
  };
}

function payload(
  r: Seeded,
  p: Pool,
  verb: ActVerb,
  type: string,
  id: string | null = null,
): unknown {
  const name = () =>
    r.pick([
      "Riso",
      "riso",
      "Panca",
      "Nuovo " + r.int(1, 999),
      "",
      "x".repeat(r.int(1, 3)),
    ]);
  switch (verb) {
    case "create":
      return {
        name: r.next() < 0.7 ? "Nuovo " + r.int(1, 99_999) : name(),
        values:
          type === "route" && r.next() < 0.9
            ? { mode: r.pick(["walk", "plane"]) }
            : r.pick([{}, {}, { kcal: r.pick([120, 9999]), protein: 3 }, { dose: 2 }]),
        ...(r.next() < 0.3 ? { parentId: r.pick(p.items).id } : {}),
      };
    case "startFrom":
    case "saveAs":
      return { name: name() };
    case "edit":
      return {
        ...(r.next() < 0.5 ? { name: name() } : {}),
        values: r.pick([{}, { kcal: r.int(0, 900) }, { kcal: null }, { mode: "bike" }]),
      };
    case "merge": {
      const same = p.items.filter((i) => i.catalog === type && i.id !== id);
      return { into: r.pick(same.length && r.next() < 0.9 ? same : p.items).id };
    }
    default:
      return {};
  }
}

describe("act through the door, «Annulla» = revert (PAT-24, PAT-21, Q-544 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let pool: Pool;
  const tables = (o: Owner) => ownerTables(db, o);

  async function seed(o: Owner) {
    const item = async (
      catalog: string,
      name: string,
      parentId: string | null = null,
      gone: { archivedAt?: Date; deletedAt?: Date } = {},
    ) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({ userId: o.id, catalog, name, parentId, ...gone })
        .returning({ id: s.catalogItems.id });
      return row!.id;
    };
    const archivedAt = new Date("2026-12-01T10:00:00Z");
    const rice = await item("food", "Riso");
    const milk = await item("food", "Latte");
    await item("food", "Vecchio", null, { archivedAt });
    const brand = await item("product", "Scotti", rice);
    await item("format", "1 kg", brand);
    await db.insert(s.catalogValues).values([
      { userId: o.id, itemId: rice, field: "kcal", num: "350", source: "usda" },
      { userId: o.id, itemId: milk, field: "kcal", num: "64" },
      { userId: o.id, itemId: milk, field: "intake", bool: true },
    ]);
    const base = await item("recipe", "Porridge");
    const child = await item("recipe", "Porridge grande");
    await db.insert(s.catalogParts).values([
      { userId: o.id, itemId: base, position: 0, partItemId: rice, quantity: "50" },
      { userId: o.id, itemId: base, position: 1, partItemId: milk, quantity: "200" },
      { userId: o.id, itemId: child, position: 0, partItemId: base, quantity: "1" },
    ]);
    const bench = await item("exercise", "Panca");
    await item("exercise", "Squat");
    await item("exercise", "Stacco", null, { archivedAt });
    await item("recipe", "Vecchia torta", null, { deletedAt: archivedAt });
    const push = await item("routine", "Push");
    await db
      .insert(s.catalogParts)
      .values({ userId: o.id, itemId: push, position: 0, partItemId: bench });
    const route = await item("route", "Casa");
    await db
      .insert(s.catalogValues)
      .values({ userId: o.id, itemId: route, field: "mode", text: "walk" });
    await db.insert(s.kinds).values({
      userId: o.id,
      key: "mal_di_testa",
      name: "Mal di testa",
      domain: "mind",
      shape: "instant",
      definition: { family: "mind", fields: [] },
    });
    await db.insert(s.kinds).values({
      userId: o.id,
      key: "umore",
      name: "Umore",
      domain: "mind",
      shape: "instant",
      definition: { family: "mind", fields: [] },
      archivedAt,
    });
    const entry = async (kind: string, extra: Partial<typeof s.entries.$inferInsert>) => {
      const [row] = await db
        .insert(s.entries)
        .values({
          userId: o.id,
          kind,
          day: "2026-12-15",
          status: "done",
          source: "typed",
          ...extra,
        })
        .returning({ id: s.entries.id });
      return row!.id;
    };
    const meal = await entry("meal", {});
    await db.insert(s.entryLines).values({
      userId: o.id,
      entryId: meal,
      position: 0,
      itemId: rice,
      name: "Riso",
      quantity: "80",
      unit: "g",
    });
    const session = await entry("session", { itemId: push });
    await entry("session_exercise", { parentId: session, itemId: bench });
    await entry("meal", { deletedAt: new Date("2026-12-14T10:00:00Z") });
  }

  async function poolOf(o: Owner) {
    const mine = eq(s.catalogItems.userId, o.id);
    // each in a fixed order, so a seed picks the same rows on every run (`test-catalog.ts`)
    const byAge = [asc(s.catalogItems.createdAt), asc(s.catalogItems.name)];
    const items = await db
      .select()
      .from(s.catalogItems)
      .where(mine)
      .orderBy(...byAge);
    const entries = await db
      .select()
      .from(s.entries)
      .where(eq(s.entries.userId, o.id))
      .orderBy(asc(s.entries.createdAt), asc(s.entries.kind));
    const kinds = await db
      .select()
      .from(s.kinds)
      .where(eq(s.kinds.userId, o.id))
      .orderBy(asc(s.kinds.createdAt), asc(s.kinds.key));
    const held = await db
      .select({ id: s.catalogParts.partItemId })
      .from(s.catalogParts)
      .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogParts.partItemId))
      .where(and(mine, eq(s.catalogItems.catalog, "recipe")))
      .orderBy(...byAge);
    return {
      items: items.map(({ id, catalog }) => ({ id, catalog })),
      entries: entries.map(({ id, kind }) => ({ id, kind })),
      kinds: kinds.map((k) => k.id),
      gone: [
        ...items
          .filter((i) => i.archivedAt || i.deletedAt)
          .map((i) => ({ type: i.catalog, id: i.id })),
        ...entries.filter((e) => e.deletedAt).map((e) => ({ type: e.kind, id: e.id })),
        ...kinds.filter((k) => k.archivedAt).map((k) => ({ type: "tracker", id: k.id })),
      ],
      parents: held.map((h) => h.id),
    };
  }

  async function reseed() {
    for (const t of [
      s.entryLines,
      s.entries,
      s.catalogParts,
      s.catalogValues,
      s.kinds,
    ] as const)
      await db.delete(t).where(eq(t.userId, a.id));
    await db.delete(s.catalogItems).where(eq(s.catalogItems.userId, a.id));
    await seed(a);
    Object.assign(pool, await poolOf(a));
  }

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    await seed(b);
    await seed(a);
    const theirs = await poolOf(b);
    pool = {
      ...(await poolOf(a)),
      theirs: [...theirs.items, ...theirs.entries].map((x) => x.id),
    };
  });
  afterAll(() => close());

  const wrote: Record<string, number> = {};
  afterAll(() => console.log("act, runs that wrote of 60:", JSON.stringify(wrote)));

  it.each(VERBS)("%s: do then undo leaves every table as it was", async (verb) => {
    await reseed();
    const r = seeded(verb.length * 7919 + verb.charCodeAt(1));
    wrote[verb] = await undoLoop(
      { db, a, b },
      [actVerb as Verb<unknown, unknown>],
      actVerb as Verb<unknown, unknown>,
      r,
      () => {
        const t = target(r, pool, verb);
        return {
          verb,
          ...t,
          payload: payload(r, pool, verb, t.type, t.id),
          at: new Date(),
        };
      },
      {
        as: `act ${verb}`,
        keep: async () => {
          const v = r.pick(VERBS);
          const t = target(r, pool, v);
          await act(db, a, v, t.type, t.id, payload(r, pool, v, t.type) as never);
          Object.assign(pool, await poolOf(a));
        },
      },
    );
  });

  it("act answers its changes as its undo, «Unisci» too; undo reverts them", async () => {
    await reseed();
    const before = await tables(a);
    const made = await act(db, a, "create", "route", null, {
      name: "Lavoro",
      values: { mode: "bike" },
    });
    if (!made.ok || !made.undo) throw new Error("not made");
    expect(made.undo.map((c) => c.table)).toContain("catalog_items");
    expect(await undo(db, a, made.undo)).toMatchObject({ ok: true, id: made.id });
    expect(await tables(a)).toEqual(before);
    const [rice, milk] = pool.items.filter((i) => i.catalog === "food");
    const merged = await act(db, a, "merge", "food", milk!.id, { into: rice!.id });
    if (!merged.ok || !merged.undo) throw new Error("not merged");
    expect(await undo(db, a, merged.undo)).toMatchObject({ ok: true });
    expect(await tables(a)).toEqual(before);
  });

  it("a refusal after a write writes nothing (one transaction)", async () => {
    await reseed();
    const before = await tables(a);
    // a food in a meal: «Elimina» refused, nothing let go
    const rice = pool.items.find((i) => i.catalog === "food")!;
    expect(await act(db, a, "delete", "food", rice.id, {})).toMatchObject({
      ok: false,
      refused: "in_use",
    });
    expect(await tables(a)).toEqual(before);
  });

  it("the sealed undo: his own reverts; forged, another person's or overtaken is refused", async () => {
    await reseed();
    const before = await tables(a);
    const others = await tables(b);
    const route = pool.items.find((i) => i.catalog === "route")!;
    const edit = () =>
      recorded(() =>
        act(db, a, "edit", "route", route.id, { name: "Casa " + Math.random() }),
      );
    const { changes } = await edit();
    const token = sealUndo(a, changes, KEY)!;
    expect(sealUndo(a, [], KEY)).toBeNull();
    // the rows read back as the Writer read them
    expect(JSON.stringify(openUndo(a, token, KEY))).toBe(JSON.stringify(changes));
    // another person, another key, a changed body: refused, nothing written
    expect(await revertSealed(db, b, token, KEY)).toEqual({
      ok: false,
      refused: "invalid",
    });
    expect(await revertSealed(db, a, token, "other")).toEqual({
      ok: false,
      refused: "invalid",
    });
    const [body, mac] = token.split(".");
    const said = inflateRawSync(Buffer.from(body!, "base64url")).toString();
    expect(said).toContain(a.id);
    const forged = deflateRawSync(said.replace(a.id, b.id)).toString("base64url");
    expect(await revertSealed(db, b, forged + "." + mac, KEY)).toEqual({
      ok: false,
      refused: "invalid",
    });
    expect(await revertSealed(db, a, 42, KEY)).toEqual({ ok: false, refused: "invalid" });
    // his own: put back
    expect(await revertSealed(db, a, token, KEY)).toEqual({ ok: true });
    expect(await tables(a)).toEqual(before);
    // a later write: refused, the later write kept
    const first = await edit();
    const later = await edit();
    const after = await tables(a);
    expect(await revertSealed(db, a, sealUndo(a, first.changes, KEY), KEY)).toEqual({
      ok: false,
      refused: "changed",
    });
    expect(await tables(a)).toEqual(after);
    expect(await revertSealed(db, a, sealUndo(a, later.changes, KEY), KEY)).toEqual({
      ok: true,
    });
    // another person's changes, unsealed, through `revert` as b: refused or thrown, none written
    const mine = await tables(a);
    expect(await revert(db, b, first.changes)).toEqual({ ok: false, refused: "changed" });
    expect(await revert(db, b, later.changes)).toEqual({ ok: false, refused: "changed" });
    expect(await tables(b)).toEqual(others);
    expect(await tables(a)).toEqual(mine);
  });
});
