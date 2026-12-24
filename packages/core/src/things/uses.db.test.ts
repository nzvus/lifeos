import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { logThing, type LogAsk } from "./log";
import { kindKey, lastNumbers } from "./things";
import { readUses } from "./uses";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };

describe("when each thing was logged (PAT-42, PAT-109)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("a voce goes to its item, its one riga's cibo, or its kind; the owner's only; a kind its tap's number", async () => {
    const [porridge, walnuts, oats] = await db
      .insert(s.catalogItems)
      .values([
        { userId: a.id, catalog: "recipe", name: "Porridge" },
        { userId: a.id, catalog: "food", name: "Noci" },
        { userId: a.id, catalog: "food", name: "Avena" },
      ])
      .returning({ id: s.catalogItems.id });
    const entry = (
      kind: string,
      at: string,
      more: Partial<typeof s.entries.$inferInsert> = {},
    ): typeof s.entries.$inferInsert => ({
      userId: a.id,
      kind,
      day: "2026-11-29",
      status: "done",
      startAt: new Date(at),
      ...more,
    });
    const [fromRecipe, alone, mixed, intake, weighIn, , steps] = await db
      .insert(s.entries)
      .values([
        entry("meal", "2026-11-29T06:30:00Z", { itemId: porridge!.id }),
        entry("meal", "2026-11-29T15:00:00Z"),
        entry("meal", "2026-11-29T12:00:00Z"),
        entry("intake", "2026-11-29T08:00:00Z"),
        entry("weigh_in", "2026-11-29T05:50:00Z"),
        entry("water", "2026-11-29T10:00:00Z", { status: "planned" }),
        entry("steps", "2026-11-29T19:00:00Z"),
      ])
      .returning({ id: s.entries.id });
    const line = (entryId: string, itemId: string, position = 0) => ({
      userId: a.id,
      entryId,
      itemId,
      position,
      name: "x",
      quantity: "10",
      unit: "g",
    });
    await db
      .insert(s.entryLines)
      .values([
        line(fromRecipe!.id, oats!.id),
        line(alone!.id, walnuts!.id),
        line(mixed!.id, walnuts!.id),
        line(mixed!.id, oats!.id, 1),
        line(intake!.id, oats!.id),
      ]);
    // the weight's kg rides along (one tap logs it again); steps is a reading, never repeated
    await db.insert(s.entryValues).values([
      { userId: a.id, entryId: weighIn!.id, field: "weightKg", num: "76.4" },
      { userId: a.id, entryId: weighIn!.id, field: "bodyFatPct", num: "18" },
      { userId: a.id, entryId: steps!.id, field: "steps", num: "9000" },
    ]);
    const uses = await readUses(db, a, "2026-11-28", "2026-11-30", clock);
    expect(uses.sort((x, y) => x.minute - y.minute)).toEqual([
      { key: "kind:weigh_in", day: "2026-11-29", minute: 6 * 60 + 50, value: 76.4 },
      { key: "item:" + porridge!.id, day: "2026-11-29", minute: 7 * 60 + 30 },
      { key: "item:" + oats!.id, day: "2026-11-29", minute: 9 * 60 },
      { key: "item:" + walnuts!.id, day: "2026-11-29", minute: 16 * 60 },
      { key: "kind:steps", day: "2026-11-29", minute: 20 * 60 },
    ]);
    expect(await readUses(db, b, "2026-11-28", "2026-11-30", clock)).toEqual([]);
  });

  it("two glasses in one minute: the last made is the row's number, however the rows lie (W-257)", async () => {
    const at = (h: string) => new Date("2026-11-30T" + h + "Z");
    const glasses = [
      { start: at("10:00:00"), made: at("10:00:05"), ml: "330" },
      { start: at("18:20:00"), made: at("18:20:10"), ml: "250" },
      { start: at("18:20:00"), made: at("18:20:20"), ml: "500" },
      { start: at("18:20:00"), made: at("18:20:30"), ml: "750" },
    ];
    // every order of the four on the disk
    const orders = (xs: typeof glasses): (typeof glasses)[] =>
      xs.length < 2
        ? [xs]
        : xs.flatMap((x, i) =>
            orders(xs.filter((_, k) => k !== i)).map((r) => [x, ...r]),
          );
    const said: (number | undefined)[] = [];
    for (const rows of orders(glasses)) {
      await db.delete(s.entries).where(eq(s.entries.userId, b.id));
      for (const g of rows) {
        const [e] = await db
          .insert(s.entries)
          .values({
            userId: b.id,
            kind: "water",
            day: "2026-11-30",
            status: "done",
            startAt: g.start,
            createdAt: g.made,
          })
          .returning({ id: s.entries.id });
        await db
          .insert(s.entryValues)
          .values({ userId: b.id, entryId: e!.id, field: "ml", num: g.ml });
      }
      const uses = await readUses(db, b, "2026-11-28", "2026-11-30", clock);
      said.push(lastNumbers(uses).get(kindKey("water")));
    }
    expect(said).toEqual(Array(24).fill(750));
  });

  it("what the row shows is what its tap logs: in one minute, after midnight, with no time (W-257)", async () => {
    const now = new Date("2026-11-30T23:50:00Z"); // 00:50 in Rome, the logical day still the 30th
    const ctx = {
      clock,
      now,
      today: "2026-11-30",

      choices: [],
      recipes: [],
    };
    // [its time, when it was made, its ml], the last made last on the disk or first
    const at = (t: string) => new Date("2026-11-30T" + t + "Z");
    const cases: [string, [string | null, string, string][], number][] = [
      [
        "one minute",
        [
          ["18:20", "18:20:10", "250"],
          ["18:20", "18:20:20", "500"],
        ],
        500,
      ],
      [
        "after midnight",
        [
          ["23:30", "23:30:05", "330"],
          ["18:20", "18:20:10", "250"],
        ],
        330,
      ],
      [
        "no time",
        [
          ["18:20", "18:20:10", "250"],
          [null, "20:00:00", "900"],
        ],
        250,
      ],
    ];
    for (const [name, glasses, ml] of cases)
      for (const rows of [glasses, [...glasses].reverse()]) {
        await db.delete(s.entries).where(eq(s.entries.userId, b.id));
        for (const [start, made, num] of rows) {
          const [e] = await db
            .insert(s.entries)
            .values({
              userId: b.id,
              kind: "water",
              day: "2026-11-30",
              status: "done",
              startAt: start === null ? null : at(start + ":00"),
              createdAt: at(made),
            })
            .returning({ id: s.entries.id });
          await db
            .insert(s.entryValues)
            .values({ userId: b.id, entryId: e!.id, field: "ml", num });
        }
        const uses = await readUses(db, b, "2026-11-28", "2026-11-30", clock);
        expect(lastNumbers(uses).get(kindKey("water")), name).toBe(ml);
        const ask: LogAsk = { key: kindKey("water"), day: "2026-11-30", minute: null };
        const r = await logThing(db, b, ask, ctx);
        if (!r.ok) throw new Error(r.refused);
        const [v] = await db
          .select({ num: s.entryValues.num })
          .from(s.entryValues)
          .where(eq(s.entryValues.entryId, r.id));
        expect(Number(v!.num), name + ", the tap").toBe(ml);
      }
  });
});
