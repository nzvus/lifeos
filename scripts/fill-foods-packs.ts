/**
 * fill-foods' pack steps (his 12 Dec: «copiare e incollare questi [barcode] nei pasti che ci sono
 * già… aggiustare dei valori… anche di prezzi e confezione… vedendo poi i prezzi degli
 * scontrini»): a barcode put on a pack he has, a pack with no price yet, a receipt's purchase on a
 * pack that has prices already, and a food or brand renamed. Each step is kept when its effect is
 * there already, so a second run writes nothing.
 */
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../packages/core/src/db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entryLines,
  priceObservations,
} from "../packages/core/src/db/schema";
import { liveTwin } from "../packages/core/src/catalog/live";
import { isValidGtin } from "../packages/core/src/food/barcode";
import {
  createFormat,
  createProductFrom,
  packMade,
  setPackPrice,
  setPackSize,
} from "../packages/core/src/food/edit";
import type { Owner } from "../packages/core/src/identity/owner";
import { ownedBy } from "../packages/core/src/identity/owner";
import { act } from "../packages/core/src/verbs";
import { F } from "../packages/kit/src/format";

/** A pack found by its name («gnocchi») or, with no name, by its size. */
type PackRef = { cibo: string; marca: string; pack?: string; size?: number };
export type Packs = {
  /** A barcode put on a pack that has none (the app's own shape: one `barcode` text value). */
  barcodes?: (PackRef & { barcode: string; why: string })[];
  /** A pack with no price yet (its brand made when missing, from the food's label, PAT-17). */
  packs?: {
    cibo: string;
    marca: string;
    size: number;
    unit: "g" | "ml";
    barcode?: string;
    why: string;
  }[];
  /** A receipt's purchase, added even when the pack has prices (the app's own «manual» price). */
  purchases?: (PackRef & { cents: number; day: string; source: string })[];
  /**
   * A pack named with a word takes its weight for a name (W-201: «impedisci di mettere nomi e
   * lettere ma solo numeri […] e trasferisci la cosa nella marca, cioè usiamo due marche
   * diverse»). With `to` it moves to a marca of that name, made from its own marca's values;
   * its price, barcode and lines go with it. `size` only where the pack has none.
   */
  packWords?: (PackRef & { pack: string; to?: string; why: string })[];
  /** A food (no brand) or a brand renamed, through the edit verb. */
  renames?: { cibo: string; marca?: string; to: string; why: string }[];
};

type Item = { id: string; name: string; catalog: string; parentId: string | null };
type Step = { what: string; run: (tx: Db) => Promise<void> };

/** A name compared without case or the kind of space. */
export const norm = (s: string) =>
  s
    .replace(/[\s\u00a0]+/g, " ")
    .trim()
    .toLowerCase();
/** The live marca of a food, or pack of a marca, of that name. */
export const under = (items: Item[], catalog: string, parentId: string, name: string) =>
  items.find(
    (i) =>
      i.catalog === catalog && i.parentId === parentId && norm(i.name) === norm(name),
  );

/** A pack under another marca of its food, with the lines and the saved meals that name it. */
async function movePack(tx: Db, owner: Owner, packId: string, brandId: string) {
  await tx
    .update(catalogItems)
    .set({ parentId: brandId })
    .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, packId)));
  await tx
    .update(entryLines)
    .set({ productId: brandId })
    .where(and(ownedBy(entryLines, owner), eq(entryLines.formatId, packId)));
  await tx
    .update(catalogParts)
    .set({
      defaults: sql`${catalogParts.defaults} || ${JSON.stringify({ preferredProduct: brandId })}::jsonb`,
    })
    .where(
      and(
        ownedBy(catalogParts, owner),
        sql`${catalogParts.defaults}->>'preferredFormat' = ${packId}`,
      ),
    );
}

export async function packSteps(
  db: Db,
  owner: Owner,
  data: Packs,
  ctx: {
    items: Item[];
    cibi: ReadonlyMap<string, Item>;
    has: ReadonlyMap<string, ReadonlyMap<string, string | null>>;
    /** A new brand from its food's label values, each with its source (W-201); its id. */
    makeBrand: (tx: Db, foodId: string, name: string) => Promise<string>;
  },
  out: { steps: Step[]; kept: string[]; missing: Set<string> },
) {
  const { items, cibi: foods, has } = ctx;
  const { steps, kept, missing } = out;
  const brandOf = (food: string, brand: string) => {
    const c = foods.get(food.toLowerCase());
    if (!c) return { c: undefined, b: undefined };
    return { c, b: under(items, "product", c.id, brand) };
  };
  const packOf = (r: PackRef) => {
    const { c, b } = brandOf(r.cibo, r.marca);
    if (!c) missing.add(r.cibo);
    if (!b) return undefined;
    return items.find(
      (i) =>
        i.catalog === "format" &&
        i.parentId === b.id &&
        (r.pack
          ? norm(i.name) === norm(r.pack)
          : Number(has.get(i.id)?.get("size")) === r.size),
    );
  };
  const label = (r: PackRef) => `${r.cibo} › ${r.marca} › ${r.pack ?? r.size}`;
  /** Every barcode a live pack or food holds, and on what. */
  const codes = new Map<string, string>();
  for (const i of items) {
    const code = has.get(i.id)?.get("barcode");
    if (code) codes.set(code, i.name);
  }

  for (const r of data.renames ?? []) {
    const { c, b } = r.marca
      ? brandOf(r.cibo, r.marca)
      : { c: foods.get(r.cibo.toLowerCase()), b: undefined };
    const it = r.marca ? b : c;
    if (!c) missing.add(r.cibo);
    if (!it) {
      kept.push(
        `${r.cibo}${r.marca ? ` › ${r.marca}` : ""}: not there (renamed already?)`,
      );
      continue;
    }
    steps.push({
      what: `RENAME ${r.cibo}${r.marca ? ` › ${r.marca}` : ""} → «${r.to}»  [${r.why}]`,
      run: async (tx) => {
        const x = await act(tx, owner, "edit", r.marca ? "product" : "food", it.id, {
          name: r.to,
        });
        if (!x.ok) throw new Error(`rename ${it.name}: ${x.refused}`);
      },
    });
  }

  for (const r of data.packWords ?? []) {
    const { c, b } = brandOf(r.cibo, r.marca);
    const pack = packOf(r);
    if (!c || !b || !pack) {
      kept.push(`${label(r)}: no such pack (named by its weight already?)`);
      continue;
    }
    const own = Number(has.get(pack.id)?.get("size") ?? 0);
    const size = own > 0 ? own : r.size;
    if (!size) {
      kept.push(`${label(r)}: no size, to read on the pack (kept)`);
      continue;
    }
    const name = F.num(size, String(has.get(pack.id)?.get("unit") ?? "g"));
    steps.push({
      what: `PACK ${label(r)} → ${r.to ? `marca «${r.to}», ` : ""}«${name}»  [${r.why}]`,
      run: async (tx) => {
        if (r.to) {
          const made = await createProductFrom(tx, owner, c.id, r.to, b.id);
          const to =
            typeof made === "string"
              ? await liveTwin(tx, owner, "product", r.to, c.id)
              : made.id;
          if (!to) throw new Error(`${label(r)}: marca «${r.to}» ${String(made)}`);
          await movePack(tx, owner, pack.id, to);
        }
        if ((await setPackSize(tx, owner, pack.id, String(size), name)) !== true)
          throw new Error(`${label(r)}: gone, or «${name}» is no weight`);
      },
    });
  }

  for (const r of data.barcodes ?? []) {
    if (!isValidGtin(r.barcode))
      throw new Error(`${label(r)}: ${r.barcode} fails its check digit`);
    const pack = packOf(r);
    if (!pack) {
      kept.push(`${label(r)}: no such pack (not changed)`);
      continue;
    }
    const mine = has.get(pack.id)?.get("barcode");
    if (mine === r.barcode) {
      kept.push(`${label(r)}: barcode ${r.barcode} already`);
      continue;
    }
    if (mine) {
      kept.push(`${label(r)}: has barcode ${mine}, not ${r.barcode} (kept, look)`);
      continue;
    }
    const other = codes.get(r.barcode);
    if (other) {
      kept.push(`${label(r)}: ${r.barcode} is on «${other}» already (kept, look)`);
      continue;
    }
    codes.set(r.barcode, pack.name);
    steps.push({
      what: `BARCODE ${label(r)} = ${r.barcode}  [${r.why}]`,
      run: async (tx) => {
        await tx.insert(catalogValues).values({
          userId: owner.id,
          itemId: pack.id,
          field: "barcode",
          text: r.barcode,
        });
      },
    });
  }

  for (const p of data.packs ?? []) {
    if (p.barcode && !isValidGtin(p.barcode))
      throw new Error(`${p.cibo}: ${p.barcode} fails its check digit`);
    const { c, b } = brandOf(p.cibo, p.marca);
    if (!c) {
      missing.add(p.cibo);
      continue;
    }
    const name = F.num(p.size, p.unit);
    const twin = b && under(items, "format", b.id, name);
    if (twin) {
      kept.push(`${p.cibo} › ${p.marca} › ${name}: there already`);
      continue;
    }
    if (p.barcode && codes.has(p.barcode)) {
      kept.push(
        `${p.cibo} › ${p.marca}: ${p.barcode} is on «${codes.get(p.barcode)}» already`,
      );
      continue;
    }
    if (p.barcode) codes.set(p.barcode, name);
    steps.push({
      what:
        `NEW pack ${p.cibo} › ${p.marca}${b ? "" : " (new marca)"} › ${name}` +
        `${p.barcode ? ` barcode ${p.barcode}` : ""}  [${p.why}]`,
      run: async (tx) => {
        const brandId = b?.id ?? (await ctx.makeBrand(tx, c.id, p.marca));
        const made = await createFormat(tx, owner, brandId, {
          name,
          unit: p.unit,
          size: String(p.size),
          barcode: p.barcode ?? null,
        });
        if (!packMade(made)) throw new Error(`${p.cibo} ${name}: ${made}`);
      },
    });
  }

  for (const p of data.purchases ?? []) {
    const pack = packOf(p);
    if (!pack) {
      kept.push(`${label(p)}: no such pack (no price written)`);
      continue;
    }
    const [same] = await db
      .select({ cents: priceObservations.cents })
      .from(priceObservations)
      .where(
        and(
          ownedBy(priceObservations, owner),
          eq(priceObservations.formatId, pack.id),
          eq(priceObservations.day, p.day),
          eq(priceObservations.cents, p.cents),
        ),
      );
    if (same) {
      kept.push(`${label(p)}: ${(p.cents / 100).toFixed(2)} € on ${p.day} already`);
      continue;
    }
    steps.push({
      what: `PRICE ${label(p)} = ${(p.cents / 100).toFixed(2)} € on ${p.day}  [${p.source}]`,
      run: async (tx) => {
        const r = await setPackPrice(tx, owner, pack.id, p.cents, p.day);
        if (r === "gone") throw new Error(`${label(p)}: gone`);
      },
    });
  }
}
