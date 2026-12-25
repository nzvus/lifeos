import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { createFood } from "../food/edit";
import { createEstimateRecipe, createRecipe } from "../food/recipes";
import { toLibrary } from "../food/to-library";
import { lineTotals } from "../food/totals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { asideNum, asideOf, putBackAside } from "./aside";
import { setEstimateName } from "./estimate";
import { addEntryLine, createEntry, removeEntryLine } from "./write";

// W-56, Q-685: a food added to a rough food takes its place; the typed numbers are set aside, never
// lost and never counted twice; a kept meal's name does not bind. Every name and number is invented.

const DAY = "2026-12-25";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let rice: string;
let n = 0;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(await createTestUser(db as never, `a${n}@x.test`));
  b = ownerFromVerifiedSession(await createTestUser(db as never, `b${n++}@x.test`));
  rice = ((await createFood(db, a, "Riso", "g", { kcal: "100" })) as { id: string }).id;
});

const food = (quantity = "150") => ({
  itemId: rice,
  productId: null,
  name: "Riso",
  quantity,
  unit: "g",
  per100: { kcal: "100" },
});
const TYPED = {
  kcal: "900",
  protein: "40",
  vitC: "12",
  protein_high: "30",
  cents: "850",
};
const rough = (
  per100: Record<string, string> = TYPED,
  itemId?: string,
  name = "Panino",
) =>
  createEntry(
    db,
    a,
    {
      kind: "meal",
      day: DAY,
      status: "done",
      startAt: new Date(DAY + "T12:00:00Z"),
      endAt: null,
      note: "",
      confidence: "0.6",
      values: [{ field: "estimated", bool: true }],
      lines: [
        { itemId: null, productId: null, name, quantity: "100", unit: "g", per100 },
      ],
      ...(itemId ? { itemId } : {}),
    } as never,
    // every kind it may name is his own
  ) as Promise<string>;
async function read(id: string) {
  const [e] = await db.select().from(s.entries).where(eq(s.entries.id, id));
  const values = await db
    .select()
    .from(s.entryValues)
    .where(eq(s.entryValues.entryId, id));
  const lines = await db
    .select()
    .from(s.entryLines)
    .where(eq(s.entryLines.entryId, id))
    .orderBy(s.entryLines.position);
  const nums = await db
    .select()
    .from(s.entryLineValues)
    .where(eq(s.entryLineValues.userId, a.id));
  const full = lines.map((l) => ({
    ...l,
    values: Object.fromEntries(
      nums.filter((v) => v.lineId === l.id).map((v) => [v.field, String(Number(v.num))]),
    ),
  }));
  const at = (f: string) => values.find((v) => v.field === f);
  return {
    e: e!,
    lines: full,
    kcal: Number(lineTotals(full)["kcal"] ?? 0),
    aside: asideOf(at("aside")?.text),
    estimated: at("estimated")?.bool ?? null,
    label: at("label")?.text ?? null,
  };
}

describe("a rough food's numbers set aside (W-56, FD-92)", () => {
  it("900 typed, 150 kcal of food added: 150 shown, the 900 aside with every number; back: 1050", async () => {
    const id = await rough();
    await addEntryLine(db, a, id, food());
    const now = await read(id);
    expect([now.kcal, now.lines.length, now.label, now.estimated]).toEqual([
      150,
      1,
      "Panino",
      null,
    ]);
    expect(now.aside!.per100).toEqual(TYPED);
    expect(asideNum(now.aside!, "kcal")).toBe(900);
    expect(asideNum(now.aside!, "salt")).toBeNull();
    expect(Number(now.e.confidence)).toBe(1);
    // a second food joins the first: still aside
    await addEntryLine(db, a, id, food("50"));
    expect((await read(id)).kcal).toBe(200);
    await putBackAside(db, a, id);
    const back = await read(id);
    expect([back.kcal, back.aside, back.estimated]).toEqual([1100, null, true]);
    expect(back.lines.at(-1)!.values).toEqual(TYPED);
    // beside foods it is a line of its own: one more food sets nothing aside
    await addEntryLine(db, a, id, food("10"));
    expect((await read(id)).kcal).toBe(1110);
    expect(await putBackAside(db, a, id)).toBeUndefined();
  });

  it("a food whose answer was lost, asked again with its line's id, is stored once (ADR-0070)", async () => {
    const id = await rough();
    const line = crypto.randomUUID();
    expect(await addEntryLine(db, a, id, food(), line)).toBe(line);
    expect(await addEntryLine(db, a, id, food(), line)).toBe(line);
    const now = await read(id);
    expect([now.kcal, now.lines.length]).toEqual([150, 1]);
    expect(now.aside!.per100).toEqual(TYPED);
    // another tap is another line, of the same food too
    await addEntryLine(db, a, id, food(), crypto.randomUUID());
    expect((await read(id)).lines).toHaveLength(2);
  });

  it("kept, its numbers put back, kept again: a part of one more ricetta, never «the same» without them", async () => {
    const id = await rough({ kcal: "900" });
    await addEntryLine(db, a, id, food());
    expect(await toLibrary(db, a, id, undefined, "auto")).toMatchObject({ did: "made" });
    await putBackAside(db, a, id);
    // «Panino» is the dish's own name: the typed part takes the day too
    const more = await toLibrary(db, a, id, undefined, "auto");
    expect(more).toMatchObject({ did: "made", dish: "Panino" });
    const parts = await db
      .select({ name: s.catalogItems.name })
      .from(s.catalogParts)
      .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogParts.partItemId))
      .where(eq(s.catalogParts.itemId, (await read(id)).e.itemId!));
    expect(parts.map((p) => p.name).sort()).toEqual(["Panino, 25 dic", "Riso"]);
    expect((await read(id)).kcal).toBe(1050);
    expect(await toLibrary(db, a, id, undefined, "auto")).toMatchObject({ did: "same" });
  });

  it("a kept meal's name, numbers beside a food: offered with nothing written, the tick holds both", async () => {
    await createEstimateRecipe(db, a, "Panino", { kcal: "300" } as never);
    // the typed part alone has that name: the whole is named by its parts, that part by its day
    const same = await rough({ kcal: "900" });
    await addEntryLine(db, a, same, food());
    await putBackAside(db, a, same);
    expect(await toLibrary(db, a, same, undefined, "auto")).toMatchObject({
      did: "made",
      name: "Riso, Panino",
    });
    const id = await rough({ kcal: "900" }, undefined, "Salsa");
    await addEntryLine(db, a, id, food());
    await setEstimateName(db, a, id, "Panino");
    await putBackAside(db, a, id);
    const before = await ownerTables(db, a);
    expect(await toLibrary(db, a, id, undefined, "auto")).toMatchObject({
      refused: "taken",
      offer: { name: "Panino" },
    });
    expect(await ownerTables(db, a)).toEqual(before);
    const { value, changes } = await recorded(() =>
      toLibrary(db, a, id, undefined, "way"),
    );
    expect(value).toMatchObject({ did: "made", dish: "Panino" });
    expect(await toLibrary(db, a, id, undefined, "auto")).toMatchObject({ did: "same" });
    await undo(db, a, changes);
    expect((await read(id)).e.itemId).toBeNull();
  });

  it("the last food taken out: the rough food as it was, its saved meal too", async () => {
    const kept = await createEstimateRecipe(db, a, "Panino", { kcal: "900" } as never);
    const id = await rough(TYPED, kept);
    await addEntryLine(db, a, id, food());
    expect((await read(id)).e.itemId).toBeNull();
    const [l] = (await read(id)).lines;
    await removeEntryLine(db, a, id, l!.id);
    const now = await read(id);
    expect([now.kcal, now.lines.length, now.aside, now.estimated]).toEqual([
      900,
      1,
      null,
      true,
    ]);
    expect([now.e.itemId, Number(now.e.confidence)]).toEqual([kept, 0.6]);
  });

  it("«Annulla» of each step puts every row back", async () => {
    const id = await rough();
    const step = async (go: () => Promise<unknown>) => {
      const before = await ownerTables(db, a);
      const { changes } = await recorded(go);
      expect(await ownerTables(db, a)).not.toEqual(before);
      expect((await undo(db, a, changes)).ok).toBe(true);
      expect(await ownerTables(db, a)).toEqual(before);
      await go();
    };
    await step(() => addEntryLine(db, a, id, food()));
    await step(async () => removeEntryLine(db, a, id, (await read(id)).lines[0]!.id));
    await step(() => addEntryLine(db, a, id, food()));
    await step(() => putBackAside(db, a, id));
  });

  it("an old line with no food that nobody typed by eye stays beside the food added", async () => {
    const id = await rough();
    await db
      .delete(s.entryValues)
      .where(and(eq(s.entryValues.entryId, id), eq(s.entryValues.field, "estimated")));
    await addEntryLine(db, a, id, food());
    const now = await read(id);
    expect([now.kcal, now.lines.length, now.aside]).toEqual([1050, 2, null]);
  });

  it("its name is typed with foods in its place; another person reaches nothing", async () => {
    const id = await rough();
    await addEntryLine(db, a, id, food());
    expect(await setEstimateName(db, a, id, "Cena fuori")).toBe("Panino");
    expect((await read(id)).label).toBe("Cena fuori");
    expect(await setEstimateName(db, b, id, "X")).toBeUndefined();
    expect(await putBackAside(db, b, id)).toBeUndefined();
    expect((await read(id)).aside).not.toBeNull();
  });
});

describe("a kept meal's name does not bind (W-56, W-159)", () => {
  const ways = async (dish: string) =>
    db.select().from(s.catalogItems).where(eq(s.catalogItems.parentId, dish));

  it("typed numbers under a dish of foods: offered, nothing written; asked, one more ricetta by its day", async () => {
    const dish = await createRecipe(db, a, "Panino", [food("80")]);
    const id = await rough();
    const before = await ownerTables(db, a);
    const no = await toLibrary(db, a, id, undefined, "auto");
    expect(no).toMatchObject({
      ok: false,
      refused: "taken",
      offer: { id: dish, name: "Panino" },
    });
    expect(!no.ok && no.offer!.label).toBe("25 dic");
    expect(!no.ok && no.offer!.ways.map((w) => w.id)).toEqual([dish]);
    expect(await ownerTables(db, a)).toEqual(before);
    const yes = await toLibrary(db, a, id, undefined, "way");
    expect(yes).toMatchObject({ ok: true, did: "made", dish: "Panino", way: "25 dic" });
    const [way] = await ways(dish);
    const kept = await db
      .select()
      .from(s.catalogValues)
      .where(eq(s.catalogValues.itemId, way!.id));
    expect(
      Object.fromEntries(kept.flatMap((v) => (v.num ? [[v.field, Number(v.num)]] : []))),
    ).toMatchObject(
      Object.fromEntries(Object.entries(TYPED).map(([k, v]) => [k, Number(v)])),
    );
    const parts = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, way!.id));
    expect(parts).toEqual([]);
    expect((await read(id)).e.itemId).toBe(way!.id);
    // the dish's own foods stay
    expect(
      await db.select().from(s.catalogParts).where(eq(s.catalogParts.itemId, dish)),
    ).toHaveLength(1);
    // another of the same day and other numbers: another name, no number of kcal in it
    const second = await toLibrary(db, a, await rough({ kcal: "700" }), undefined, "way");
    expect(second).toMatchObject({ ok: true, name: "25 dicembre" });
    // the same numbers again: that ricetta, nothing new
    const again = await toLibrary(db, a, await rough({ kcal: "700" }), undefined, "auto");
    expect(again).toMatchObject({ ok: true, did: "same", way: "25 dicembre" });
    expect(await ways(dish)).toHaveLength(2);
  });

  it("foods under a kept rough meal's name: one more ricetta of foods, no typed number copied", async () => {
    const dish = await createEstimateRecipe(db, a, "Panino", { kcal: "900" } as never);
    const id = await rough();
    await addEntryLine(db, a, id, food());
    const no = await toLibrary(db, a, id, undefined, "auto");
    expect(no).toMatchObject({ ok: false, offer: { id: dish } });
    const yes = await toLibrary(db, a, id, undefined, "way");
    expect(yes).toMatchObject({ ok: true, did: "made", dish: "Panino" });
    const [way] = await ways(dish);
    expect(
      await db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, way!.id)),
    ).toEqual([]);
    expect(
      await db.select().from(s.catalogParts).where(eq(s.catalogParts.itemId, way!.id)),
    ).toHaveLength(1);
  });

  it("a dish in the archive is not offered", async () => {
    const dish = await createRecipe(db, a, "Panino", [food("80")]);
    await db
      .update(s.catalogItems)
      .set({ archivedAt: new Date() })
      .where(eq(s.catalogItems.id, dish));
    const no = await toLibrary(db, a, await rough(), undefined, "way");
    expect(no).toEqual({ ok: false, refused: "taken", name: "Panino" });
  });
});
