import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { readArchived } from "./archived";
import { mergeItems, mergeItemsVerb } from "./merge";

/** A child's two states, on the food kept and on the one gone, at a brand and at its pack. */
const STATES = [
  { kept: "live", gone: "live" },
  { kept: "live", gone: "archived" },
  { kept: "archived", gone: "live" },
  { kept: "archived", gone: "archived" },
] as const;

describe("«Unisci»: the children of one name, live or archived (W-246)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  const item = async (
    catalog: string,
    name: string,
    parentId: string | null = null,
    state: "live" | "archived" = "live",
  ) =>
    (
      await db
        .insert(s.catalogItems)
        .values({
          userId: a.id,
          catalog,
          name,
          parentId,
          archivedAt: state === "archived" ? new Date("2026-10-01T08:00:00Z") : null,
        })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  /** A brand and its pack, each used: a logged line, a price, a label value, a saved part. */
  const used = async (
    food: string,
    brand: { name: string; state: "live" | "archived" },
    pack: { name: string; state: "live" | "archived" },
    field: string,
  ) => {
    const product = await item("product", brand.name, food, brand.state);
    const format = await item("format", pack.name, product, pack.state);
    const [e] = await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: "2026-11-05", status: "done" })
      .returning({ id: s.entries.id });
    await db.insert(s.entryLines).values({
      userId: a.id,
      entryId: e!.id,
      position: 0,
      itemId: food,
      productId: product,
      formatId: format,
      name: field,
      quantity: "50",
      unit: "g",
    });
    await db.insert(s.priceObservations).values({
      userId: a.id,
      formatId: format,
      day: "2026-11-05",
      cents: 199,
      packageQty: "500",
      unit: "g",
      source: "manual",
    });
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: product, field, num: "1" });
    const recipe = await item("recipe", `Pasto ${field}`);
    await db.insert(s.catalogParts).values({
      userId: a.id,
      itemId: recipe,
      position: 0,
      partItemId: food,
      quantity: "50",
      defaults: { preferredProduct: product, preferredFormat: format, note: "x" },
    });
    return { product, format };
  };
  const children = (parentId: string, catalog: string) =>
    db
      .select()
      .from(s.catalogItems)
      .where(
        and(
          eq(s.catalogItems.parentId, parentId),
          eq(s.catalogItems.catalog, catalog),
          isNull(s.catalogItems.deletedAt),
        ),
      );
  const mergeRun = async (keepId: string, goneId: string) => {
    const r = await run(db, a, mergeItemsVerb, { keepId, goneId, at: new Date() });
    if (!r.ok) throw new Error(r.detail);
    return r;
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  beforeEach(async () => {
    a = ownerFromVerifiedSession(
      await createTestUser(db as never, `${crypto.randomUUID()}@example.test`),
    );
  });
  afterAll(() => close());

  // the brand's state and its pack's, each apart: the pack is folded one level deeper
  for (const brand of STATES)
    for (const pack of STATES)
      it(`brand ${brand.kept}/${brand.gone}, pack ${pack.kept}/${pack.gone} (kept/gone): one of each, all it had on it, «Annulla» puts all back`, async () => {
        const keep = await item("food", "Passata");
        const gone = await item("food", "Passata di pomodoro");
        const k = await used(
          keep,
          { name: "Mutti", state: brand.kept },
          { name: "500 g", state: pack.kept },
          "kcal",
        );
        const g = await used(
          gone,
          { name: "MUTTI", state: brand.gone },
          { name: "500 G", state: pack.gone },
          "protein",
        );
        const before = await ownerTables(db, a);
        const done = await mergeRun(keep, gone);

        const brands = await children(keep, "product");
        expect(brands).toHaveLength(1);
        const [b] = brands;
        const live = (x: { kept: string; gone: string }) =>
          x.kept === "live" || x.gone === "live";
        expect(b!.archivedAt === null).toBe(live(brand));
        // the live one is the one that stays; of two alike, the kept food's
        expect(b!.id).toBe(
          brand.kept === "archived" && brand.gone === "live" ? g.product : k.product,
        );
        const packs = await children(b!.id, "format");
        expect(packs).toHaveLength(1);
        const [p] = packs;
        expect(p!.archivedAt === null).toBe(live(pack));

        const lines = await db
          .select()
          .from(s.entryLines)
          .where(eq(s.entryLines.userId, a.id));
        expect(lines.map((l) => [l.itemId, l.productId, l.formatId])).toEqual([
          [keep, b!.id, p!.id],
          [keep, b!.id, p!.id],
        ]);
        const prices = await db
          .select()
          .from(s.priceObservations)
          .where(eq(s.priceObservations.userId, a.id));
        expect(prices.map((x) => x.formatId)).toEqual([p!.id, p!.id]);
        const values = await db
          .select()
          .from(s.catalogValues)
          .where(eq(s.catalogValues.itemId, b!.id));
        expect(
          values
            .filter((v) => v.num !== null)
            .map((v) => v.field)
            .sort(),
        ).toEqual(["kcal", "protein"]);
        const parts = await db
          .select()
          .from(s.catalogParts)
          .where(eq(s.catalogParts.userId, a.id));
        expect(parts.map((x) => [x.partItemId, x.defaults])).toEqual(
          [0, 1].map(() => [
            keep,
            { preferredProduct: b!.id, preferredFormat: p!.id, note: "x" },
          ]),
        );

        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await ownerTables(db, a)).toEqual(before);
      });

  it("two archived, the kept one already merged into another: the other stays, still in «Disusati»", async () => {
    const keep = await item("food", "Riso");
    const gone = await item("food", "Riso bianco");
    const twin = await item("product", "Scotti", keep);
    await mergeRun(await item("product", "Riso Scotti", keep), twin);
    const other = await item("product", "Scotti", gone, "archived");
    await mergeRun(keep, gone);
    expect((await readArchived(db, a, ["product"])).map((x) => x.id)).toEqual([other]);
  });

  it("names are one as the index says, not as JavaScript does («ΟΔΟΣ», «οδοσ»)", async () => {
    const keep = await item("food", "Feta");
    const gone = await item("food", "Feta greca");
    const kept = await item("product", "ΟΔΟΣ", keep);
    await item("product", "οδοσ", gone);
    await mergeRun(keep, gone);
    expect((await children(keep, "product")).map((x) => x.id)).toEqual([kept]);
  });

  it("an archived item itself is not merged, on either side, and nothing is written", async () => {
    const live = await item("food", "Avena");
    const archived = await item("food", "Fiocchi d'avena", null, "archived");
    const before = await ownerTables(db, a);
    expect(await mergeItems(db, a, live, archived)).toBeNull();
    expect(await mergeItems(db, a, archived, live)).toBeNull();
    expect(await ownerTables(db, a)).toEqual(before);
  });
});
