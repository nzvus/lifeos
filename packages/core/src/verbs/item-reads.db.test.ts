// A catalog thing read with its type's flag in one statement (`item-reads.ts`, W-286, floors.md 5): the
// same answer as the two it was, a statement each, on random things: every catalog type, a flag true,
// false, not there; archived, deleted, another person's. And the same one beside what each verb asks.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb } from "../db/test-db";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { CATALOG_TYPES, type CatalogType, type Verb } from "../kinds/catalog";
import { readFor, readItem, type Item } from "./item-reads";
import { seeded, strayId } from "./property";
import { Writer } from "./writer";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());

/** As it was before: the thing, then its flag. */
async function plainly(o: Owner, { storage }: CatalogType, id: string) {
  if (storage.table !== "catalog_items") return null;
  const { catalogItems: items, catalogValues: values } = s;
  const its = and(
    ownedBy(items, o),
    eq(items.id, id),
    eq(items.catalog, storage.catalog),
  );
  const [row] = await db.select().from(items).where(its);
  if (!row || !storage.flag) return row ?? null;
  const at = and(eq(values.itemId, id), eq(values.field, storage.flag));
  const [flag] = await db
    .select()
    .from(values)
    .where(and(ownedBy(values, o), at));
  return flag?.bool === true ? row : null;
}

const ASKS: [Verb, unknown][] = [
  ["edit", { name: " Uno ", values: { kcal: 1, group: null } }],
  ["edit", undefined],
  ["archive", {}],
  ["restore", {}],
  ["delete", {}],
  ["startFrom", { name: "Uno" }],
];

it("random things, each as each type: as the plain way, by itself and with what a verb asks", async () => {
  const r = seeded(286);
  const owners = [1, 2].map(() => ownerFromVerifiedSession(strayId(r)));
  await db
    .insert(s.user)
    .values(owners.map((o, i) => ({ id: o.id, name: "a", email: `${i}@example.test` })));
  const catalogs = new Map<string, number>();
  for (const { storage } of CATALOG_TYPES)
    if (storage.table === "catalog_items")
      catalogs.set(
        storage.catalog,
        storage.flag ? 60 : (catalogs.get(storage.catalog) ?? 12),
      );
  const flags = CATALOG_TYPES.flatMap((t) =>
    t.storage.table === "catalog_items" && t.storage.flag ? [t.storage.flag] : [],
  );
  const when = () => (r.next() < 0.3 ? new Date(Date.UTC(2026, 11, r.int(1, 28))) : null);
  const ids: string[] = [strayId(r)];
  for (const [catalog, many] of catalogs)
    for (let i = 0; i < many; i += 1) {
      const own = { userId: r.pick(owners).id };
      const id = strayId(r);
      const life = { archivedAt: when(), deletedAt: when() };
      const name = `${catalog} ${i}`;
      await db.insert(s.catalogItems).values({ ...own, id, catalog, name, ...life });
      const says = r.pick([true, false, null]);
      if (says !== null)
        await db
          .insert(s.catalogValues)
          .values(flags.map((field) => ({ ...own, itemId: id, field, bool: says })));
      ids.push(id);
    }
  const met = { found: 0, none: 0, flagged: 0, unflagged: 0, gone: 0 };
  const [asked, other] = owners as [Owner, Owner];
  for (const t of CATALOG_TYPES)
    for (const id of ids)
      for (const o of [asked, other]) {
        const was: Item | null = await plainly(o, t, id);
        const why = `${t.key} ${id}`;
        expect(await readItem(db, o, t, id), why).toEqual(was);
        if (r.next() < 0.3) {
          const [verb, payload] = r.pick(ASKS);
          const w = new Writer(db, o);
          const its = await readFor(w, t, id, verb, payload);
          expect(its?.item ?? null, `${verb} ${why}`).toEqual(was);
        }
        met[was ? "found" : "none"] += 1;
        if (was && (was.deletedAt || was.archivedAt)) met.gone += 1;
        const flag = t.storage.table === "catalog_items" && t.storage.flag;
        if (flag) met[was ? "flagged" : "unflagged"] += 1;
      }
  for (const [k, n] of Object.entries(met)) expect(n, k).toBeGreaterThan(5);
}, 60_000);
