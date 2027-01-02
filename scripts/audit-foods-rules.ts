/**
 * The food audit's rules (W-201: «quali sono incoerenti, quali dovrebbero essere di natura diversa
 * forse o limiti diversi»), pure: an export's tables in, one finding per value that does not hold,
 * with the value now, why, and the value a source already here gives. `audit-foods.ts` runs it.
 * Each rule's threshold and where it comes from is in `GROUND`.
 */
import { isValidGtin } from "../packages/core/src/food/barcode";
import { pastTolerance } from "../packages/core/src/food/brands";
import { isPackName } from "../packages/core/src/food/pack-name";
import { doubts } from "../packages/core/src/food/plausible";
import { LABEL_FIELDS } from "../packages/core/src/kinds/catalog";
import { namesARow } from "./fill-sources";
import { computed, held, near, type Fill, type Rows } from "./food-values";

export type Item = {
  id: string;
  catalog: string;
  name: string;
  parentId: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
};
export type Value = {
  itemId: string;
  field: string;
  num: string | null;
  text: string | null;
  source: string;
};
export type Tables = {
  catalog_items: Item[];
  catalog_values: Value[];
  price_observations: { formatId: string; packageQty: string; unit: string }[];
  entry_lines: { itemId: string | null; unit: string }[];
};
/** A value the repo's own fill files name for a cibo («name|field»), with its row. */
export type Reference = ReadonlyMap<string, { value: number; source: string }>;

export type Kind = keyof typeof GROUND;
export type Finding = {
  kind: Kind;
  /** «cibo › marca › confezione». */
  item: string;
  archived: boolean;
  field: string;
  now: string;
  source: string;
  why: string;
  proposed?: { value: string; source: string };
};

const FENCE = 3;
const NEXT = 2;
const PEERS = 8;
const DRY_MIN = 5;
const APART = 2;

/** Each kind's rule and what its threshold rests on; «own» = this script's, no source sets it. */
export const GROUND = {
  group:
    `the value per 100 g of dry matter (protein + carbs + fat + fibre + salt) is past the group's ` +
    `third quartile + ${FENCE} interquartile ranges (Tukey's «far out») and over ${NEXT} times the ` +
    `next highest food (own); asked with ${PEERS} other foods above zero and ${DRY_MIN} g of dry ` +
    `matter (own). The spread is the export's own; no table of maximums is used`,
  doubt: "FD-08's combinations and 10 times FD-40's upper level (core/food/plausible.ts)",
  limit:
    "the registry's own limits of each label value (LABEL_FIELDS); 100 g of a macro's kind or of " +
    "water in 100 g, 100 % edible; no value under 0",
  marca:
    `a cibo's own value against its marche's (ADR-0068 reads theirs): grams and kcal past the EU ` +
    `label tolerance (core/food/brands.ts pastTolerance), the others ${APART} times apart (own)`,
  copy: "a value copied from its cibo and since changed there: any difference",
  lostSource:
    "equal to its cibo's value, whose source names a row: the copy dropped it (W-201)",
  row:
    "the row its source cites gives another number (scripts/food-values.ts): among them a US row's " +
    "carbs, which hold the fibre the label counts apart",
  source: "W-205's rule: the source names no row (scripts/fill-sources.ts namesARow)",
  packWord: "W-201: a confezione's name is a weight (core/food/pack-name.ts)",
  packSize: "a confezione's name, its size and its prices' weight are one number, over 0",
  unit: "one unit for a cibo, its confezioni and its righe: g or ml (FD-03)",
  barcode:
    "a code passes its check digit (GS1), and is on one confezione (FD-03, ADR-0060)",
  unread: "sodium is read from the salt (Q-550 (a)): a stored one is never read",
} as const;

/** Numbers that are the user's own or a purchase's, not a food's composition. */
const NOT_COMPOSITION = new Set(["size", "cents", "dose", "packageSize", "na"]);
/** What the group's spread says nothing of: a class, a share, and what dry matter leaves out. */
const NO_SPREAD = new Set(["nova", "water", "edible", "protein", "carbs", "fat"]);
const HUNDRED = /^(?:water|edible|(?:protein|carbs|fat)_\w+)$/;
const DRY = ["protein", "carbs", "fat", "fibre", "salt"];
const WEIGHT = /^(\d+(?:[.,]\d+)*)\s?(g|kg|ml|cl|l)$/i;
const TIMES: Record<string, number> = { g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 };

/** «1.500 g», «1,5 l» → its amount in g or ml and which; null for a word. */
export function weightOf(name: string): { amount: number; unit: "g" | "ml" } | null {
  const m = WEIGHT.exec(name.trim());
  if (!m) return null;
  const u = m[2]!.toLowerCase();
  const n = Number(m[1]!.replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", "."));
  return { amount: n * TIMES[u]!, unit: u === "g" || u === "kg" ? "g" : "ml" };
}

/** The value at share `p` of a sorted list, between its two neighbours. */
function quantile(sorted: readonly number[], p: number): number {
  const at = (sorted.length - 1) * p;
  const lo = Math.floor(at);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

/** Whether `x` is one its peers cannot hold: far out of their spread and of the next highest. */
export function farOut(x: number, peers: readonly number[]): boolean {
  const s = peers.filter((p) => p > 0).sort((a, b) => a - b);
  if (s.length < PEERS) return false;
  const q3 = quantile(s, 0.75);
  return x > q3 + FENCE * (q3 - quantile(s, 0.25)) && x > NEXT * s.at(-1)!;
}

const apart = (field: string, a: number, b: number) => {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const label = LABEL_FIELDS.some((f) => f.key === field) && field !== "salt";
  if (field === "nova") return false;
  return label ? pastTolerance(field, lo, hi) : hi > APART * lo;
};
const text = (n: number) => String(Math.round(n * 1000) / 1000);

export function audit(
  t: Tables,
  ref: Reference = new Map(),
  /** The public tables' rows the fills cite (`food-sources.json`). */
  tableRows: Rows = {},
): Finding[] {
  const out: Finding[] = [];
  const items = new Map(
    t.catalog_items
      .filter((i) => !i.deletedAt && ["food", "product", "format"].includes(i.catalog))
      .map((i) => [i.id, i]),
  );
  const values = new Map<string, Map<string, Value>>();
  for (const v of t.catalog_values) {
    if (!items.has(v.itemId)) continue;
    const of = values.get(v.itemId) ?? new Map<string, Value>();
    values.set(v.itemId, of.set(v.field, v));
  }
  const own = (id: string) => values.get(id) ?? new Map<string, Value>();
  const parent = (i: Item) => (i.parentId ? items.get(i.parentId) : undefined);
  const chain = (i: Item): Item[] => {
    const p = parent(i);
    return p ? [...chain(p), i] : [i];
  };
  const path = (i: Item) =>
    chain(i)
      .map((x) => x.name)
      .join(" › ");
  /** An item's numbers as read: its own over its marca's over its cibo's (FD-01). */
  const read = (i: Item) => {
    const n: Record<string, number> = {};
    for (const x of chain(i))
      for (const [f, v] of own(x.id)) if (v.num !== null) n[f] = Number(v.num);
    return n;
  };
  const known = (food: Item, field: string) => {
    const r = ref.get(`${food.name.toLowerCase()}|${field}`);
    return r && { value: text(r.value), source: r.source };
  };
  const brandsOf = (food: Item) =>
    [...items.values()].filter((i) => i.catalog === "product" && i.parentId === food.id);
  /** Its marche's value of a field: one whose source names a row first. */
  const ofBrands = (food: Item, field: string) => {
    const held = brandsOf(food).flatMap((b) => {
      const v = own(b.id).get(field);
      return v?.num != null ? [{ b, v }] : [];
    });
    const best = held.find((h) => namesARow(h.v.source)) ?? held[0];
    return best && { held, value: text(Number(best.v.num)), source: best };
  };
  const add = (
    kind: Kind,
    i: Item,
    field: string,
    now: string | number,
    why: string,
    proposed?: Finding["proposed"],
  ) =>
    out.push({
      kind,
      item: path(i),
      archived: chain(i).some((x) => x.archivedAt),
      field,
      now: String(now),
      source: own(i.id).get(field)?.source ?? "",
      why,
      ...(proposed && proposed.value !== String(now) ? { proposed } : {}),
      ...(proposed && kind.toLowerCase().includes("source") ? { proposed } : {}),
    });
  const fromBrand = (food: Item, field: string): Finding["proposed"] => {
    const b = ofBrands(food, field);
    return (
      b && {
        value: b.value,
        source: `its marca ${b.source.b.name}: ${b.source.v.source}`,
      }
    );
  };

  // each group's foods, per 100 g of dry matter
  const foods = [...items.values()].filter((i) => i.catalog === "food");
  const groupOf = (i: Item) => {
    const g = own(chain(i)[0]!.id).get("group")?.text;
    return g && g !== "?" ? g : null;
  };
  const dry = (n: Record<string, number>) => DRY.reduce((a, f) => a + (n[f] ?? 0), 0);
  const perDry = (i: Item, field: string): number | null => {
    const n = read(i);
    const d = dry(n);
    return n[field] === undefined || d < DRY_MIN ? null : (n[field] / d) * 100;
  };
  const groups = new Map<string, Item[]>();
  for (const f of foods) {
    const g = groupOf(f);
    if (g) groups.set(g, [...(groups.get(g) ?? []), f]);
  }

  for (const i of items.values()) {
    const root = chain(i)[0]!;
    if (root.catalog !== "food") continue;
    const mine = own(i.id);
    const up = parent(i);
    const peers = (groups.get(groupOf(i) ?? "") ?? []).filter((f) => f.id !== root.id);

    for (const [field, v] of mine) {
      if (v.num === null) continue;
      const now = Number(v.num);
      if (field === "na") {
        add("unread", i, field, text(now), "never read");
        continue;
      }
      if (NOT_COMPOSITION.has(field)) continue;
      const max =
        LABEL_FIELDS.find((f) => f.key === field)?.max ??
        (HUNDRED.test(field) ? 100 : undefined);
      if (now < 0 || (max !== undefined && now > max))
        add("limit", i, field, text(now), `outside 0–${max ?? "∞"}`, known(root, field));

      // a cooking's own factor («stato.lessato.ca») is a share too
      const x = NO_SPREAD.has(field) || field.includes(".") ? null : perDry(i, field);
      const of = peers.flatMap((p) => perDry(p, field) ?? []);
      if (x !== null && farOut(x, of))
        add(
          "group",
          i,
          field,
          text(now),
          `${groupOf(i)}: ${text(x)} per 100 g of dry matter, the next highest of ${of.length} is ${text(Math.max(...of))}`,
          i.catalog === "food"
            ? (fromBrand(i, field) ?? known(root, field))
            : known(root, field),
        );

      if (i.catalog === "food") {
        const b = ofBrands(i, field);
        const all = b?.held.map((h) => Number(h.v.num)) ?? [];
        if (all.length > 0 && all.every((y) => apart(field, now, y)))
          add(
            "marca",
            i,
            field,
            text(now),
            `its marche hold ${[...new Set(all.map(text))].join(", ")}`,
            fromBrand(i, field),
          );
      } else {
        const above = own(root.id).get(field);
        const same = above?.num != null && Number(above.num) === now;
        if (/^its cibo's own value/.test(v.source) && above?.num != null && !same)
          add("copy", i, field, text(now), "its cibo has changed since", {
            value: text(Number(above.num)),
            source: above.source,
          });
        if (same && !namesARow(v.source) && namesARow(above.source)) {
          add("lostSource", i, field, text(now), "copied without its source", {
            value: text(now),
            source: above.source,
          });
          continue;
        }
      }
      const given = computed(
        { item: path(i), field, num: now, source: v.source, file: "" },
        tableRows,
      );
      if (given && "value" in given && !near(now, given.value))
        add("row", i, field, text(now), "its cited row gives another number", {
          value: text(given.value),
          source: v.source,
        });
      if (!namesARow(v.source))
        add("source", i, field, text(now), sourceKind(v.source), known(root, field));
    }

    const seen = new Set(up ? doubts(read(up)).map((d) => d.why + d.fields[0]) : []);
    for (const d of doubts(read(i))) {
      const holds = d.fields.some((f) => mine.has(f));
      if (!holds || seen.has(d.why + d.fields[0])) continue;
      const n = read(i);
      const why = {
        sugars: "more sugars than carbs",
        saturated: "more saturated than fat",
        fish: "more EPA+DHA than omega-3, or than fat",
        over100: "over 100 g in 100 g",
        kcal: `kcal off its macros (${"expected" in d ? d.expected : ""})`,
        micro: `${"times" in d ? d.times : ""} times its upper level`,
        // asked only with the kinds typed by hand, not here
        kinds: "kinds over their macro",
      }[d.why];
      add(
        "doubt",
        i,
        d.fields.join(" + "),
        d.fields.map((f) => text(n[f] ?? 0)).join(" + "),
        why,
      );
    }

    const unit = own(root.id).get("unit")?.text ?? null;
    if (i.catalog === "food" && unit !== "g" && unit !== "ml")
      add("unit", i, "unit", unit ?? "none", "neither g nor ml");
    if (i.catalog !== "format") continue;
    const size = mine.get("size")?.num;
    const w = weightOf(i.name);
    const packUnit = mine.get("unit")?.text;
    const sized = Number(size ?? 0) > 0;
    if (!isPackName(i.name))
      add("packWord", i, "name", i.name, "no weight in its name", {
        value: sized ? `${text(Number(size))} ${packUnit ?? unit}` : "its size, to read",
        source: sized ? "its own size; the word to its marca" : "the confezione",
      });
    if (!sized)
      add(
        "packSize",
        i,
        "size",
        size == null ? "none" : text(Number(size)),
        "no size over 0",
      );
    else if (w && Math.abs(w.amount - Number(size)) > 0.5)
      add("packSize", i, "size", text(Number(size)), `its name says ${i.name}`);
    if (packUnit && unit && packUnit !== unit)
      add("unit", i, "unit", packUnit, `its cibo is in ${unit}`);
    else if (w && packUnit && w.unit !== packUnit)
      add("unit", i, "unit", packUnit, `its name says ${i.name}`);
    const other = new Set(
      t.price_observations
        .filter((p) => p.formatId === i.id && sized)
        .filter((p) => Number(p.packageQty) !== Number(size) || p.unit !== packUnit)
        .map((p) => `${text(Number(p.packageQty))} ${p.unit}`),
    );
    if (other.size)
      add(
        "packSize",
        i,
        "price",
        text(Number(size)),
        `priced at ${[...other].join(", ")}`,
      );
  }

  const codes = new Map<string, Item[]>();
  for (const i of items.values()) {
    const code = own(i.id).get("barcode")?.text;
    if (!code) continue;
    codes.set(code, [...(codes.get(code) ?? []), i]);
    if (!isValidGtin(code)) add("barcode", i, "barcode", code, "fails its check digit");
    else if (i.catalog !== "format")
      add("barcode", i, "barcode", code, `on a ${i.catalog}, not on a confezione`);
  }
  for (const [code, on] of codes)
    if (on.length > 1) add("barcode", on[0]!, "barcode", code, on.map(path).join(" · "));

  const lines = new Map<string, number>();
  for (const l of t.entry_lines) {
    const unit = l.itemId && own(l.itemId).get("unit")?.text;
    if (unit && l.unit !== unit)
      lines.set(`${l.itemId}|${l.unit}`, (lines.get(`${l.itemId}|${l.unit}`) ?? 0) + 1);
  }
  for (const [k, n] of lines) {
    const [id, unit] = k.split("|") as [string, string];
    const i = items.get(id)!;
    add(
      "unit",
      i,
      "righe",
      unit,
      `${n} righe in ${unit}, the cibo in ${own(id).get("unit")!.text}`,
    );
  }
  return out;
}

/** Why a source names no row, in a word that counts well. */
export function sourceKind(source: string): string {
  if (source === "v1") return "v1: from the old app, no source kept";
  if (source === "typed") return "typed: by hand, or a copy that lost its source";
  if (/^its cibo's own value/.test(source)) return "a copy of its cibo's estimate";
  return /stima|estimate|tipici/i.test(source) ? "an estimate with no row" : "other";
}

/** The values the repo's fill files leave on each cibo (`food-values.ts`); only named rows. */
export const reference = (files: readonly Fill[]): Reference =>
  new Map(
    held(files, namesARow)
      .filter((h) => !h.item.includes(" › "))
      .map((h) => [
        `${h.item.toLowerCase()}|${h.field}`,
        { value: h.num, source: h.source },
      ]),
  );
