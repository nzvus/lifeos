/**
 * His old «varianti» of a pasto become **figli** (his 27 Nov, §333, R-333; Q-60 (a) by his «yc»:
 * «adesso esistono genitori e figli, non "versioni"»). Each pasto whose parent is a pasto
 * (ADR-0060's variant) gets the lines `variantAsKin` gives — the base × 1 and what it adds, or its
 * resolved lines when it removes or lowers a food — its parent link cleared and its base kept as
 * «parti da» (`based_on`). The foods each counts are checked equal before and after, pasto by
 * pasto; any difference stops the run. Nothing he logged changes (a voce keeps its own lines).
 * Dry run by default: it prints what it would write; --write writes it, in one transaction.
 * Running it twice writes nothing the second time.
 *
 *   npm run variants:kin -- --email <email> [--write]
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { createDb, createLocalDb } from "../src/core/db/client";
import { catalogItems, catalogParts } from "../src/core/db/schema";
import {
  expandParts,
  lineKey,
  resolveParts,
  variantAsKin,
  type FamilyItem,
  type Part,
} from "../src/core/catalog/family";
import { ownerByEmailForLocalScript } from "../src/core/identity/local-admin";
import { ownedBy } from "../src/core/identity/owner";

const args = process.argv.slice(2);
const at = args.indexOf("--email");
const email = at === -1 ? undefined : args[at + 1];
const write = args.includes("--write");
if (!email) {
  console.error("usage: variants-to-kin --email <email> [--write]");
  process.exit(2);
}
const db = process.env.DATABASE_URL
  ? createDb(process.env.DATABASE_URL)
  : process.env.V2_PGLITE_DIR
    ? await createLocalDb(process.env.V2_PGLITE_DIR)
    : null;
if (!db) {
  console.error("set DATABASE_URL or V2_PGLITE_DIR (.env.local)");
  process.exit(2);
}
const owner = await ownerByEmailForLocalScript(db, email);
if (!owner) {
  console.error("no account with that email");
  process.exit(1);
}

const pasti = await db
  .select({
    id: catalogItems.id,
    name: catalogItems.name,
    parentId: catalogItems.parentId,
  })
  .from(catalogItems)
  .where(
    and(
      ownedBy(catalogItems, owner),
      eq(catalogItems.catalog, "recipe"),
      isNull(catalogItems.deletedAt),
    ),
  );
const items = new Map<string, FamilyItem>(
  pasti.map((p) => [p.id, { id: p.id, catalog: "recipe", parentId: p.parentId }]),
);
const rows = pasti.length
  ? await db
      .select()
      .from(catalogParts)
      .where(
        and(
          ownedBy(catalogParts, owner),
          inArray(
            catalogParts.itemId,
            pasti.map((p) => p.id),
          ),
        ),
      )
  : [];
const own = new Map<string, Part[]>();
for (const r of [...rows].sort((a, b) => a.position - b.position))
  own.set(r.itemId, [
    ...(own.get(r.itemId) ?? []),
    {
      partItemId: r.partItemId,
      quantity: r.quantity,
      unit: r.unit,
      defaults: r.defaults,
    },
  ]);
const partsOf = (id: string) => own.get(id) ?? [];
const named = new Map(
  (rows.length
    ? await db
        .select({ id: catalogItems.id, name: catalogItems.name })
        .from(catalogItems)
        .where(
          and(
            ownedBy(catalogItems, owner),
            inArray(catalogItems.id, [...new Set(rows.map((r) => r.partItemId))]),
          ),
        )
    : []
  ).map((x) => [x.id, x.name]),
);
const name = (id: string) => pasti.find((p) => p.id === id)?.name ?? named.get(id) ?? id;

// What each pasto counts today, its variants resolved (the reading before the change).
const before = (id: string) =>
  expandParts(id, (x) => (items.has(x) ? resolveParts(x, items, partsOf) : null));
const totals = (ps: readonly Part[]) =>
  Object.fromEntries(ps.map((p) => [lineKey(p), Number(p.quantity ?? 0)]));

const variants = pasti.filter((p) => p.parentId && items.has(p.parentId));
// Every conversion from the state before any write, so a chain reads its old bases.
const plans = variants.map((v) => ({
  v,
  ...variantAsKin(
    v.parentId!,
    resolveParts(v.parentId!, items, partsOf),
    resolveParts(v.id, items, partsOf),
  ),
}));
// After: no parent links, each converted pasto its new lines.
const after = new Map(own);
for (const p of plans) after.set(p.v.id, p.lines);
const expandedAfter = (id: string) =>
  expandParts(id, (x) => (items.has(x) ? (after.get(x) ?? []) : null));

let bad = 0;
for (const p of plans) {
  const was = totals(before(p.v.id));
  const now = totals(expandedAfter(p.v.id));
  const keys = new Set([...Object.keys(was), ...Object.keys(now)]);
  const off = [...keys].filter((k) => Math.abs((was[k] ?? 0) - (now[k] ?? 0)) > 0.001);
  console.log(
    `${p.figlio ? "figlio" : "own lines"} · ${p.v.name} (of ${name(p.v.parentId!)}): ` +
      p.lines
        .map((l) => name(l.partItemId) + " " + (l.quantity ?? "") + (l.unit ?? ""))
        .join(", ") +
      (off.length ? "   ✗ DIFFERS: " + off.join(", ") : "   ✓ same foods"),
  );
  if (off.length) bad++;
}
// The other pasti must count the same too (one may hold a variant as a line).
for (const p of pasti) {
  if (plans.some((x) => x.v.id === p.id)) continue;
  const was = totals(before(p.id));
  const now = totals(expandedAfter(p.id));
  const keys = new Set([...Object.keys(was), ...Object.keys(now)]);
  if ([...keys].some((k) => Math.abs((was[k] ?? 0) - (now[k] ?? 0)) > 0.001)) {
    console.log(`✗ ${p.name}: its foods would change`);
    bad++;
  }
}
console.log(`${plans.length} varianti; ${bad} with a difference`);
if (bad > 0) {
  console.error("stopped: a pasto would count other foods");
  process.exit(1);
}
if (!write || plans.length === 0) {
  console.log(
    plans.length
      ? "dry run: nothing written (add --write to write them)"
      : "nothing to do",
  );
  process.exit(0);
}
await db.transaction(async (tx) => {
  for (const p of plans) {
    await tx
      .delete(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, p.v.id)));
    if (p.lines.length)
      await tx.insert(catalogParts).values(
        p.lines.map((l, i) => ({
          userId: owner.id,
          itemId: p.v.id,
          position: i,
          partItemId: l.partItemId,
          quantity: l.quantity,
          unit: l.unit,
          defaults: l.defaults,
        })),
      );
    await tx
      .update(catalogItems)
      .set({ parentId: null, basedOnId: p.v.parentId })
      .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, p.v.id)));
  }
});
console.log(`written: ${plans.length} varianti are figli or pasti of their own`);
process.exit(0);
