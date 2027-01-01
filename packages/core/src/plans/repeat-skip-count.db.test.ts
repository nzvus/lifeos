// What a day taken out of a repeat sends to the database, held at its number (W-280 (5);
// `scripts/floors.json`, `skipRepeat`): the transaction's BEGIN and COMMIT, and what the page
// asks, are not in it. And the row it leaves: in the Cestino from the start, whole.
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { restoreEntry } from "../entries";
import { ownerFromVerifiedSession } from "../identity/owner";
import { run } from "../verbs/door";
import { seeded, strayId } from "../verbs/property";
import { revert } from "../verbs/writer";
import { repeatEntry } from "./repeat";
import { onRepeatDayVerb, skipDayVerb } from "./repeat-day";
import { at8, on, p, repeatBed, TODAY } from "./test-repeat";

it("a day taken out: 4 for a food on its brand, however many other repeats there are", async () => {
  const t = await createTestDb({ reads: "plain" });
  let sent = 0;
  const logger = { logQuery: () => void (sent += 1) };
  const db = drizzle(t.client, { schema, logger }) as unknown as Db;
  const a = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.test"));
  const own = { userId: a.id };
  let food = "";
  const { item, put } = repeatBed(() => ({ db, a, food }));
  const r = seeded(31);
  const asked = () => ({ id: strayId(r), lost: [] });
  const branded = async (name: string) => {
    food = await item("food", name);
    const [brand] = await db
      .insert(schema.catalogItems)
      .values({ ...own, catalog: "product", name: name + " marca", parentId: food })
      .returning();
    await db
      .insert(schema.catalogItems)
      .values({ ...own, catalog: "format", name: "500 g", parentId: brand!.id });
    const id = await put(TODAY, "done", food);
    const made = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
    if (!made.ok) throw new Error(made.refused);
    return made.blockId;
  };
  const skip = async (blockId: string, day = on(1)) => {
    sent = 0;
    const got = await run(db, a, skipDayVerb, { ...p, blockId, day, asked: asked() });
    if (!got.ok || !got.value.ok) throw new Error("not taken out");
    return { sent, changes: got.changes };
  };
  const rows = (blockId: string) =>
    db
      .select()
      .from(schema.entries)
      .where(and(eq(schema.entries.blockId, blockId), eq(schema.entries.day, on(1))));

  const oats = await branded("Avena");
  // the lock with the commands before it, the day's plan; the kinds and the foods with their brands,
  // packs and prices, held; the row whole with the change
  const one = await skip(oats);
  expect(one.sent).toBe(4);
  await branded("Riso");
  const rice = await branded("Orzo");
  expect((await skip(rice)).sent).toBe(4);
  // out already: the lock, the day's plan, its row
  expect((await skip(rice)).sent).toBe(3);

  // every row of it once, in the Cestino; the «Annulla» leaves nothing
  const names = one.changes.map((c) => c.table);
  expect(new Set(names).size).toBe(names.length);
  const [row] = await rows(oats);
  expect(row!.deletedAt).toEqual(new Date(p.at));
  const lines = () =>
    db.select().from(schema.entryLines).where(eq(schema.entryLines.entryId, row!.id));
  expect(await lines()).toHaveLength(1);
  expect(await revert(db, a, one.changes)).toEqual({ ok: true });
  expect([await rows(oats), await lines()]).toEqual([[], []]);

  // the Cestino gives it back with its foods
  await skip(oats);
  const [binned] = await rows(oats);
  expect(await restoreEntry(db, a, binned!.id)).toBe(true);
  expect(
    await db
      .select({ name: schema.entryLines.name })
      .from(schema.entryLines)
      .where(eq(schema.entryLines.entryId, binned!.id)),
  ).toEqual([{ name: "Avena" }]);

  // another act on a day with no row yet: the same reads, the row, then the act's own
  sent = 0;
  const hour = {
    ...p,
    blockId: rice,
    day: on(2),
    asked: asked(),
    act: { do: "time", minute: 600 },
  };
  expect(await run(db, a, onRepeatDayVerb, hour)).toMatchObject({ value: { ok: true } });
  expect(sent).toBe(7);
  await t.close();
});
