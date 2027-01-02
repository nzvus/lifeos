/**
 * Fills his foods's empty kinds and micros per 100 from a data file whose every number names its
 * source, and adds brands that carry their own (his 26 Nov, R-312: «aggiusti gli ingredienti
 * completando tutti i campi di ognuno», a «cotte» brand «così che considero meno vitamine»).
 * Never overwrites a value he has: a field with a value is kept and listed. A brand starts from
 * its food's label values (PAT-17: then only its differences, the estimates, are its own).
 * Dry run by default: it prints what it would write and each voto that would appear, go or move
 * (`fill-scores.ts`, W-241); --write writes it, in one transaction.
 * Running it twice writes nothing the second time.
 *
 * The food's water too (W-201, W-248), its edible share, and a pack's own label (`pack`, W-201),
 * as any other field.
 *
 * Also (Q-118, W-35, 30 Nov): makes the foods he bought that do not exist yet, archives the foods he
 * named (never deletes: «ripristina» undoes it), and gives a new pack its barcode.
 * And (his 12 Dec): a barcode on a pack he has, a pack with no price, a receipt's purchase on a
 * pack priced already, a food or brand renamed (`fill-foods-packs.ts`).
 *
 *   npm run fill:foods -- <data.json> --email <email> [--write]
 */
import { readFileSync } from "node:fs";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  priceObservations,
} from "../packages/core/src/db/schema";
import { liveTwin } from "../packages/core/src/catalog/live";
import { addEntryLine, removeEntryLine } from "../packages/core/src/entries/write";
import { SNAPSHOT_FIELDS } from "../packages/core/src/food/choices";
import { EDIBLE_FIELD } from "../packages/core/src/food/edible";
import { ICONS } from "../packages/kit/src/icons.generated";
import { F } from "../packages/kit/src/format";
import {
  createFood,
  createFormat,
  createProduct,
  joinPack,
  labelCopy,
  packMade,
  setEstimate,
  setPackPrice,
  setPackSize,
} from "../packages/core/src/food/edit";
import { WATER_FIELD } from "../packages/core/src/food/water";
import { keepSaid, readFrom } from "../packages/core/src/catalog/keep-past";
import { act } from "../packages/core/src/verbs";
import { call, defineVerb } from "../packages/core/src/verbs/door";
import { ownerByEmailForLocalScript } from "../packages/core/src/identity/local-admin";
import { ownedBy } from "../packages/core/src/identity/owner";
import type { Data } from "./fill-foods-data";
import { unitSteps } from "./fill-foods-units";
import { packSteps } from "./fill-foods-packs";
import { namesARow, unsourced } from "./fill-sources";
import { faults, held, lookUp, said, sources } from "./food-values";
import { readScores, scoreLines } from "./fill-scores";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const file = args[0];
const email = opt("--email");
const write = args.includes("--write");
if (!file || !email) {
  console.error("usage: fill-foods <data.json> --email <email> [--write]");
  process.exit(2);
}
const db = process.env.DATABASE_URL
  ? createDb(process.env.DATABASE_URL)
  : process.env.PGLITE_DIR
    ? await createLocalDb(process.env.PGLITE_DIR)
    : null;
if (!db) {
  console.error("set DATABASE_URL or PGLITE_DIR (.env.local)");
  process.exit(2);
}
const owner = await ownerByEmailForLocalScript(db, email);
if (!owner) {
  console.error("no account with that email");
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, "utf8")) as Data;
// W-205: every value names its row (a database id, a barcode, a label photo, his word).
const guessed = unsourced(data);
if (guessed.length) {
  console.error(
    `${guessed.length} values name no row (W-205):\n  ` + guessed.join("\n  "),
  );
  process.exit(1);
}

// W-201, W-282 (4): and each number is what its row gives, each label makes its own sum.
const looked = lookUp({ file, ...data }, sources());
const wrong = [
  ...looked.refused,
  ...faults(held([{ file, ...data }]), sources()).filter((f) => f.kind === "sum"),
];
if (wrong.length) {
  console.error(
    `${wrong.length} values do not hold (scripts/food-values.ts):\n  ` +
      wrong.map(said).join("\n  "),
  );
  process.exit(1);
}

/** His live foods and brands, by name (a brand as «cibo › marca»). */
const items = await db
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
      inArray(catalogItems.catalog, ["food", "product", "format"]),
      isNull(catalogItems.deletedAt),
      isNull(catalogItems.archivedAt),
    ),
  );
const knownFoods = new Map(
  items.filter((i) => i.catalog === "food").map((i) => [i.name.toLowerCase(), i]),
);
/** The foods this run makes: named now, their id known only once made (in the transaction). */
const made = new Map<string, string>();
const planned = new Set(
  (data.foods ?? [])
    .filter((f) => !knownFoods.has(f.name.toLowerCase()))
    .map((f) => f.name.toLowerCase()),
);
/** A live food, or one this run makes (its id read when its step runs). */
const foodOf = (name: string) => {
  const c = knownFoods.get(name.toLowerCase());
  if (c) return { id: () => c.id, isNew: false };
  if (planned.has(name.toLowerCase()))
    return {
      id: () => {
        const id = made.get(name.toLowerCase());
        if (!id) throw new Error(`${name}: not made yet`);
        return id;
      },
      isNew: true,
    };
  return undefined;
};
/** A name compared without case or the kind of space. */
const norm = (s: string) =>
  s
    .replace(/[\s\u00a0]+/g, " ")
    .trim()
    .toLowerCase();
const has = new Map<string, Map<string, string | null>>();
const sourceOf = new Map<string, { source: string; confidence: string }>();
for (const v of await db
  .select({
    itemId: catalogValues.itemId,
    field: catalogValues.field,
    num: catalogValues.num,
    text: catalogValues.text,
    source: catalogValues.source,
    confidence: catalogValues.confidence,
  })
  .from(catalogValues)
  .where(ownedBy(catalogValues, owner))) {
  if (!has.has(v.itemId)) has.set(v.itemId, new Map());
  sourceOf.set(`${v.itemId}:${v.field}`, v);
  // a number, or a text such as the group
  has.get(v.itemId)!.set(v.field, v.num ?? v.text);
}

/** A food's label values, so a new brand only differs by its own (PAT-17), each with its source. */
type Label = ReturnType<typeof labelCopy>;
const labelOf = (cId: string): Label =>
  labelCopy(
    [...(has.get(cId) ?? [])].map(([field, num]) => ({
      field,
      num,
      ...sourceOf.get(`${cId}:${field}`)!,
    })),
  );

type Tx = NonNullable<typeof db>;
/** A new brand of a food, from its food's label unless it has its own; its id. */
const makeBrand = async (tx: Tx, foodId: string, name: string, own?: Label) => {
  const from = own ?? labelOf(foodId);
  const r = await createProduct(tx, owner, foodId, name, from.values, from.sources);
  if (typeof r === "string") throw new Error(`marca ${name}: ${r}`);
  return r.id;
};
type Step = { what: string; run: (tx: Tx) => Promise<void> };
const steps: Step[] = [];
const kept: string[] = [];
const missing = new Set<string>();
const as = (source: string) => ({ source, confidence: "0.8" });

/**
 * A food's or marca's water per 100 g (W-201, W-248): no screen writes it, so the app's own verbs
 * refuse the field; here it goes through the same door, so the list of changes holds it (ADR-0070).
 */
const setWaterVerb = defineVerb({
  name: "fillWater",
  input: z.object({
    itemId: z.string(),
    num: z.coerce.number().min(0).max(100).nullable(),
    source: z.string(),
  }),
  write: async (w, { itemId, num, source }) => {
    const [item] = await w.db
      .select()
      .from(catalogItems)
      .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, itemId)));
    await keepSaid(w, item ? readFrom(item) : [], async () => {
      await w.drop(
        catalogValues,
        and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, WATER_FIELD))!,
      );
      if (num !== null)
        await w.add(catalogValues, [
          { itemId, field: WATER_FIELD, num: String(num), ...as(source) },
        ]);
    });
  },
});
type Holder = { id: string; at: string; type: "food" | "product" | "format" };
const EDITED = new Set<string>([...SNAPSHOT_FIELDS, EDIBLE_FIELD]);
/**
 * One value written, or with null taken out: a label's or the edible share by the edit verb, the
 * water by its own, a kind or a micro as an estimate; each keeps its source.
 */
const setValue = async (
  tx: Tx,
  { id, at, type }: Holder,
  field: string,
  num: string | null,
  source: string,
) => {
  if (EDITED.has(field)) {
    const r = await act(tx, owner, "edit", type, id, {
      values: { [field]: num === null ? null : Number(num) },
      sources: { [field]: as(source) },
    });
    if (!r.ok) throw new Error(`${at} ${field}: ${r.refused}`);
    return;
  }
  const r =
    field === WATER_FIELD
      ? await call(tx, owner, setWaterVerb, { itemId: id, num, source })
      : await setEstimate(tx, owner, id, field, num, as(source));
  if (r === "gone" || r === "field") throw new Error(`${at} ${field}: ${r}`);
};

for (const r of data.restore ?? []) {
  if (knownFoods.has(r.cibo.toLowerCase())) {
    kept.push(`${r.cibo}: live already (kept)`);
    continue;
  }
  const [a] = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "food"),
        isNull(catalogItems.deletedAt),
        sql`lower(${catalogItems.name}) = lower(${r.cibo})`,
      ),
    )
    .limit(1);
  if (!a) {
    missing.add(r.cibo);
    continue;
  }
  // the steps after this one see it live
  knownFoods.set(a.name.toLowerCase(), { ...a, catalog: "food" });
  steps.push({
    what: `RESTORE ${r.cibo}  [${r.why}]`,
    run: async (tx) => {
      const x = await act(tx, owner, "restore", "food", a.id, {});
      if (!x.ok) throw new Error(`${r.cibo} restore: ${x.refused}`);
    },
  });
}

/** A live food, its live marca or that one's pack when named, and what to call it. */
const holderOf = (r: { cibo: string; marca?: string; pack?: string }) => {
  if (r.pack && !r.marca) throw new Error(`${r.cibo} › ${r.pack}: a pack with no marca`);
  const under = (catalog: string, parentId: string | undefined, name: string) =>
    items.find(
      (i) =>
        i.catalog === catalog && i.parentId === parentId && norm(i.name) === norm(name),
    );
  let c = knownFoods.get(r.cibo.toLowerCase());
  if (r.marca) c = c && under("product", c.id, r.marca);
  if (r.pack) c = c && under("format", c.id, r.pack);
  const at = [r.cibo, r.marca, r.pack].filter(Boolean).join(" › ");
  const type: Holder["type"] = r.pack ? "format" : r.marca ? "product" : "food";
  return { at, c, type };
};

for (const l of data.label ?? []) {
  const { c, at, type } = holderOf(l);
  if (!c) {
    missing.add(at);
    continue;
  }
  const mine = new Map(has.get(c.id) ?? []);
  const diff = Object.entries(l.values).filter(
    ([k, v]) =>
      Number(mine.get(k) ?? NaN) !== Number(v) ||
      // the same number with no source gets the label's (W-201)
      !namesARow(sourceOf.get(`${c.id}:${k}`)?.source ?? ""),
  );
  if (diff.length === 0) {
    kept.push(`${at}: label as the photo already`);
    continue;
  }
  // the moved lines below take these values (their snapshot)
  for (const [k, v] of diff) {
    if (!has.has(c.id)) has.set(c.id, new Map());
    has.get(c.id)!.set(k, v);
    sourceOf.set(`${c.id}:${k}`, as(l.source));
  }
  steps.push({
    what:
      `LABEL ${at}: ` +
      diff
        .map(([k, v]) => `${k} ${mine.get(k) == null ? "–" : Number(mine.get(k))} → ${v}`)
        .join(", ") +
      `  [${l.source}]`,
    run: async (tx) => {
      const r = await act(tx, owner, "edit", type, c.id, {
        values: Object.fromEntries(diff.map(([k, v]) => [k, Number(v)])),
        sources: Object.fromEntries(diff.map(([k]) => [k, as(l.source)])),
      });
      if (!r.ok) throw new Error(`${at} label: ${r.refused}`);
    },
  });
}

for (const d of data.dropPacks ?? []) {
  const c = knownFoods.get(d.cibo.toLowerCase());
  const brand = c
    ? items.find(
        (i) =>
          i.catalog === "product" &&
          i.parentId === c.id &&
          i.name.toLowerCase() === d.marca.toLowerCase(),
      )
    : undefined;
  const pack = brand
    ? items.find(
        (i) =>
          i.catalog === "format" &&
          i.parentId === brand.id &&
          Number(has.get(i.id)?.get("size")) === d.size,
      )
    : undefined;
  if (!pack) {
    kept.push(`${d.cibo} › ${d.marca} ${d.size}: no such pack (gone already)`);
    continue;
  }
  steps.push({
    what: `DELETE pack ${d.cibo} › ${d.marca} › ${pack.name}  [${d.why}]`,
    run: async (tx) => {
      await tx
        .delete(priceObservations)
        .where(
          and(ownedBy(priceObservations, owner), eq(priceObservations.formatId, pack.id)),
        );
      const r = await act(tx, owner, "delete", "format", pack.id, {});
      if (!r.ok) throw new Error(`${d.cibo} pack: ${r.refused}`);
    },
  });
}

/** A live brand of a live food, and its live packs, by name. */
const packsOf = (food: string, brandName: string) => {
  const c = knownFoods.get(food.toLowerCase());
  const brand = c
    ? items.find(
        (i) =>
          i.catalog === "product" &&
          i.parentId === c.id &&
          i.name.toLowerCase() === brandName.toLowerCase(),
      )
    : undefined;
  return brand
    ? items.filter((i) => i.catalog === "format" && i.parentId === brand.id)
    : undefined;
};
const sizeOf = (id: string) => Number(has.get(id)?.get("size") ?? NaN);

for (const j of data.joinPacks ?? []) {
  const packs = packsOf(j.cibo, j.marca);
  const sizeless = packs?.filter((p) => !(sizeOf(p.id) > 0)) ?? [];
  const into = packs?.find((p) => sizeOf(p.id) === j.into);
  if (sizeless.length !== 1 || !into) {
    kept.push(
      `${j.cibo} › ${j.marca}: ${sizeless.length} sizeless, ${into ? "a" : "no"} ${j.into} pack (joined already?)`,
    );
    continue;
  }
  const from = sizeless[0]!;
  steps.push({
    what:
      `JOIN ${j.cibo} › ${j.marca}: «${from.name}» (barcode ${has.get(from.id)?.get("barcode") ?? "–"})` +
      ` into «${into.name}», «${from.name}» deleted  [${j.why}]`,
    run: async (tx) => {
      const r = await joinPack(tx, owner, from.id, into.id);
      if (r !== "joined") throw new Error(`${j.cibo} › ${j.marca}: ${r}`);
    },
  });
}

for (const z of data.packSizes ?? []) {
  const pack = packsOf(z.cibo, z.marca)?.find((p) => norm(p.name) === norm(z.pack));
  if (!pack) {
    kept.push(`${z.cibo} › ${z.marca} › ${z.pack}: no such pack (sized already?)`);
    continue;
  }
  if (sizeOf(pack.id) > 0) {
    kept.push(`${z.cibo} › ${z.marca} › ${z.pack}: has a size (kept)`);
    continue;
  }
  const unit = String(has.get(pack.id)?.get("unit") ?? "g");
  const name = F.num(z.size, unit);
  // the prices below find it by its new size or name
  if (!has.has(pack.id)) has.set(pack.id, new Map());
  has.get(pack.id)!.set("size", String(z.size));
  const was = pack.name;
  pack.name = name;
  steps.push({
    what: `SIZE ${z.cibo} › ${z.marca} › «${was}» → «${name}» (${z.size} ${unit})  [${z.why}]`,
    run: async (tx) => {
      if ((await setPackSize(tx, owner, pack.id, String(z.size), name)) !== true)
        throw new Error(`${z.cibo} › ${z.pack}: gone, or «${name}» is no weight`);
    },
  });
}

for (const m of data.moveLines ?? []) {
  const from = knownFoods.get(m.from.toLowerCase());
  const to = knownFoods.get(m.to.toLowerCase());
  if (!from || !to) {
    missing.add(from ? m.to : m.from);
    continue;
  }
  const lines = await db
    .select({
      entryId: entryLines.entryId,
      lineId: entryLines.id,
      q: entryLines.quantity,
    })
    .from(entryLines)
    .innerJoin(entries, eq(entries.id, entryLines.entryId))
    .where(
      and(
        ownedBy(entryLines, owner),
        eq(entryLines.itemId, from.id),
        eq(entries.day, m.day),
        isNull(entries.deletedAt),
      ),
    );
  if (lines.length === 0) {
    kept.push(`${m.from} on ${m.day}: no righe (moved already)`);
    continue;
  }
  for (const l of lines)
    steps.push({
      what: `MOVE riga ${m.day} ${m.from} ${Number(l.q)} g → ${m.to}  [${m.why}]`,
      run: async (tx) => {
        const was = await removeEntryLine(tx, owner, l.entryId, l.lineId);
        if (!was) throw new Error(`${m.day} riga ${l.lineId}: not removed`);
        const now = has.get(to.id);
        const per100 = Object.fromEntries(
          Object.keys(was.per100).flatMap((k) => {
            const v = now?.get(k);
            return v === undefined || v === null ? [] : [[k, String(Number(v))]];
          }),
        );
        if (was.per100.cents !== undefined && m.cents) per100.cents = m.cents;
        const made = await addEntryLine(tx, owner, l.entryId, {
          ...was,
          itemId: to.id,
          productId: null,
          name: to.name,
          per100,
        });
        if (!made) throw new Error(`${m.day} riga: not added back`);
      },
    });
}

for (const f of data.foods ?? []) {
  if (knownFoods.has(f.name.toLowerCase())) {
    kept.push(`${f.name}: already a cibo (kept)`);
    continue;
  }
  if (!(f.group in ICONS.foodGroups)) throw new Error(`${f.name}: no group «${f.group}»`);
  steps.push({
    what:
      `NEW cibo ${f.name} (${f.unit}, ${f.group}): ` +
      Object.entries(f.label)
        .map(([k, v]) => `${k} ${v}`)
        .join(", ") +
      `  [${f.source}]`,
    run: async (tx) => {
      const r = await createFood(tx, owner, f.name, f.unit, {});
      if (r === "taken") throw new Error(`${f.name}: taken`);
      made.set(f.name.toLowerCase(), r.id);
      const e = await act(tx, owner, "edit", "food", r.id, {
        values: {
          ...Object.fromEntries(Object.entries(f.label).map(([k, v]) => [k, Number(v)])),
          group: f.group,
        },
        sources: Object.fromEntries(Object.keys(f.label).map((k) => [k, as(f.source)])),
      });
      if (!e.ok) throw new Error(`${f.name}: ${e.refused}`);
    },
  });
}

await unitSteps(db, owner, data.units ?? [], knownFoods, {
  steps,
  kept,
  missing,
} as never);

for (const a of data.archive ?? []) {
  const c = knownFoods.get(a.cibo.toLowerCase());
  if (!c) {
    kept.push(`${a.cibo}: no live cibo of that name (already archived or gone)`);
    continue;
  }
  steps.push({
    what: `ARCHIVE ${a.cibo}  [${a.why}]`,
    run: async (tx) => {
      const r = await act(tx, owner, "archive", "food", c.id, {});
      if (!r.ok) throw new Error(`${a.cibo} archive: ${r.refused}`);
    },
  });
}

for (const f of data.fill) {
  const c = foodOf(f.cibo);
  if (!c) {
    missing.add(f.cibo);
    continue;
  }
  const mine = c.isNew ? undefined : has.get(c.id())?.get(f.field);
  if (mine !== undefined) {
    kept.push(`${f.cibo} · ${f.field} = ${mine} (kept)`);
    continue;
  }
  steps.push({
    what: `${f.cibo} · ${f.field} = ${f.num}  [${f.source}]`,
    run: (tx) =>
      setValue(tx, { id: c.id(), at: f.cibo, type: "food" }, f.field, f.num, f.source),
  });
}

for (const k of data.correct ?? []) {
  const { c, at, type } = holderOf(k);
  if (!c) {
    missing.add(at);
    continue;
  }
  const now = has.get(c.id)?.get(k.field);
  const from = sourceOf.get(`${c.id}:${k.field}`)?.source;
  if (from !== k.was) {
    kept.push(
      `${at} · ${k.field} = ${now ?? "–"} (${
        from === k.source || (now === undefined && k.num === null)
          ? "corrected"
          : "not Claude's fill"
      }: kept)`,
    );
    continue;
  }
  steps.push({
    what: `${at} · ${k.field}: ${now} → ${k.num ?? "none"}  [${k.source}]`,
    run: (tx) => setValue(tx, { id: c.id, at, type }, k.field, k.num, k.source),
  });
}

for (const b of data.brands) {
  const c = foodOf(b.cibo);
  if (!c) {
    missing.add(b.cibo);
    continue;
  }
  const twin = items.find(
    (i) =>
      !c.isNew &&
      i.catalog === "product" &&
      i.parentId === c.id() &&
      i.name.toLowerCase() === b.name.toLowerCase(),
  );
  const own = twin ? has.get(twin.id) : undefined;
  const todo = Object.entries(b.estimates).filter(
    ([field]) => own?.get(field) === undefined,
  );
  if (twin && todo.length === 0) {
    kept.push(`${b.cibo} › ${b.name}: already there`);
    continue;
  }
  steps.push({
    what:
      `${b.cibo} › ${b.name}: ${twin ? "fill" : "new marca,"} ` +
      (b.label && !twin
        ? "label " +
          Object.entries(b.label)
            .map(([k, v]) => `${k} ${v}`)
            .join(", ") +
          "; "
        : "") +
      todo.map(([k, v]) => `${k} ${v.num}`).join(", "),
    run: async (tx) => {
      let id = twin?.id;
      if (!id) {
        const read = as(b.labelSource!);
        const sources = Object.fromEntries(
          Object.keys(b.label ?? {}).map((k) => [k, read]),
        );
        const own = b.label && { values: b.label, sources };
        id = await makeBrand(tx, c.id(), b.name, own);
      }
      const holder: Holder = { id, at: b.name, type: "product" };
      for (const [field, v] of todo) await setValue(tx, holder, field, v.num, v.source);
    },
  });
}

for (const g of data.groups ?? []) {
  const c = knownFoods.get(g.cibo.toLowerCase());
  if (!c) {
    missing.add(g.cibo);
    continue;
  }
  if (!(g.group in ICONS.foodGroups)) throw new Error(`${g.cibo}: no group «${g.group}»`);
  const mine = has.get(c.id)?.get("group");
  if (mine !== undefined && mine !== null && mine !== "?") {
    kept.push(`${g.cibo} · group = ${mine} (kept)`);
    continue;
  }
  steps.push({
    what: `${g.cibo} · group = ${g.group}  [${g.source}]`,
    run: async (tx) => {
      const r = await act(tx, owner, "edit", "food", c.id, {
        values: { group: g.group },
      });
      if (!r.ok) throw new Error(`${g.cibo} group: ${r.refused}`);
    },
  });
}

await packSteps(db, owner, data, { items, cibi: knownFoods, has, makeBrand }, {
  steps,
  kept,
  missing,
} as never);

const pricedPacks = new Set(
  (
    await db
      .select({ formatId: priceObservations.formatId })
      .from(priceObservations)
      .where(ownedBy(priceObservations, owner))
  ).map((p) => p.formatId),
);
/** A pack's name as the app writes it (`food-actions.ts`: `F.num(size, unit)`). */
const packName = (size: number, unit: string) => F.num(size, unit);
for (const p of data.prices ?? []) {
  const c = foodOf(p.cibo);
  if (!c) {
    missing.add(p.cibo);
    continue;
  }
  const brand = items.find(
    (i) =>
      !c.isNew &&
      i.catalog === "product" &&
      i.parentId === c.id() &&
      i.name.toLowerCase() === p.marca.toLowerCase(),
  );
  const name = packName(p.size, p.unit);
  const pack = brand
    ? items.find(
        (i) =>
          i.catalog === "format" &&
          i.parentId === brand.id &&
          (p.pack
            ? norm(i.name) === norm(p.pack)
            : // by its size: the app names packs «4.000 g», «1 l», «gnocchi»
              Number(has.get(i.id)?.get("size")) === p.size ||
              norm(i.name) === norm(name)),
      )
    : undefined;
  if (pack && pricedPacks.has(pack.id)) {
    kept.push(`${p.cibo} › ${p.marca} ${name}: has a price (kept)`);
    continue;
  }
  steps.push({
    what:
      `${p.cibo} › ${p.marca}${brand ? "" : " (new marca)"} ${p.pack ?? name}${pack ? "" : " (new pack)"}` +
      `${p.barcode && !pack ? ` barcode ${p.barcode}` : ""}` +
      ` = ${(p.cents / 100).toFixed(2)} € on ${p.day}  [${p.source}]`,
    run: async (tx) => {
      let brandId: string | null | undefined =
        brand?.id ??
        // a brand an earlier step of this run made (its brands list)
        (await liveTwin(tx, owner, "product", p.marca, c.id()));
      if (!brandId) brandId = await makeBrand(tx, c.id(), p.marca);
      let packId = pack?.id;
      if (!packId) {
        const made = await createFormat(tx, owner, brandId, {
          name,
          unit: p.unit,
          size: String(p.size),
          barcode: p.barcode ?? null,
        });
        if (!packMade(made)) throw new Error(`${p.cibo} ${name}: ${made}`);
        packId = made;
      }
      const r = await setPackPrice(tx, owner, packId, p.cents, p.day);
      if (r === "gone") throw new Error(`${p.cibo} ${name}: gone`);
    },
  });
}

/** What the steps do to the voti (W-241): run for real in a transaction that is always undone. */
async function scoresAfter(): Promise<string[]> {
  let lines: string[] = [];
  const undone = new Error("dry run");
  await db!
    .transaction(async (tx) => {
      const before = await readScores(tx as unknown as Tx, owner!);
      for (const s of steps) await s.run(tx as unknown as Tx);
      lines = scoreLines(before, await readScores(tx as unknown as Tx, owner!));
      throw undone;
    })
    .catch((e) => {
      if (e !== undone) throw e;
    });
  return lines;
}

for (const s of steps) console.log("+ " + s.what);
for (const k of kept) console.log("= " + k);
if (missing.size) console.log("? no cibo named: " + [...missing].join(", "));
const kinds = looked.unproven.map((h) => h.kind);
const unproven = [...new Set(kinds)]
  .map((kind) => `${kind} ${kinds.filter((k) => k === kind).length}`)
  .join(", ");
console.log(
  `${looked.unproven.length} of the file's ${looked.values.length} values have no table here to prove them` +
    (unproven && `: ${unproven}`),
);
console.log(`${steps.length} to write, ${kept.length} kept as they are`);
if (!write) {
  if (steps.length) for (const l of await scoresAfter()) console.log(l);
  console.log("dry run: nothing written (add --write to write them)");
  process.exit(0);
}
await db.transaction(async (tx) => {
  for (const s of steps) await s.run(tx as unknown as Tx);
});
console.log("written");
process.exit(0);
