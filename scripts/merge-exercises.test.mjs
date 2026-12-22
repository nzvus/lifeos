// W-213, Q-633 (a): the twin esercizi merged, on made-up rows: the dry run writes nothing, each
// condition stops it, a second run does nothing, the undo gives every row back.
import fs from "node:fs";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as s from "../packages/core/src/db/schema";
import { createTestDb, createTestUser } from "../packages/core/src/db/test-db.ts";
import { ownerFromVerifiedSession } from "../packages/core/src/identity/owner.ts";
import {
  asSeen,
  ownerOfPairs,
  PAIRS,
  planMerges,
  planPublic,
  planText,
  totals,
  undoMerge,
  writeMerges,
} from "./merge-exercises-pairs.ts";

const PRESS = { gone: "Spinta finta", keep: "Made-up press" };
const ROW = { gone: "Remata finta", keep: "Made-up row" };
const BOTH = [PRESS, ROW];
const TABLES = [
  "catalog_items",
  "catalog_values",
  "catalog_parts",
  "entries",
  "training_sets",
];

let db, close, owner, ids;

const item = async (name, more = {}, on = owner) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: on.id, catalog: "exercise", name, ...more })
    .returning({ id: s.catalogItems.id });
  return r.id;
};
const logged = (itemId, more = {}) =>
  db.insert(s.entries).values({
    userId: owner.id,
    kind: "session_exercise",
    day: "2026-10-20",
    status: "done",
    itemId,
    ...more,
  });
const part = (itemId, partItemId, position = 0) =>
  db.insert(s.catalogParts).values({ userId: owner.id, itemId, position, partItemId });
/** Every row of the tables a merge could touch, and (`changes`) of the list of changes. */
const rows = async (tables = [...TABLES, "changes"]) =>
  Object.fromEntries(
    await Promise.all(
      tables.map(async (t) => {
        const r = await db.execute(
          sql`select to_jsonb(x)::text as j from ${sql.identifier(t)} x order by 1`,
        );
        return [t, r.rows.map((x) => x.j)];
      }),
    ),
  );
/** The run stops for this reason, and neither the plan nor a forced write leaves a trace. */
const stopsWith = async (why) => {
  const was = await rows();
  const plan = await planMerges(db, owner, BOTH);
  expect(plan.stops.join("\n")).toMatch(why);
  expect(planText(plan)).toMatch(why);
  await expect(writeMerges(db, owner, plan)).rejects.toThrow(why);
  expect(await rows()).toEqual(was);
};

beforeEach(async () => {
  const t = await createTestDb();
  ({ db, close } = t);
  owner = ownerFromVerifiedSession(await createTestUser(db, "a@example.test"));
  ids = {};
  for (const p of BOTH) {
    ids[p.gone] = await item(p.gone);
    ids[p.keep] = await item(p.keep);
  }
  ids.scheda = await item("Scheda finta", { catalog: "routine" });
  await part(ids.scheda, ids[PRESS.gone]);
  await db.insert(s.catalogValues).values(
    [
      [ids[PRESS.gone], "notes", "Come: piano."],
      [ids[PRESS.gone], "equipment", "macchina"],
      [ids[PRESS.keep], "equipment", "machine"],
    ].map(([itemId, field, text]) => ({ userId: owner.id, itemId, field, text })),
  );
  await logged(ids[PRESS.keep]);
});
afterEach(() => close());

describe("merge-exercises (W-213, Q-633 (a))", () => {
  it("holds 12 pairs, no name twice", () => {
    expect(PAIRS).toHaveLength(12);
    const names = PAIRS.flatMap((p) => [p.gone, p.keep].map((n) => n.toLowerCase()));
    expect(new Set(names).size).toBe(24);
  });

  it("the dry run says what would change and writes nothing", async () => {
    const was = await rows();
    const plan = await planMerges(db, owner, BOTH);
    expect(plan.stops).toEqual([]);
    expect(plan.plans[0]).toMatchObject({
      moves: { entries: 0, lines: 0, plans: 0 },
      keepSessions: 1,
      holders: [{ name: "Scheda finta", state: "live", timesDone: 0, places: 1 }],
      taken: ["notes"],
      own: ["equipment"],
    });
    expect(planText(plan)).toContain(
      "2 to merge, 0 merged already; 0 entries moved, 1 place in 1 schede changed",
    );
    expect(await rows()).toEqual(was);
  });

  it("merges, skips what is merged on a second run, and the undo gives every row back", async () => {
    const was = await rows(TABLES);
    const plan = await planMerges(db, owner, BOTH);
    expect(await writeMerges(db, owner, plan)).toBe(2);

    const [held] = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, ids.scheda));
    expect(held.partItemId).toBe(ids[PRESS.keep]);
    const [gone] = await db
      .select()
      .from(s.catalogItems)
      .where(eq(s.catalogItems.id, ids[PRESS.gone]));
    expect([gone.archivedAt !== null, gone.deletedAt]).toEqual([true, null]);
    // what the dry run said would be taken is what came
    const kept = await db
      .select({ field: s.catalogValues.field })
      .from(s.catalogValues)
      .where(eq(s.catalogValues.itemId, ids[PRESS.keep]));
    expect(kept.map((v) => v.field).sort()).toEqual(
      ["aliases", "equipment", ...plan.plans[0].taken].sort(),
    );

    const merged = await rows();
    const second = await planMerges(db, owner, BOTH);
    expect(second.stops).toEqual([]);
    expect(planText(second)).toContain("merged already, skipped");
    expect(await writeMerges(db, owner, second)).toBe(0);
    expect(await undoMerge(db, owner, PRESS, false)).toBe("would undo");
    expect(await rows()).toEqual(merged);

    expect(await undoMerge(db, owner, PRESS, true)).toBe("undone");
    expect(await undoMerge(db, owner, PRESS, true)).toBe("not merged");
    expect(await undoMerge(db, owner, ROW, true)).toBe("undone");
    expect(await rows(TABLES)).toEqual(was);
  });

  it("the undo is refused when a row was written since", async () => {
    await writeMerges(db, owner, await planMerges(db, owner, BOTH));
    await db
      .update(s.catalogValues)
      .set({ text: "Le mie note." })
      .where(
        and(
          eq(s.catalogValues.itemId, ids[PRESS.keep]),
          eq(s.catalogValues.field, "notes"),
        ),
      );
    const was = await rows();
    expect(await undoMerge(db, owner, PRESS, true)).toBe("changed since");
    expect(await rows()).toEqual(was);
  });

  it("stops on a name that is missing, another account's not counted", async () => {
    await db.delete(s.catalogItems).where(eq(s.catalogItems.id, ids[ROW.keep]));
    const other = ownerFromVerifiedSession(await createTestUser(db, "b@example.test"));
    await item(ROW.keep, {}, other);
    await stopsWith(/«Made-up row»: no esercizio with that name/);
  });

  it("stops on two esercizi with that name", async () => {
    await item("spinta FINTA", { parentId: ids[ROW.keep] });
    await stopsWith(/«Spinta finta»: 2 esercizi with that name/);
  });

  it.each([
    ["done", {}],
    ["planned", { status: "planned" }],
    ["in the trash", { deletedAt: new Date() }],
  ])("stops on a copy with an entry %s", async (_, more) => {
    await logged(ids[PRESS.gone], more);
    await stopsWith(/«Spinta finta»: not «never done» any more, 1 in the diary/);
  });

  it("a copy used after the plan is caught inside the write", async () => {
    const plan = await planMerges(db, owner, BOTH);
    expect(plan.stops).toEqual([]);
    await logged(ids[PRESS.gone]);
    const was = await rows();
    await expect(writeMerges(db, owner, plan)).rejects.toThrow(/never done/);
    expect(await rows()).toEqual(was);
  });

  it("stops on a scheda that would hold one esercizio twice", async () => {
    await part(ids.scheda, ids[PRESS.keep], 1);
    await stopsWith(/«Scheda finta»: it would hold «Made-up press» twice/);
  });

  it.each([
    ["gone", /«Spinta finta»: archived, and not by a merge/],
    ["keep", /«Made-up press»: archived, so nothing can go into it/],
  ])("stops when the %s one is archived", async (side, why) => {
    await db
      .update(s.catalogItems)
      .set({ archivedAt: new Date() })
      .where(eq(s.catalogItems.id, ids[PRESS[side]]));
    await stopsWith(why);
  });

  it("a public log: the pairs and counts, no scheda's name, no session count, no field", async () => {
    await part(ids.scheda, ids[PRESS.keep], 1);
    const said = planPublic(await planMerges(db, owner, BOTH));
    expect(said).toContain("«Spinta finta» → «Made-up press»: 0 entries moved, 1 scheda");
    expect(said).toContain("STOP a scheda: it would hold «Made-up press» twice");
    expect(said).toContain("2 to merge, 0 merged already; 0 entries moved, 1 place in 1");
    expect(said).not.toMatch(/Scheda finta|session|notes|equipment/);
  });

  it("stops when the totals are not the approved ones, but not after a run that broke", async () => {
    const plan = await planMerges(db, owner, BOTH);
    const seen = totals(plan);
    expect(seen).toEqual({ pairs: 2, entries: 0, places: 1, routines: 1 });
    expect(asSeen(plan, seen).stops).toEqual([]);
    for (const k of Object.keys(seen))
      expect(asSeen(plan, { ...seen, [k]: seen[k] + 1 }).stops.join()).toMatch(
        /not what was approved/,
      );
    await writeMerges(db, owner, { plans: plan.plans.slice(0, 1), stops: [] });
    expect(asSeen(await planMerges(db, owner, BOTH), seen).stops).toEqual([]);
  });

  it("with no email, the one account that holds every name; none or two: nobody", async () => {
    const other = ownerFromVerifiedSession(await createTestUser(db, "b@example.test"));
    const all = [other, owner];
    await item(PRESS.gone, {}, other);
    expect(await ownerOfPairs(db, all, BOTH)).toBe(owner);
    expect(await ownerOfPairs(db, [other], BOTH)).toBeNull();
    for (const n of [PRESS.keep, ROW.gone, ROW.keep]) await item(n, {}, other);
    expect(await ownerOfPairs(db, all, BOTH)).toBeNull();
  });

  it("the job: prod's environment, the backup first, a public log, a write only on «merge»", () => {
    const job = fs.readFileSync(
      path.join(import.meta.dirname, "../.github/workflows/merge-exercises.yml"),
      "utf8",
    );
    expect(job).toContain("environment: prod");
    expect(job.indexOf("scripts/backup.sh")).toBeGreaterThan(0);
    expect(job.indexOf("scripts/backup.sh")).toBeLessThan(job.indexOf("merge:exercises"));
    expect(job).toContain("args=(--public)");
    expect(job).toContain('if [ "$CONFIRM" = "merge" ]; then args+=(--write); fi');
    // an input pasted into a script could run anything: only as a variable
    const script = job.slice(job.lastIndexOf("run: |"));
    expect(script).not.toContain("${{");
    expect(job).not.toMatch(/--email|schedule:|push:/);
  });
});
