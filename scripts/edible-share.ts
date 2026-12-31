/**
 * The share eaten of what he weighs (FD-09; his W-49, Q-232 (a)): writes each food's «parte
 * edibile» below, with its source, where he has none, and weighs his lines logged before it
 * (`pastLinesToWeigh`: a line whose snapshot still equals the food's values per 100 g eaten).
 * Dry run by default; --write writes, in one transaction. Running it twice writes nothing.
 *
 *   npm run edible:share -- --export <lifeos-…json>      a dry run on an export, no database
 *   npm run edible:share -- --email <email> [--write]    on the database (DATABASE_URL)
 */
import { readFileSync } from "node:fs";
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { keepSaid } from "../packages/core/src/catalog/keep-past";
import { createDb, createLocalDb } from "../packages/core/src/db/client";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
} from "../packages/core/src/db/schema";
import {
  EDIBLE_FIELD,
  pastLinesToWeigh,
  type PastLine,
} from "../packages/core/src/food/edible";
import { KEPT } from "../packages/core/src/food/kept-line";
import { ownerByEmailForLocalScript } from "../packages/core/src/identity/local-admin";
import { ownedBy } from "../packages/core/src/identity/owner";
import { call, defineVerb } from "../packages/core/src/verbs/door";

/** Each share, read from its source (never from memory): the food's name, %, where it comes from. */
const SHARES = [
  {
    name: "Clementine",
    edible: "77",
    // USDA SR28 FOOD_DES.txt, NDB 09433 = FDC 168195 (his food's own source), read 2 Dec 2026
    source: "USDA SR28 NDB 09433 «Clementines, raw»: refuse 23 % (peel and seeds)",
  },
] as const;

const args = process.argv.slice(2);
const arg = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const exportFile = arg("--export");
const email = arg("--email");
const write = args.includes("--write");

type Item = { id: string; catalog: string; name: string; deletedAt?: unknown };
type Value = { itemId: string; field: string; num: string | null };
type LineValue = { lineId: string; field: string; num: string };

/** What it would do: the shares to write, the lines to weigh. */
function plan(items: Item[], values: Value[], lines: PastLine[]) {
  const set: { itemId: string; name: string; edible: string; source: string }[] = [];
  const foods = new Map<string, { per100: Record<string, string>; edible: string }>();
  for (const s of SHARES) {
    const found = items.filter(
      (i) => i.catalog === "food" && !i.deletedAt && i.name === s.name,
    );
    if (found.length !== 1) {
      console.log(`«${s.name}»: ${found.length} cibi with that name — skipped`);
      continue;
    }
    const id = found[0]!.id;
    const own = values.filter((v) => v.itemId === id);
    const has = own.find((v) => v.field === EDIBLE_FIELD)?.num;
    if (has == null)
      set.push({ itemId: id, name: s.name, edible: s.edible, source: s.source });
    else if (Number(has) !== Number(s.edible))
      console.log(
        `«${s.name}»: his own ${Number(has)} % kept (the source says ${s.edible})`,
      );
    const per100 = Object.fromEntries(
      own.flatMap((v) => (v.num === null ? [] : [[v.field, v.num]])),
    );
    foods.set(id, { per100, edible: has ?? s.edible });
  }
  return { set, weigh: pastLinesToWeigh(lines, foods) };
}

function show(r: ReturnType<typeof plan>, lines: PastLine[], days: Map<string, string>) {
  for (const s of r.set)
    console.log(`set «${s.name}» parte edibile ${s.edible} % (${s.source})`);
  console.log(`${r.weigh.length} lines weighed:`);
  for (const w of r.weigh) {
    const l = lines.find((x) => x.id === w.id)!;
    console.log(
      `  ${days.get(w.id) ?? "?"} · ${w.id.slice(0, 8)} · kcal/100 ${Number(l.values["kcal"])} → ${w.values["kcal"]}, carbs ${Number(l.values["carbs"])} → ${w.values["carbs"]}`,
    );
  }
}

const linesOf = (
  ls: { id: string; itemId: string | null }[],
  vs: LineValue[],
): PastLine[] => {
  const by = new Map<string, Record<string, string>>();
  for (const v of vs) by.set(v.lineId, { ...by.get(v.lineId), [v.field]: v.num });
  return ls.map((l) => ({ id: l.id, itemId: l.itemId, values: by.get(l.id) ?? {} }));
};

if (exportFile) {
  const t = JSON.parse(readFileSync(exportFile, "utf8")).tables;
  const day = new Map<string, string>(
    t.entries.map((e: { id: string; day: string }) => [e.id, e.day]),
  );
  const lines = linesOf(t.entry_lines, t.entry_line_values);
  const days = new Map<string, string>(
    t.entry_lines.map((l: { id: string; entryId: string }) => [
      l.id,
      day.get(l.entryId)!,
    ]),
  );
  show(plan(t.catalog_items, t.catalog_values, lines), lines, days);
  console.log("dry run on the export: nothing written");
  process.exit(0);
}

if (!email) {
  console.error("usage: edible-share --export <file> | --email <email> [--write]");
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
const items = await db
  .select({
    id: catalogItems.id,
    catalog: catalogItems.catalog,
    name: catalogItems.name,
    deletedAt: catalogItems.deletedAt,
  })
  .from(catalogItems)
  .where(ownedBy(catalogItems, owner));
const named = items.filter((i) => SHARES.some((s) => s.name === i.name)).map((i) => i.id);
const values = named.length
  ? await db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
      })
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, owner), inArray(catalogValues.itemId, named)))
  : [];
const rawLines = named.length
  ? await db
      .select({ id: entryLines.id, itemId: entryLines.itemId, day: entries.day })
      .from(entryLines)
      .innerJoin(
        entries,
        and(eq(entries.id, entryLines.entryId), eq(entries.userId, entryLines.userId)),
      )
      .where(and(ownedBy(entryLines, owner), inArray(entryLines.itemId, named)))
  : [];
const lineValues = rawLines.length
  ? await db
      .select({
        lineId: entryLineValues.lineId,
        field: entryLineValues.field,
        num: entryLineValues.num,
      })
      .from(entryLineValues)
      .where(
        and(
          ownedBy(entryLineValues, owner),
          inArray(
            entryLineValues.lineId,
            rawLines.map((l) => l.id),
          ),
        ),
      )
  : [];
const lines = linesOf(rawLines, lineValues);
const r = plan(items, values, lines);
show(r, lines, new Map(rawLines.map((l) => [l.id, String(l.day)])));
if (!write || r.set.length + r.weigh.length === 0) {
  console.log(
    r.set.length + r.weigh.length
      ? "dry run: nothing written (add --write to write it)"
      : "nothing to do",
  );
  process.exit(0);
}
/**
 * The shares through the door, as `fill-foods.ts` its water: in the list of changes (ADR-0070), and what
 * was eaten keeps what it said (`keepSaid`), but the lines weighed here, whose every number is by it.
 */
const setSharesVerb = defineVerb({
  name: "fillEdible",
  input: z.object({
    set: z.array(
      z.object({ itemId: z.string(), edible: z.string(), source: z.string() }),
    ),
    weighed: z.array(z.string()),
  }),
  write: async (w, { set, weighed }) => {
    await keepSaid(
      w,
      set.map((s) => s.itemId),
      () =>
        w.add(
          catalogValues,
          set.map(({ itemId, edible: num, source }) => ({
            ...{ itemId, field: EDIBLE_FIELD, num, source, confidence: "0.80" },
          })),
        ),
    );
    await w.drop(
      entryLineValues,
      and(
        inArray(entryLineValues.lineId, weighed),
        eq(entryLineValues.field, KEPT + "." + EDIBLE_FIELD),
      )!,
    );
  },
});
await db.transaction(async (tx) => {
  await call(tx as unknown as typeof db, owner, setSharesVerb, {
    set: r.set,
    weighed: r.weigh.map((w) => w.id),
  });
  for (const w of r.weigh) {
    const before = lines.find((l) => l.id === w.id)!.values;
    for (const [field, num] of Object.entries(w.values))
      if (num !== before[field])
        await tx
          .update(entryLineValues)
          .set({ num })
          .where(
            and(
              ownedBy(entryLineValues, owner),
              eq(entryLineValues.lineId, w.id),
              eq(entryLineValues.field, field),
            ),
          );
  }
});
console.log(`written: ${r.set.length} shares, ${r.weigh.length} lines weighed`);
process.exit(0);
