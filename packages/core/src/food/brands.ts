/**
 * core/food/brands.ts — a food with no brand chosen reads the mean of its
 * brands, weighted by how the person eats them (ADR-0060, dossiers/objects.md
 * §5; his pick 3 Nov: «ok alle raccomandazioni»). Composition databases build
 * a generic food the same way, with shares (EuroFIR, NEVO, USDA ERS); the
 * share that matters here is his own use over 90 days, a never-eaten brand
 * counting once. Each field is averaged over the brands that have it; the
 * spread (min–max) goes with it, and a field is «uncertain» when the spread
 * is past the EU label tolerance (2012 guidance: ±2 g under 10 g, ±20 %
 * from 10 to 40 g, ±8 g over 40 g per 100 g; kcal ±20 %). Pure.
 */
import Big from "big.js";

export type Brand = { per100: Readonly<Record<string, string>>; uses: number };
export type BrandMean = {
  per100: Record<string, string>;
  spread: Record<string, [number, number]>;
  /** Fields whose brands differ more than a label may (the pill suggests choosing). */
  uncertain: string[];
  brands: number;
};

const GRAMS = new Set(["protein", "carbs", "sugars", "fat", "saturatedFat", "fibre"]);

/** Whether two values of a field differ past what a label tolerates. */
export function pastTolerance(field: string, lo: number, hi: number): boolean {
  const mid = (lo + hi) / 2;
  if (field === "kcal") return hi - lo > 0.4 * mid;
  if (!GRAMS.has(field)) return false;
  const tol = mid < 10 ? 2 : mid <= 40 ? 0.2 * mid : 8;
  return hi - lo > 2 * tol;
}

/** What one of several weighs in their mean: its uses, one never used counting once. */
export const useWeight = (uses: number) => Math.max(1, uses);

export function brandMean(brands: readonly Brand[]): BrandMean | null {
  if (brands.length === 0) return null;
  const fields = new Set(brands.flatMap((b) => Object.keys(b.per100)));
  const per100: Record<string, string> = {};
  const spread: Record<string, [number, number]> = {};
  const uncertain: string[] = [];
  for (const f of fields) {
    const have = brands.filter((b) => b.per100[f] !== undefined);
    const w = (b: Brand) => new Big(useWeight(b.uses));
    const total = have.reduce((a, b) => a.plus(w(b)), new Big(0));
    const sum = have.reduce(
      (a, b) => a.plus(new Big(b.per100[f]!).times(w(b))),
      new Big(0),
    );
    const xs = have.map((b) => Number(b.per100[f]));
    // All alike (or one brand): its value as written, not a recomputed one.
    per100[f] = xs.every((x) => x === xs[0])
      ? have[0]!.per100[f]!
      : sum.div(total).round(3, Big.roundHalfUp).toString();
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    if (have.length > 1 && hi > lo) {
      spread[f] = [lo, hi];
      if (pastTolerance(f, lo, hi)) uncertain.push(f);
    }
  }
  return { per100, spread, uncertain, brands: brands.length };
}

/** An estimate row as a reader selects it, with the item's food when it is a live brand. */
export type EstimateRow = {
  itemId: string;
  field: string;
  value: string | null;
  source: string;
  /** Set on a live brand's row: its food. */
  parentId: string | null;
};

type Held = { per100: Record<string, string>; from: Record<string, string> };

/**
 * ADR-0068 (W-188, Q-512 (a)): a food with live brands reads, for each of `fields`, the mean of
 * the brands that hold it (`brandMean`, weighted by `uses` per brand; one brand: its value); its
 * own stored value only for a field no brand holds, and for a food with no brand. The source of
 * such a field: the brand's when one holds it, else «brands:n» (a mean of n). Only the asked ids
 * come out. Pure.
 */
export function overBrands(
  rows: readonly EstimateRow[],
  asked: readonly string[],
  fields: ReadonlySet<string>,
  uses: ReadonlyMap<string, number> = new Map(),
): {
  values: Map<string, Record<string, string>>;
  sources: Map<string, Record<string, string>>;
} {
  const values = new Map<string, Record<string, string>>();
  const sources = new Map<string, Record<string, string>>();
  const brands = new Map<string, Map<string, Held>>();
  // filled in place: a copy per row costs more than the query (floors, his Today)
  const at = (m: Map<string, Record<string, string>>, id: string) => {
    let o = m.get(id);
    if (!o) m.set(id, (o = {}));
    return o;
  };
  for (const r of rows) {
    if (r.value !== null) at(values, r.itemId)[r.field] = r.value;
    at(sources, r.itemId)[r.field] = r.source;
    if (r.parentId && fields.has(r.field) && r.value !== null) {
      const of = brands.get(r.parentId) ?? new Map<string, Held>();
      const m = of.get(r.itemId) ?? { per100: {}, from: {} };
      m.per100[r.field] = r.value;
      m.from[r.field] = r.source;
      of.set(r.itemId, m);
      brands.set(r.parentId, of);
    }
  }
  const want = new Set(asked);
  for (const [food, of] of brands) {
    if (!want.has(food)) continue;
    const list = [...of.entries()];
    const mean = brandMean(
      list.map(([id, m]) => ({ per100: m.per100, uses: uses.get(id) ?? 0 })),
    )!;
    values.set(food, { ...values.get(food), ...mean.per100 });
    const from: Record<string, string> = {};
    for (const f of Object.keys(mean.per100)) {
      const have = list.filter(([, m]) => m.per100[f] !== undefined);
      from[f] = have.length === 1 ? have[0]![1].from[f]! : "brands:" + have.length;
    }
    sources.set(food, { ...sources.get(food), ...from });
  }
  for (const id of [...values.keys()]) if (!want.has(id)) values.delete(id);
  for (const id of [...sources.keys()]) if (!want.has(id)) sources.delete(id);
  return { values, sources };
}

/** A choice as the estimate readers take it: a brand, its food, its uses (ADR-0060, ADR-0068). */
export type BrandChoice = {
  foodId: string | null;
  productId: string | null;
  uses: number;
};
