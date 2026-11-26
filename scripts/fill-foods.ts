/**
 * Fills his cibi's empty kinds and micros per 100 from a data file whose every number names its
 * source, and adds marche that carry their own (his 26 Nov, R-312: «aggiusti gli ingredienti
 * completando tutti i campi di ognuno», a «cotte» marca «così che considero meno vitamine»).
 * Never overwrites a value he has: a field with a value is kept and listed. A marca starts from
 * its cibo's label values (PAT-17: then only its differences, the estimates, are its own).
 * Dry run by default: it prints what it would write; --write writes it, in one transaction.
 * Running it twice writes nothing the second time.
 *
 *   npm run fill:foods -- <data.json> --email <email> [--write]
 */
import { readFileSync } from "node:fs";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { createDb, createLocalDb } from "../src/core/db/client";
import { catalogItems, catalogValues } from "../src/core/db/schema";
import { SNAPSHOT_FIELDS } from "../src/core/food/choices";
import { createProduct, setEstimate } from "../src/core/food/edit";
import { act } from "../src/core/verbs";
import { ownerByEmailForLocalScript } from "../src/core/identity/local-admin";
import { ownedBy } from "../src/core/identity/owner";

type Value = { num: string; source: string };
type Data = {
  /** One value per cibo and field, filled only where his is empty. */
  fill: { cibo: string; field: string; num: string; source: string }[];
  /** A marca under a cibo, made when missing, with its own estimates. */
  brands: { cibo: string; name: string; estimates: Record<string, Value> }[];
};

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
const data = JSON.parse(readFileSync(file, "utf8")) as Data;

/** His live cibi and marche, by name (a marca as «cibo › marca»). */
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
      inArray(catalogItems.catalog, ["food", "product"]),
      isNull(catalogItems.deletedAt),
      isNull(catalogItems.archivedAt),
    ),
  );
const cibi = new Map(
  items.filter((i) => i.catalog === "food").map((i) => [i.name.toLowerCase(), i]),
);
const has = new Map<string, Map<string, string | null>>();
for (const v of await db
  .select({
    itemId: catalogValues.itemId,
    field: catalogValues.field,
    num: catalogValues.num,
  })
  .from(catalogValues)
  .where(ownedBy(catalogValues, owner))) {
  if (!has.has(v.itemId)) has.set(v.itemId, new Map());
  has.get(v.itemId)!.set(v.field, v.num);
}

type Tx = NonNullable<typeof db>;
type Step = { what: string; run: (tx: Tx) => Promise<void> };
const steps: Step[] = [];
const kept: string[] = [];
const missing = new Set<string>();
const as = (source: string) => ({ source, confidence: "0.8" });

for (const f of data.fill) {
  const c = cibi.get(f.cibo.toLowerCase());
  if (!c) {
    missing.add(f.cibo);
    continue;
  }
  const mine = has.get(c.id)?.get(f.field);
  if (mine !== undefined) {
    kept.push(`${f.cibo} · ${f.field} = ${mine} (kept)`);
    continue;
  }
  steps.push({
    what: `${f.cibo} · ${f.field} = ${f.num}  [${f.source}]`,
    run: async (tx) => {
      // a label value (fibre) through the edit verb, its source kept; a kind or micro as an estimate
      if ((SNAPSHOT_FIELDS as readonly string[]).includes(f.field)) {
        const r = await act(tx, owner, "edit", "food", c.id, {
          values: { [f.field]: Number(f.num) },
          sources: { [f.field]: as(f.source) },
        });
        if (!r.ok) throw new Error(`${f.cibo} ${f.field}: ${r.refused}`);
        return;
      }
      const r = await setEstimate(tx, owner, c.id, f.field, f.num, as(f.source));
      if (r === "gone" || r === "field") throw new Error(`${f.cibo} ${f.field}: ${r}`);
    },
  });
}

for (const b of data.brands) {
  const c = cibi.get(b.cibo.toLowerCase());
  if (!c) {
    missing.add(b.cibo);
    continue;
  }
  const twin = items.find(
    (i) =>
      i.catalog === "product" &&
      i.parentId === c.id &&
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
      todo.map(([k, v]) => `${k} ${v.num}`).join(", "),
    run: async (tx) => {
      let id = twin?.id;
      if (!id) {
        // its cibo's label values, so the marca only differs by its estimates (PAT-17)
        const label = Object.fromEntries(
          SNAPSHOT_FIELDS.flatMap((k) => {
            const n = has.get(c.id)?.get(k);
            return n === undefined || n === null ? [] : [[k, n]];
          }),
        );
        const made = await createProduct(tx, owner, c.id, b.name, label);
        if (typeof made === "string") throw new Error(`${b.cibo} › ${b.name}: ${made}`);
        id = made.id;
      }
      for (const [field, v] of todo) {
        const r = await setEstimate(tx, owner, id, field, v.num, as(v.source));
        if (r === "gone" || r === "field") throw new Error(`${b.name} ${field}: ${r}`);
      }
    },
  });
}

for (const s of steps) console.log("+ " + s.what);
for (const k of kept) console.log("= " + k);
if (missing.size) console.log("? no cibo named: " + [...missing].join(", "));
console.log(`${steps.length} to write, ${kept.length} kept as they are`);
if (!write) {
  console.log("dry run: nothing written (add --write to write them)");
  process.exit(0);
}
await db.transaction(async (tx) => {
  for (const s of steps) await s.run(tx as unknown as Tx);
});
console.log("written");
process.exit(0);
