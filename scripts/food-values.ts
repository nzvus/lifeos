/**
 * The repo's own food catalogue, checked (W-201; W-205, PRD-22: never invent data): the values the
 * fill files of `scripts/data` leave on each food, one after the other as they were run, each
 * computed again from the public row it cites (`food-sources.json`, by `make-food-sources.py`).
 * `food-values.test.mjs` fails on any fault, so a guess, a slip or a sum that does not hold
 * cannot come back by a fill. Read only: no database, nothing of the user's.
 *
 *   npx tsx scripts/food-values.ts [--all]     the faults (and with --all each value)
 *   npx tsx scripts/food-values.ts --look-up   each file as `fill-foods.ts` would refuse it now
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { doubts } from "../packages/core/src/food/plausible";
import { namesARow, noTable, novaByRule } from "./fill-sources";

export type Rows = Readonly<Record<string, Readonly<Record<string, number | string>>>>;
/** «cibo», «cibo › marca» or «cibo › marca › pack», a field, its number, its source, the file that wrote it last. */
export type Held = {
  item: string;
  field: string;
  num: number;
  source: string;
  file: string;
};
export type Fault = Held & {
  kind: "source" | "row" | "value" | "sum";
  why: string;
};

type Entry = {
  cibo?: string;
  marca?: string;
  pack?: string;
  name?: string;
  to?: string;
  field?: string;
  num?: string | null;
  source?: string;
  labelSource?: string;
  label?: Record<string, string>;
  values?: Record<string, string>;
  estimates?: Record<string, { num: string; source: string }>;
};
export type Fill = { file: string } & Record<string, unknown>;

const LABEL = ["protein", "carbs", "fat", "fibre", "kcal", "salt", "sugars"];

/**
 * What the fills leave, in the order they were run: a later value over an earlier one; `trusted`
 * passes over a value whose source fails it.
 */
export function held(
  fills: readonly Fill[],
  trusted: (source: string) => boolean = () => true,
): Held[] {
  const out = new Map<string, Held>();
  for (const f of fills) {
    const list = (k: string) => (Array.isArray(f[k]) ? (f[k] as Entry[]) : []);
    const put = (item: string, field: string, num: string, source = "") =>
      trusted(source) &&
      out.set(`${item}|${field}`, {
        item,
        field,
        num: Number(num),
        source,
        file: f.file,
      });
    const nameOf = (e: Entry) =>
      [e.cibo, e.marca, e.pack].filter((x) => x !== undefined).join(" › ");
    for (const e of list("renames")) {
      const from = nameOf(e);
      const to = e.marca ? `${e.cibo} › ${e.to}` : e.to!;
      for (const [k, h] of [...out])
        if (h.item === from || (!e.marca && h.item.startsWith(`${from} › `))) {
          out.delete(k);
          const item = to + h.item.slice(from.length);
          if (!out.has(`${item}|${h.field}`))
            out.set(`${item}|${h.field}`, { ...h, item });
        }
    }
    for (const e of list("foods"))
      for (const [k, v] of Object.entries(e.label ?? {})) put(e.name!, k, v, e.source);
    for (const e of list("label"))
      for (const [k, v] of Object.entries(e.values ?? {})) put(nameOf(e), k, v, e.source);
    for (const e of list("fill")) put(nameOf(e), e.field!, e.num!, e.source);
    for (const e of list("brands")) {
      const item = `${e.cibo} › ${e.name}`;
      for (const [k, v] of Object.entries(e.label ?? {})) put(item, k, v, e.labelSource);
      for (const [k, v] of Object.entries(e.estimates ?? {}))
        put(item, k, v.num, v.source);
    }
    for (const e of list("correct"))
      if (e.num === null) out.delete(`${nameOf(e)}|${e.field}`);
      else put(nameOf(e), e.field!, e.num!, e.source);
  }
  return [...out.values()];
}

const CITED =
  /\b(USDA SR Legacy \d+|USDA SR28 NDB \d{5}|CIQUAL \d+|CREA \d{6}|Open Food Facts \d{8,14}|USDA retention factors R6 \d+) «([^»]*)»/g;
const NOTE = / \(Includes foods for USDA's Food Distribution Program\)/;

/** The label's own saturates: a number of the food's pack and not of the row beside it. */
const CITED_LABEL = /· label saturates$/;

/** A row's fat kinds fitted to the food's own fat, whole or without its saturates. */
const SCALE = /scaled to [^×]*fat[^×]*×([\d.]+)/;
const WHOLE_FAT = /scaled to (?:his|the label's) fat ×([\d.]+)/;

/** The value its source's rows give, or why they give none; null where the source is no table's. */
export function computed(
  h: Held,
  rows: Rows,
): { value: number } | { fault: string } | null {
  const group = novaByRule(h.source);
  if (group !== null)
    return h.field === "nova"
      ? { value: group }
      : { fault: `a NOVA rule gives no ${h.field}` };
  const cited = [...h.source.matchAll(CITED)].map((m) => ({ key: m[1]!, name: m[2]! }));
  if (cited.length === 0) return null;
  for (const c of cited) {
    const row = rows[c.key];
    if (!row) return { fault: `${c.key} is not in food-sources.json` };
    const name = String(row.name);
    if (name !== c.name && name.replace(NOTE, "") !== c.name)
      return { fault: `${c.key} is «${name}», not «${c.name}»` };
  }
  if (CITED_LABEL.test(h.source)) return null;
  const foods = cited.filter((c) => !c.key.includes("retention"));
  if (foods.length === 0) return { fault: "a cooking's factor, with no row of the food" };
  const read = (field: string) => {
    const xs = foods.map((c) => rows[c.key]![field]);
    return xs.every((x) => typeof x === "number")
      ? xs.reduce((a, x) => a + (x as number), 0) / xs.length
      : null;
  };
  // a table holds the sodium, a label (Open Food Facts) the salt itself
  const salted = h.field === "salt" && foods.some((c) => "salt" in rows[c.key]!);
  let field = h.field === "salt" && !salted ? "na" : h.field;
  if (/without its .* added folic acid/.test(h.source)) field = "folateFood";
  let value = read(field);
  if (value === null) return { fault: `the row holds no ${field}` };
  if (field === "na" && h.field === "salt") value *= 0.0025;
  // the US carbs hold the fibre, the EU label's do not (Reg. 1169/2011)
  if (h.field === "carbs" && foods.some((c) => c.key.startsWith("USDA")))
    value -= read("fibre") ?? 0;
  const scale = SCALE.exec(h.source);
  if (scale) value *= Number(scale[1]);
  for (const c of cited.filter((x) => x.key.includes("retention"))) {
    const kept = rows[c.key]![h.field];
    if (typeof kept !== "number") return { fault: `${c.key} holds no ${h.field}` };
    value *= kept / 100;
  }
  return { value };
}

/** Two decimals are kept, and a scale's three. */
export const near = (a: number, b: number) =>
  Math.abs(a - b) <= Math.max(0.011, 0.006 * Math.abs(b));

export function faults(all: readonly Held[], rows: Rows): Fault[] {
  const out: Fault[] = [];
  const items = new Map<string, Held[]>();
  for (const h of all) {
    items.set(h.item, [...(items.get(h.item) ?? []), h]);
    if (!namesARow(h.source)) {
      out.push({ ...h, kind: "source", why: "its source names no row" });
      continue;
    }
    const c = computed(h, rows);
    if (!c) continue;
    if ("fault" in c) out.push({ ...h, kind: "row", why: c.fault });
    else if (!near(h.num, c.value))
      out.push({
        ...h,
        kind: "value",
        why: `its row gives ${Math.round(c.value * 1000) / 1000}`,
      });
  }
  for (const of of items.values()) {
    const kinds = of.filter((h) => h.field.startsWith("fat_"));
    const total = kinds.reduce((a, h) => a + h.num, 0);
    for (const h of kinds) {
      const scale = WHOLE_FAT.exec(h.source);
      const row = rows[[...h.source.matchAll(CITED)][0]?.[1] ?? ""];
      if (!scale || typeof row?.fat !== "number") continue;
      const fat = row.fat * Number(scale[1]);
      if (total > fat * 1.03 + 0.3)
        out.push({
          ...h,
          kind: "sum",
          why: `its fat kinds make ${Math.round(total * 10) / 10} g of ${Math.round(fat * 10) / 10} g of fat`,
        });
      break;
    }
    const v = Object.fromEntries(of.map((h) => [h.field, h.num]));
    for (const d of doubts(v)) {
      const h = of.find((x) => x.field === d.fields[0])!;
      const why =
        d.why === "kcal"
          ? `its macros make ${d.expected} kcal`
          : d.why === "over100"
            ? `${LABEL.filter((f) => f in v).join(" + ")}: ${d.total} g in 100 g`
            : `${d.why}: ${d.fields.join(" against ")}`;
      out.push({ ...h, kind: "sum", why });
    }
  }
  return out;
}

const NAMED =
  /(?<!-)\b(?:USDA (?:SR Legacy|FDC|SR28 NDB|retention factors R6|R6)|CIQUAL|CREA) \d+/g;
/** The lists of a fill that hold food values. */
const LISTS = ["foods", "label", "fill", "brands", "correct"];

/** Why a value is refused, from what its rows gave (`c`) or its kind with no table; null when it holds. */
function whyNot(
  h: Held,
  c: ReturnType<typeof computed>,
  kind: string | null,
): string | null {
  const cited = (h.source.match(CITED) ?? []).filter((x) => !x.startsWith("Open"));
  if (!Number.isFinite(h.num)) return "not a number";
  if (!namesARow(h.source)) return "its source names no row";
  if ((h.source.match(NAMED) ?? []).length > cited.length)
    return "a row not written «table number «name»», so it cannot be looked up";
  if (c && "fault" in c) return c.fault;
  if (c)
    return near(h.num, c.value)
      ? null
      : `its row gives ${Math.round(c.value * 1000) / 1000}`;
  if (kind) return null;
  return CITED_LABEL.test(h.source)
    ? "the label's own number, not the row's: name the label's photo and its day"
    : "no table here holds its source, and it names no day";
}

/**
 * A fill looked up before it is shown as ready (W-282 (4)): each value it writes, one that a later
 * step covers too, against the row it names. `refused`: no row of `food-sources.json` gives it;
 * `unproven`: its source has no table here, and is in its exact form (`noTable`).
 */
export function lookUp(fill: Fill, rows: Rows) {
  const values = LISTS.flatMap((k) =>
    ((fill[k] ?? []) as Entry[]).flatMap((e) => held([{ file: fill.file, [k]: [e] }])),
  );
  const refused: (Held & { why: string })[] = [];
  const unproven: (Held & { kind: string })[] = [];
  for (const h of values) {
    const c = computed(h, rows);
    const kind = noTable(h.source);
    const why = whyNot(h, c, kind);
    if (why) refused.push({ ...h, why });
    else if (!c) unproven.push({ ...h, kind: kind! });
  }
  return { values, refused, unproven };
}

/** One refused value in a line: the food, the field, its number, why, the row. */
export const said = (f: Held & { why: string }) =>
  `${f.item} · ${f.field} = ${f.num}: ${f.why}  [${f.source || "no source"}]`;

/** The fill files in the order they were run: by day, the day's first one before its others. */
const RUN_FIRST = "foods-fill-2026-11-26.json";
export function fills(dir = join(import.meta.dirname, "data")): Fill[] {
  const day = (f: string) => f.slice(11, 21) + (f === RUN_FIRST ? "" : f.slice(21));
  return readdirSync(dir)
    .filter((f) => /^foods-fill-.*\.json$/.test(f))
    .sort((a, b) => (day(a) < day(b) ? -1 : 1))
    .map((file) => ({ file, ...JSON.parse(readFileSync(join(dir, file), "utf8")) }));
}
export const sources = (dir = join(import.meta.dirname, "data")): Rows =>
  JSON.parse(readFileSync(join(dir, "food-sources.json"), "utf8"));

if (process.argv[1]?.endsWith("food-values.ts")) {
  if (process.argv.includes("--look-up")) {
    const rows = sources();
    const sum = { values: 0, refused: 0, unproven: 0 };
    for (const f of fills()) {
      const r = lookUp(f, rows);
      for (const x of r.refused) console.log(`${f.file}\t${said(x)}`);
      for (const k of ["values", "refused", "unproven"] as const) sum[k] += r[k].length;
    }
    console.log(
      `${sum.values} values written: ${sum.values - sum.refused - sum.unproven} as their row, ` +
        `${sum.unproven} with no table here, ${sum.refused} refused`,
    );
    process.exit(0);
  }
  const all = held(fills());
  const bad = faults(all, sources());
  if (process.argv.includes("--all"))
    for (const h of all) console.log([h.item, h.field, h.num, h.source].join("\t"));
  for (const f of bad)
    console.log([f.kind, f.item, f.field, f.num, f.why, f.source].join("\t"));
  console.log(
    `${all.length} values of ${new Set(all.map((h) => h.item)).size} foods and marche, ${bad.length} faults`,
  );
  process.exit(bad.length ? 1 : 0);
}
