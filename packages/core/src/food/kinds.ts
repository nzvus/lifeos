/**
 * core/food/kinds.ts — each macro split into its kinds (kinds.md "What a
 * food carries"): protein by quality, carbs by kind of sugar or starch, fat
 * by fatty acid, fibre by type. The amounts are the lines' own (their
 * snapshot, ADR-0007); the catalog's estimates only give the shares within
 * each macro, so the kinds of a macro always add up to its total. A kind typed
 * by hand is grams, not a share (Q-689 (a)): it stays as typed, the shares take
 * the rest, and with none the rest is "none" («tipo non noto»), as is the whole
 * macro of a line whose food has no estimate for it.
 * For fibre, a food with no grams but v1's list of its fibre types
 * (`fibreTypes`, "insoluble,pectin") splits its fibre evenly among them: a
 * rougher estimate than grams, better than none.
 */
import Big from "big.js";
import { asWeighed, EDIBLE_FIELD } from "./edible";
import { asKept, keptEstimates, overRead, saysAll } from "./kept-line";
import { MICRO_FIELDS } from "./micros";
import {
  applyPreps,
  hasLinePreps,
  measuredFor,
  NAME_FIELD,
  ownOf,
  ownOver,
  START_FIELD,
  startOf,
  prepsOfLine,
} from "./states";
import { frozenPair, frozenText } from "./frozen-text";
import { hundredth } from "./hundredth";
import { overFood, TYPED_KINDS, typedKindsOf } from "./typed-kinds";

export type Macro = "protein" | "carbs" | "fat" | "fibre";

/** Each macro's kinds in kinds.md's fixed order; the catalog field is "<macro>_<kind>". */
export const KINDS: Record<Macro, readonly string[]> = {
  protein: ["high", "medium", "low"],
  carbs: ["whole", "refined", "intrinsic", "free"],
  fat: ["mufa", "pufa6", "n3", "sfa", "trans"],
  fibre: ["insoluble", "resistant", "betaglucan", "pectin", "inulin", "fos", "gos"],
};
export const MACROS = Object.keys(KINDS) as Macro[];

/**
 * A line's estimates per 100 g as weighed (kinds, micros, compounds): its brand's own for each field it has,
 * else its food's — a brand stores only its differences (PAT-17); his 26 Nov: a «cotte» brand
 * «così che considero meno vitamine» (R-312). A line with no food (a stima's) says its own, held in
 * its snapshot (FD-07, W-56); so does one a join would have moved to another food, and one says itself
 * the values its food has changed since (`kept-line.ts`). Pure.
 */
export function lineEstimates(
  l: EstimatedLine,
  estimates: ReadonlyMap<string, Record<string, string>>,
  eaten = false,
): Record<string, string> | undefined {
  const kept = keptEstimates(l.values);
  if (!kept) return readEstimates(l, estimates, eaten);
  return saysAll(l.values)
    ? kept
    : overRead(readEstimates(l, estimates, eaten, kept), kept);
}

type EstimatedLine = {
  itemId: string | null;
  productId?: string | null;
  /** The line's snapshot: its saved preps (Q-332 (a)) apply to what is read from its food. */
  values?: Readonly<Record<string, string>>;
};

/** What a line reads of its food and its marca now, by the share and the group it keeps itself. */
function readEstimates(
  l: EstimatedLine,
  estimates: ReadonlyMap<string, Record<string, string>>,
  eaten: boolean,
  kept?: Readonly<Record<string, string>>,
): Record<string, string> | undefined {
  // so does a line logged as a typed pasto, that food now (`turn.ts`)
  if ((!l.itemId && !l.productId) || l.values?.[GRAMS_FIELD] !== undefined)
    return l.values && ownEstimates(l.values);
  const food = l.itemId ? estimates.get(l.itemId) : undefined;
  const brand = l.productId ? estimates.get(l.productId) : undefined;
  const read = () => (brand ? overFood(food, brand) : food);
  const prepped = l.values && hasLinePreps(l.values) ? l.values : null;
  // the same two foods read whole, on every line of theirs: made once, while neither can change
  if (!kept && !eaten && !prepped && (food || brand))
    return frozenPair(food, brand, () => {
      const est = read()!;
      return asWeighed(est, est[EDIBLE_FIELD]);
    });
  const est = asKept(read(), kept);
  // per 100 g as weighed: its «parte edibile» (FD-09), resolved like any field, brand over food;
  // «eaten»: per 100 g eaten, as its own box shows and edits them
  if (!est || eaten) return est;
  if (!prepped) return asWeighed(est, est[EDIBLE_FIELD]);
  // a line with its preps: as eaten after them — the share it keeps, the micros each keeps; the
  // resistant starch is in its snapshot's fibre, split here by the kinds' shares
  return applyPreps(
    est,
    est["group"] ?? "-",
    prepsOfLine(
      prepped,
      est["group"],
      // a study's factors for this very food under his own (Q-449 (a)); the name is the food's
      ownOver(
        measuredFor(
          food?.[NAME_FIELD],
          est["group"],
          startOf(food?.[NAME_FIELD] ?? "", food?.[START_FIELD]),
        ),
        ownOf(est),
      ),
    ),
  );
}
/** What a rough food weighs (`meal-estimate.ts` says it whole); here for the line that says its own. */
export const GRAMS_FIELD = "grams";
export const KIND_FIELDS: readonly string[] = MACROS.flatMap((m) =>
  KINDS[m].map((k) => m + "_" + k),
);
const ESTIMATED = new Set([...KIND_FIELDS, ...MICRO_FIELDS]);
/** The kinds and micros among some values; undefined when they hold none. Pure. */
export function ownEstimates(
  values: Readonly<Record<string, string>>,
): Record<string, string> | undefined {
  const own = Object.entries(values).filter(([f]) => ESTIMATED.has(f));
  return own.length > 0 ? Object.fromEntries(own) : undefined;
}
/** v1's categorical fibre types of a food, a text field ("insoluble,pectin"). */
export const FIBRE_TYPES = "fibreTypes";
/** v1's names → kinds.md's. Psyllium has no kind: alone it stays none, in a list the others share it. */
const V1_FIBRE: Record<string, string> = {
  insoluble: "insoluble",
  pectin: "pectin",
  gos: "gos",
  // both in one there: it stays where it is, inulin (FD-36)
  inulin_fos: "inulin",
  beta_glucan: "betaglucan",
  resistant_starch: "resistant",
};

export type KindLine = {
  quantity: string;
  /** The line's snapshot per 100. */
  values: Record<string, string>;
  /** The food's estimates per 100, by catalog field ("fat_mufa"); none when unknown. */
  estimates?: Record<string, string>;
};

/** Macro → kind → grams, "none" for what no estimate splits. */
export type MacroKinds = Record<Macro, Record<string, number>>;

/** The catalog fields a macro's split reads, in the kinds' order. */
const SPLIT = MACROS.map((m) => [m, KINDS[m].map((k) => m + "_" + k)] as const);
/** One line's grams, by macro and kind, in the order they are added. */
type Grams = readonly (readonly [Macro, string, number])[];
/**
 * The lines split last, by the text of all a split reads: the same food is split for its row, its
 * preps, the meals it is in and the reference, on every day drawn, whatever the day's targets
 * (W-237 A1). A split is a function of these texts alone, so an old one is never wrong.
 */
const splits = new Map<string, Grams>();
const MOST_SPLITS = 4_000;
/** The estimates' part of that text: fibre's types, then each macro's kinds. */
const splitText = frozenText((est) => {
  let text = `${est?.[FIBRE_TYPES] ?? ""}\n${est?.[TYPED_KINDS] ?? ""}`;
  for (const [, fields] of SPLIT) for (const f of fields) text += `\n${est?.[f] ?? ""}`;
  return text;
});

/** Which macros have kinds typed in the line's own snapshot (a stima's, W-56). */
const typedText = frozenText((values) =>
  SPLIT.map(([, fields]) =>
    fields.some((f) => values?.[f] !== undefined) ? "typed" : "",
  ).join(),
);

export function macroKinds(
  lines: readonly KindLine[],
  servings: string | null = null,
): MacroKinds {
  const out = Object.fromEntries(MACROS.map((m) => [m, {}])) as MacroKinds;
  for (const l of lines) {
    // a text no value holds between them: two lines that differ never share a key
    let key = `${servings ?? "1"}\n${l.quantity}`;
    for (const [m] of SPLIT) key += `\n${l.values[m] ?? "none"}`;
    key += `\n${splitText(l.estimates)}\n${typedText(l.values)}`;
    let grams = splits.get(key);
    if (!grams) {
      if (splits.size >= MOST_SPLITS) splits.clear();
      splits.set(key, (grams = splitLine(l, servings)));
    }
    for (const [m, k, g] of grams) out[m][k] = (out[m][k] ?? 0) + g;
  }
  return out;
}

function splitLine(l: KindLine, servings: string | null): Grams {
  const out: [Macro, string, number][] = [];
  const times = new Big(servings ?? "1");
  const byHand = typedKindsOf(l.estimates);
  for (const m of MACROS) {
    const per = l.values[m];
    if (per === undefined) continue;
    const grams = hundredth(new Big(per).times(l.quantity).times(times));
    if (grams.lte(0)) continue;
    let est = KINDS[m].map((k) => [k, Number(l.estimates?.[m + "_" + k] ?? 0)] as const);
    const listed = (l.estimates?.[FIBRE_TYPES] ?? "")
      .split(",")
      .flatMap((t) => (V1_FIBRE[t.trim()] ? [V1_FIBRE[t.trim()]!] : []));
    if (m === "fibre" && est.every(([, v]) => v <= 0) && listed.length > 0)
      est = listed.map((k) => [k, 1] as const);
    // a kind said to be 0 is known, not missing (FD-06)
    for (const [k, v] of est)
      if (v === 0 && l.estimates?.[m + "_" + k] !== undefined) out.push([m, k, 0]);
    const sum = est.reduce((a, [, v]) => a + Math.max(0, v), 0);
    if (sum <= 0) out.push([m, "none", grams.toNumber()]);
    else {
      // a kind typed is grams, on a rough food (its own snapshot) or an ingrediente (Q-689 (a)): it
      // stays as typed, the shares take what is left, and with no share that stays unsplit
      const typed = (k: string) =>
        l.values[m + "_" + k] !== undefined || byHand.includes(m + "_" + k);
      const said = est.reduce((a, [k, v]) => a + (typed(k) ? Math.max(0, v) : 0), 0);
      const all = said > 0 ? Math.max(said, Number(per)) : sum;
      const left = all - said;
      const shares = sum - said;
      const part = (g: number) => grams.times(g).div(all).toNumber();
      for (const [k, v] of est)
        if (v > 0 && typed(k)) out.push([m, k, part(v)]);
        else if (v > 0 && left > 0)
          out.push([m, k, part(said > 0 ? (v * left) / shares : v)]);
      if (left > 0 && shares <= 0) out.push([m, "none", part(left)]);
    }
  }
  return out;
}
