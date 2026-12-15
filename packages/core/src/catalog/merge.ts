/**
 * core/catalog/merge.ts — «Unisci» (capture.md §4, data-repair R5): two items
 * of one catalog that are the same thing (Run and Run) become one. Every
 * reference to the one that goes moves to the one kept (what was logged, the
 * routines and cycles, day models, other items pointing at it), so its history
 * continues on the kept one. The kept one takes the values it lacked and the
 * other's name as an alias; the other is archived with `mergedInto`, never
 * deleted. A recipe's own parts stay with it (they are its composition, not a
 * reference). One verb through the door (PAT-24): one transaction, owned by the owner.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  entries,
  entryLines,
  entryValues,
  priceObservations,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

/** The names an item answers to besides its own, one per line. */
export const ALIASES = "aliases";
export const MERGED_INTO = "mergedInto";

export type MergeResult = {
  moved: { entries: number; lines: number; plans: number };
} | null;

/**
 * How much would move: the summary the person reads before «Unisci». The counts run one after
 * the other: «Elimina» calls this inside a script's transaction, one client, where pg warns on
 * queries at once (W-36's run, 30 Nov).
 */
export async function mergePreview(
  db: Db,
  owner: Owner,
  goneId: string,
): Promise<{ entries: number; lines: number; plans: number }> {
  const count = async (q: PromiseLike<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  const n = sql<number>`count(*)`;
  const e = await count(
    db
      .select({ n })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.itemId, goneId),
          isNull(entries.deletedAt),
        ),
      ),
  );
  const l = await count(
    db
      .select({ n })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.itemId, goneId))),
  );
  const c = await count(
    db
      .select({ n })
      .from(cycleStepItems)
      .where(and(ownedBy(cycleStepItems, owner), eq(cycleStepItems.itemId, goneId))),
  );
  return { entries: e, lines: l, plans: c };
}

export const mergeItemsVerb = defineVerb({
  name: "mergeItems",
  input: z.object({ keepId: z.string(), goneId: z.string(), at: time }),
  write: (w, { keepId, goneId, at }): Promise<MergeResult> =>
    keepId === goneId ? Promise.resolve(null) : mergeIn(w, keepId, goneId, at),
});

export async function mergeItems(
  db: Db,
  owner: Owner,
  keepId: string,
  goneId: string,
): Promise<MergeResult> {
  if (keepId === goneId) return null;
  return call(db, owner, mergeItemsVerb, { keepId, goneId, at: new Date() });
}

/** «Unisci» through the verb's Writer (`makeBrandOf` ends with it); `at` stamps the one gone. */
export async function mergeIn(
  w: Writer,
  keepId: string,
  goneId: string,
  at: Date,
): Promise<MergeResult> {
  const db = w.db;
  const owner = w.owner;
  const both = await db
    .select()
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        sql`${catalogItems.id} in (${keepId}, ${goneId})`,
      ),
    );
  const keep = both.find((i) => i.id === keepId);
  const gone = both.find((i) => i.id === goneId);
  if (!keep || !gone || keep.catalog !== gone.catalog) return null;

  // Children both have with the same name (the brand «Mutti» under both foods, the
  // «500 g» under both brands) are one thing too: folded first, deepest first, or
  // moving the other's children would give a parent two of the same name (3 Nov,
  // «Possibili doppioni» failed on catalog_items_live_name_uq).
  const kids = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        sql`${catalogItems.parentId} in (${keepId}, ${goneId})`,
      ),
    );
  for (const g of kids.filter((k) => k.parentId === goneId)) {
    const twin = kids.find(
      (k) =>
        k.parentId === keepId &&
        k.catalog === g.catalog &&
        k.name.toLowerCase() === g.name.toLowerCase(),
    );
    if (!twin) continue;
    await mergeIn(w, twin.id, g.id, at);
    // Fully merged: out of the live names, so the parent's move below finds no clash.
    await w.change(catalogItems, eq(catalogItems.id, g.id), { deletedAt: at });
  }

  // What points at it as a brand or a format: logged lines, prices, saved meals' brand.
  await w.change(entryLines, eq(entryLines.productId, goneId), { productId: keepId });
  await w.change(entryLines, eq(entryLines.formatId, goneId), { formatId: keepId });
  await w.change(priceObservations, eq(priceObservations.formatId, goneId), {
    formatId: keepId,
  });
  await w.change(
    catalogParts,
    sql`${catalogParts.defaults}->>'preferredProduct' = ${goneId}`,
    {
      defaults: sql`jsonb_set(${catalogParts.defaults}, '{preferredProduct}', ${JSON.stringify(keepId)}::jsonb)`,
    } as never,
  );

  const moved = await w.change(entries, eq(entries.itemId, goneId), { itemId: keepId });
  const lines = await w.change(entryLines, eq(entryLines.itemId, goneId), {
    itemId: keepId,
  });
  await w.change(entryValues, eq(entryValues.refItemId, goneId), { refItemId: keepId });
  const steps = await w.change(cycleStepItems, eq(cycleStepItems.itemId, goneId), {
    itemId: keepId,
  });
  // Other items using it (a recipe's ingredient, a reference value, a variant, «Parti da»).
  await w.change(catalogParts, eq(catalogParts.partItemId, goneId), {
    partItemId: keepId,
  });
  await w.change(catalogValues, eq(catalogValues.refItemId, goneId), {
    refItemId: keepId,
  });
  await w.change(catalogItems, eq(catalogItems.parentId, goneId), { parentId: keepId });
  await w.change(catalogItems, eq(catalogItems.basedOnId, goneId), { basedOnId: keepId });

  // The kept one takes the values it lacked (a guide, a pattern), then the other's names.
  const values = await db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        sql`${catalogValues.itemId} in (${keepId}, ${goneId})`,
      ),
    );
  const has = new Set(values.filter((v) => v.itemId === keepId).map((v) => v.field));
  const take = values.filter(
    (v) =>
      v.itemId === goneId &&
      !has.has(v.field) &&
      v.field !== ALIASES &&
      v.field !== MERGED_INTO,
  );
  await w.add(
    catalogValues,
    take.map(({ userId: _u, ...v }) => ({ ...v, itemId: keepId })),
  );
  const aliasesOf = (id: string) =>
    (values.find((v) => v.itemId === id && v.field === ALIASES)?.text ?? "")
      .split("\n")
      .filter(Boolean);
  const aliases = [
    ...new Set([...aliasesOf(keepId), gone.name, ...aliasesOf(goneId)]),
  ].filter((a) => a !== keep.name);
  const text = aliases.join("\n");
  await w.put(catalogValues, { itemId: keepId, field: ALIASES, text }, { text });
  await w.put(
    catalogValues,
    { itemId: goneId, field: MERGED_INTO, refItemId: keepId },
    { refItemId: keepId, text: null, num: null, bool: null },
  );
  await w.change(catalogItems, eq(catalogItems.id, goneId), { archivedAt: at });
  return {
    moved: { entries: moved.length, lines: lines.length, plans: steps.length },
  };
}
