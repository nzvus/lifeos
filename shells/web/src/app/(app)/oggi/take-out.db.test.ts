// A planned thing taken out by any way in is gone from that day alone, on Oggi and among the
// thing's days in the Elenco, and one «Annulla» brings it back whole (PL-44, PL-40, W-219).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { clock } from "@lifeos/core/plans/test-repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { act, undo } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { recorded } from "@lifeos/core/verbs/undo";
import type { Change } from "@lifeos/core/verbs/writer";
import { removeGym } from "../palestra/actions";
import { removeEntry, removeLine, removePlanned } from "./day-acts";
import { skipRepeat } from "./repeat-acts";
import {
  asks,
  DAYS,
  EVENING,
  NIGHT,
  planBed,
  stands,
  THINGS,
  type Case,
  type Kind,
  type Thing,
} from "./test-planned";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
const { thing, repeat, cases, both, others, place, kept, filled } = planBed(() => ({
  db,
  a,
}));
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  state.db = db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  const user = await createTestUser(db as never, `out${(n += 1)}@example.test`);
  state.owner = a = ownerFromVerifiedSession(user);
});

/** The ways in on an entry: each answers what it wrote. */
const WAYS: Record<string, (id: string, day: IsoDate, kind: Kind) => Promise<Change[]>> =
  {
    "the swipe, «Elimina»": async (id) => kept(await removeEntry(place(), id)),
    "«Togli i previsti»": async (id) => kept(await removePlanned(place(), [id])),
    "the entry's page": async (id, _day, kind) => {
      const of =
        kind === "walk"
          ? "trip"
          : kind === "pasto" || kind === "cibo"
            ? "meal"
            : "session";
      const r = await recorded(() => act(db, a, "trash", of, id, {}));
      expect(r.value.ok).toBe(true);
      return r.changes;
    },
  };
const gym: typeof WAYS = {
  "the gym's «Elimina la sessione»": async (id, day) =>
    (await recorded(() => removeGym(day, id))).changes,
};
/** Its lines one by one, the way the open box takes a food out. */
const line: typeof WAYS = {
  "its only food taken out": async (id) => {
    const [l] = await db.query.entryLines.findMany({
      where: (t, { eq }) => eq(t.entryId, id),
    });
    return kept(await removeLine(place(), id, l!.id));
  },
};

/** Taken out: gone in both places, never written again, no other day moved, undone whole. */
async function takenOut(
  t: Thing,
  day: IsoDate,
  c: Pick<Case, "before" | "after">,
  out: () => Promise<Change[]>,
) {
  expect(await both(t, day)).toEqual(stands(...c.before));
  const [rows, rest] = [await ownerTables(db, a), await others(t, day)];
  const changes = await out();
  expect(await both(t, day)).toEqual(stands(...c.after));
  expect(await others(t, day)).toEqual(rest);
  expect(await undo(db, a, changes)).toMatchObject({ ok: true });
  expect(await ownerTables(db, a)).toEqual(rows);
  expect(await both(t, day)).toEqual(stands(...c.before));
  // out once more, then the day opened as today
  await out();
  await writeDayPlan(db, a, day, clock);
  expect(await both(t, day)).toEqual(stands(...c.after));
}

describe.each(THINGS)("a %s", (kind) => {
  describe.each(DAYS)("%s", (_, day) => {
    const ways = {
      ...WAYS,
      ...(kind === "scheda" || kind === "exercise" ? gym : {}),
      ...(kind === "cibo" ? line : {}),
    };
    describe.each(Object.keys(ways))("by %s", (way) => {
      it.each(cases)("$name", async (c) => {
        const t = await thing(kind);
        const id = await c.set(t, day);
        await takenOut(t, day, c, () => ways[way]!(id, day, kind));
      });
    });

    it.each([
      { name: "only filled by the repeat", two: false },
      { name: "only filled by one of two", two: true },
    ])("by the swipe: $name", async ({ two }) => {
      const t = await thing(kind);
      const blockId = await repeat(t, EVENING);
      if (two) await repeat(t, NIGHT);
      const more = two ? [NIGHT] : [];
      await takenOut(t, day, { before: [EVENING, ...more], after: more }, async () => {
        // the row as Oggi has it, and what its swipe asks
        const row = (await filled(day)).find((r) => r.id === "block:" + blockId)!;
        expect(row.comesBack).toBe(true);
        return kept(await skipRepeat(place(), blockId, day, asks()));
      });
    });
  });
});
