/**
 * A saved meal as the one meal box draws it (PAT-30; target.md B1–B2): one porzione judged
 * as the day judges a logged meal (each food with all its estimates), its nutrients, its foods
 * and what it costs. Pure: the page reads, this composes. Used by the meal's page and by its
 * row in the Library, so both say the same.
 */
import {
  energyStrip,
  type BoxDetails,
  type BoxEntry,
  type NutrientsData,
} from "@lifeos/kit";
import { common } from "@/i18n/common";
import type { WeightBook } from "@lifeos/core/account/weights";
import type { readMicroTargets } from "@lifeos/core/day";
import type { readTargetsFor } from "@lifeos/core/energy";
import {
  eatenLine,
  presetChoices,
  weighed,
  type FoodChoice,
  type RecipeChoice,
} from "@lifeos/core/food/choices";
import { costWords, entryCost } from "@lifeos/core/food/cost";
import { boxNutrients, mealFoods, mealKinds, mealTotals } from "@/features/food/composer";
import { lineEstimates } from "@lifeos/core/food/kinds";
import { MEAL_ESTIMATE_GRAMS, mealEstimateFood } from "@lifeos/core/food/meal-estimate";
import { meanPortion, waysMean } from "@lifeos/core/food/ways";
import { linesScore, linesUnscored } from "@/features/food/lines-score";
import { MOMENT_USES, type Moment } from "@lifeos/core/food/moment";
import { MOMENT_WORDS } from "@/i18n/judgements";
import { whyOf } from "@/i18n/judgements";
import { originWord } from "@/i18n/food";
import { COMPOUNDS_GROUP, ownCompounds } from "@/features/day/compound-items";
import { LIMIT_FIELD, mealLimits, microsOf } from "@/features/day/nutrients";
import { dayMicros } from "@lifeos/core/food/micros";
import type { LibraryRow } from "@/features/library/library";

export type MealRefs = {
  targets: Awaited<ReturnType<typeof readTargetsFor>>;
  micros: Awaited<ReturnType<typeof readMicroTargets>>;
  /** The person's line of low risk for alcohol, g a day (FD-65). */
  alcoholLine?: number;
  /** Every estimate of each food, by food id (`readFoodEstimates`). */
  estimates: ReadonlyMap<string, Record<string, string>>;
  /** Each pack's price in cents per 100 (his Q-53 (a)): a line naming its pack costs that. */
  packCents?: ReadonlyMap<string, string>;
  /** «Valore per euro»'s full value: the 80th percentile of his priced foods (his Q-55 (a)). */
  valueRef?: number | undefined;
  weights?: WeightBook;
  /** Where each kind and micro of a food, or of a saved stima, comes from (his §224). */
  sources?: ReadonlyMap<string, Record<string, string>>;
  /** Each saved meal's uses before a session (`readPreSessionUses`, FD-51). */
  preSession?: ReadonlyMap<string, number>;
};

export type MealDrawn = {
  data: NutrientsData;
  score: BoxEntry["score"] | undefined;
  /** Its voto not known: what its shut row draws instead (Q-636 (a)). */
  unscored: BoxEntry["unscored"];
  details: BoxDetails;
  parts: NonNullable<LibraryRow["meal"]>["parts"];
};

/**
 * A dish as its row and its box draw it, wherever it is listed: one way, `mealBox`'s; several, the
 * mean of its ricette by use (Q-567 (a), FD-02), each drawn too (`ways`, in the dish's order).
 */
export function dishBox(
  dish: RecipeChoice,
  choices: ReadonlyMap<string, FoodChoice>,
  refs: MealRefs,
): MealDrawn & { ways?: MealDrawn[] } {
  if (!dish.ways) return mealBox(dish, choices, refs);
  const drawn = dish.ways.map((w) => ({ weigh: w.weigh, ...mealBox(w, choices, refs) }));
  const { parts, by } = meanPortion(dish.ways, (l) => eatenLine(l, choices));
  const { foods: _foods, ...data } = linesData(parts, by, refs);
  const score = scoresMean(
    drawn.flatMap((d) => (d.score ? [{ weigh: d.weigh, score: d.score }] : [])),
  );
  return {
    // its measures and their kinds; no ingredient of its own to light in them
    data,
    score,
    unscored: score ? undefined : drawn.find((d) => d.unscored)?.unscored,
    details: { stats: [], lines: [], foot: "" },
    parts: [],
    ways: drawn.map(({ weigh: _weigh, ...d }) => d),
  };
}

type Score = NonNullable<BoxEntry["score"]>;

/** Several voti as one: the value and each criterion, the marche's own mean; none known, none. */
function scoresMean(of: readonly { weigh: number; score: Score }[]): Score | undefined {
  const known = of.filter((x) => x.score.value !== null);
  const [first] = known;
  if (!first) return undefined;
  const keyOf = (q: Score["parts"][number]) => q.key ?? q.name;
  const mean = (values: (s: Score) => Record<string, number>) =>
    waysMean(known.map((x) => ({ weigh: x.weigh, values: values(x.score) })));
  const parts = new Map(known.flatMap((x) => x.score.parts.map((q) => [keyOf(q), q])));
  const by = (field: "score" | "weight") =>
    mean((s) => Object.fromEntries(s.parts.map((q) => [keyOf(q), q[field]])));
  const scores = by("score");
  const weights = by("weight");
  const { compare: _compare, ...one } = first.score;
  return {
    ...one,
    value: Math.round(mean((s) => ({ value: s.value! }))["value"]!),
    parts: [...parts].map(([k, q]) => ({ ...q, score: scores[k]!, weight: weights[k]! })),
    missing: [...new Set(known.flatMap((x) => x.score.missing))],
  };
}

type Parts = RecipeChoice["parts"];
type Eaten = ReturnType<typeof presetChoices>;
/** Its lines whose food is there, each with it. */
const usedOf = ({ parts: lines, by }: Eaten) =>
  lines.flatMap((l) => {
    const f = by.get(l.key);
    return f ? [{ line: l, food: f }] : [];
  });
/** What reads nothing of the day: a saved stima's strip needs its own numbers alone. */
const NO_DAY: MealRefs = { targets: null, micros: null, estimates: new Map() };

/** The strip a shut row draws of some lines: their macros by kind, no target in it. */
export const linesStrip = (lines: Parts, by: ReadonlyMap<string, FoodChoice>) =>
  energyStrip(boxNutrients(mealTotals(lines, by), mealKinds(lines, by)));

/** `dishBox`'s strip alone: the same whatever the day (W-237 A1). */
export function dishStrip(dish: RecipeChoice, choices: ReadonlyMap<string, FoodChoice>) {
  if (dish.ways) {
    const { parts, by } = meanPortion(dish.ways, (l) => eatenLine(l, choices));
    return linesStrip(parts, by);
  }
  if (dish.estimate) return energyStrip(mealEstimateData(dish, dish.estimate, NO_DAY));
  const { parts, by } = presetChoices(dish.parts, choices);
  return linesStrip(parts, by);
}

/** `dishBox`'s voto alone: all that a shut row reads of the day's targets (W-237 A1). */
export function dishScore(
  dish: RecipeChoice,
  choices: ReadonlyMap<string, FoodChoice>,
  refs: MealRefs,
): BoxEntry["score"] | undefined {
  const of = (w: RecipeChoice) =>
    mealJudged(w, usedOf(presetChoices(w.parts, choices)), refs).score;
  if (!dish.ways) return of(dish);
  return scoresMean(
    dish.ways.flatMap((w) => {
      const score = of(w);
      return score ? [{ weigh: w.weigh, score }] : [];
    }),
  );
}

/** A meal's voto, its moment beside it; or, not known, what its shut row draws (Q-636 (a)). */
function mealJudged(
  recipe: RecipeChoice,
  used: ReturnType<typeof usedOf>,
  refs: MealRefs,
): Pick<MealDrawn, "score" | "unscored"> {
  const judged = used.map((u) => {
    // a line naming its pack is priced by it, for «valore» as for the cost (Q-53, Q-55)
    const pack = u.line.format ? refs.packCents?.get(u.line.format) : undefined;
    return {
      key: u.line.key,
      quantity: u.line.quantity,
      values: pack ? { ...weighed(u.food), cents: pack } : weighed(u.food),
      estimates: estimatesOf(u.food, refs),
    };
  });
  const judge = (moment: Moment | null) =>
    linesScore(
      judged,
      null,
      refs.targets,
      refs.micros,
      null,
      refs.weights?.["food"],
      refs.valueRef,
      moment,
    );
  const scored = recipe.estimate ? undefined : judge(null);
  const unscored =
    recipe.estimate || scored
      ? undefined
      : linesUnscored(
          judged,
          null,
          refs.targets,
          refs.micros,
          null,
          refs.weights?.["food"],
          refs.valueRef,
        );
  // its score in the moment he uses it in, read against its score alone (FD-51, VIS-113's compare;
  // Q-181 (a): only from `MOMENT_USES` uses, and only where the moment reads it better)
  const fuel =
    scored && (refs.preSession?.get(recipe.recipeId) ?? 0) >= MOMENT_USES
      ? judge("preSession")
      : undefined;
  const compared =
    scored && fuel && fuel.value !== null && fuel.value > (scored.value ?? 0)
      ? {
          ...scored,
          compare: {
            label: MOMENT_WORDS.preSession.name,
            value: fuel.value,
            scores: Object.fromEntries(fuel.parts.map((q) => [q.key ?? q.name, q.score])),
          },
        }
      : scored;
  const score = compared && withWhy(compared);
  return { score, unscored };
}

export function mealBox(
  recipe: RecipeChoice,
  /** His choices; a line with a preset is read as eaten after its preps (Q-410 (a)). */
  choices: ReadonlyMap<string, FoodChoice>,
  refs: MealRefs,
): MealDrawn {
  const eaten = presetChoices(recipe.parts, choices);
  const used = usedOf(eaten);
  const data = recipe.estimate
    ? mealEstimateData(recipe, recipe.estimate, refs)
    : linesData(eaten.parts, eaten.by, refs);
  const { score, unscored } = mealJudged(recipe, used, refs);
  const cost = costWords(
    entryCost(
      used.map((u) => {
        const pack = u.line.format ? refs.packCents?.get(u.line.format) : undefined;
        return {
          quantity: u.line.quantity,
          values: pack ? { ...weighed(u.food), cents: pack } : weighed(u.food),
          name: u.food.name,
        };
      }),
    ),
  );
  const parts = used.map((u) => ({
    name: u.food.name,
    brand: u.food.brand ?? "",
    quantity: u.line.quantity,
    unit: u.food.unit,
    href: u.food.foodId ? "/cibo/cibo/" + u.food.foodId : null,
    of: u.food.drawing ?? {},
  }));
  return {
    data,
    score,
    unscored,
    details: {
      stats: cost ? [{ label: common.doors.cost, value: cost }] : [],
      lines: parts.map((p) => ({ label: p.name, value: p.quantity })),
      foot: "",
    },
    parts,
  };
}

/**
 * What some lines of food give, as the meal box draws it: the nutrients with each food a part,
 * the limits and the vitamins and minerals against the day's (his §174, §183). A food is one line
 * of 100 g (his §217–§218: its box shows all a meal's does).
 */
/** A food's estimates per 100, a brand's own over its food's (his §224); none when unknown. */
export function estimatesOf(
  f: FoodChoice,
  refs: MealRefs,
  /** Per 100 g eaten (a food's own box), not as weighed (a line of it; FD-09). */
  eaten = false,
): Record<string, string> | undefined {
  // one merge for every place (lineEstimates)
  // a choice read after its preset preps carries them as a day's line does (Q-410 (a))
  return lineEstimates(
    { itemId: f.foodId, productId: f.productId, values: f.per100 },
    refs.estimates,
    eaten,
  );
}

/**
 * A saved stima's box: a cibo's (rings, limits, every micro, each one's origin; W-56), the numbers
 * the whole stima's; one not typed is «—», to be typed (FD-06).
 */
function mealEstimateData(
  mealEstimate: Pick<RecipeChoice, "key" | "name" | "recipeId">,
  totals: Record<string, string>,
  refs: MealRefs,
): NutrientsData {
  const from = Object.entries(refs.sources?.get(mealEstimate.recipeId) ?? {});
  const data = linesData(
    [{ key: mealEstimate.key, quantity: String(MEAL_ESTIMATE_GRAMS) }],
    new Map([[mealEstimate.key, mealEstimateFood(mealEstimate, totals)]]),
    refs,
    Object.fromEntries(from.map(([f, s]) => [f, originWord(s)])),
    true,
  );
  return {
    ...data,
    // its own numbers, and where each comes from (MOD-12)
    ...(refs.sources ? { sources: Object.fromEntries(from) } : {}),
    // its own kcal, never what its macros make (W-246)
    ...(totals["kcal"] === undefined ? {} : { kcal: { v: Number(totals["kcal"]) } }),
    macros: data.macros.map((m) =>
      totals[CATALOG_MACRO[m.key] ?? m.key] === undefined ? { ...m, unknown: true } : m,
    ),
  };
}

/** The kit's macro keys → the catalog's («fiber» is «fibre» there). */
const CATALOG_MACRO: Record<string, string> = { fiber: "fibre" };

export function linesData(
  lines: RecipeChoice["parts"],
  by: ReadonlyMap<string, FoodChoice>,
  refs: MealRefs,
  /** Field → where its number comes from, in his words (a food's, his §224). */
  origins?: Record<string, string>,
  /** A food's own box: per 100 g eaten, its label's values (FD-09); its `by` carries no share. */
  eaten = false,
): NutrientsData {
  const used = usedOf({ parts: lines, by });
  const totals = mealTotals(lines, by);
  const kinds = mealKinds(lines, by);
  const base = boxNutrients(totals, kinds, mealFoods(lines, by));
  // a pasto with no food left: nothing is known of it, so each number is «—», never 0 (FD-06, W-244)
  const none = used.length === 0;
  if (none) base.macros = base.macros.map((m) => ({ ...m, unknown: true }));
  // a stima held says less than a cibo: a sum it has no number for is a floor, «≥» (FD-06, W-56)
  const floor = (f: string) =>
    used.some((u) => u.line.mealEstimate && u.food.per100[f] === undefined)
      ? { atLeast: true }
      : {};
  base.macros = base.macros.map((m) => ({
    ...m,
    ...floor(CATALOG_MACRO[m.key] ?? m.key),
  }));
  return {
    ...base,
    ...(origins
      ? {
          macros: base.macros.map((m) => {
            const field = CATALOG_MACRO[m.key] ?? m.key;
            const own = Object.fromEntries(
              Object.entries(origins).flatMap(([f, o]) =>
                f.startsWith(field + "_") ? [[f.slice(field.length + 1), o]] : [],
              ),
            );
            return Object.keys(own).length ? { ...m, origins: own } : m;
          }),
        }
      : {}),
    // its limits against the day's, for the «limiti» side of «Micro» (his §183, FD-33)
    ...(() => {
      // a stima's sugars are the label's until its free ones are typed
      const known = used.some((u) =>
        u.food.foodId ? u.food.estimates : u.food.per100["carbs_free"] !== undefined,
      );
      const limits = mealLimits(
        (f) => totals[f] ?? 0,
        known ? (kinds.carbs["free"] ?? 0) : null,
        refs.targets,
      ).map((l) =>
        // a food's own box: a limit it does not store is «—», typed in place, never a 0 (W-171)
        (eaten || none) && !l.name && totals[LIMIT_FIELD[l.key]] === undefined
          ? { ...l, unknown: true }
          : { ...l, ...floor(l.name ? "carbs_free" : LIMIT_FIELD[l.key]) },
      );
      return limits.length ? { limits } : {};
    })(),
    // its vitamins and minerals, for the «Micro» cell (his §174), against the day's need
    micros: withOwn(
      withFloor(
        microsOf(
          dayMicros([
            {
              servings: null,
              lines: used.map((u) => ({
                quantity: u.line.quantity,
                values: weighed(u.food),
                ...(estimatesOf(u.food, refs, eaten)
                  ? { estimates: estimatesOf(u.food, refs, eaten)! }
                  : {}),
              })),
            },
          ]),
          refs.micros,
          origins,
          eaten || none,
        ),
        (m) => floor(m === "na" ? "salt" : m),
      ),
      eaten && used.length === 1 && used[0]!.food.foodId
        ? ownCompounds(
            estimatesOf(used[0]!.food, refs, true),
            used[0]!.food.drawing?.["group"],
            refs.alcoholLine,
            origins,
          )
        : [],
    ),
  };
}

/** A food's own alcohol and EPA+DHA after its micros (FD-65). */
const withOwn = (
  m: NonNullable<NutrientsData["micros"]>,
  items: ReturnType<typeof ownCompounds>,
): typeof m =>
  items.length ? { ...m, groups: [...m.groups, { name: COMPOUNDS_GROUP, items }] } : m;

/** Each micro some line has no number for, said as a floor. */
const withFloor = (
  m: NonNullable<NutrientsData["micros"]>,
  floor: (field: string) => { atLeast?: boolean },
): typeof m => ({
  ...m,
  groups: m.groups.map((g) => ({
    ...g,
    items: g.items.map((x) => (x.key ? { ...x, ...floor(x.key) } : x)),
  })),
});

/** Each criterion of a food score with what «Come valutiamo» says of it, for its tile when picked
 *  (his §195) — a meal's and a food's alike (his §241 (h)). */
export function withWhy<S extends { parts: { key?: string; why?: string }[] }>(
  score: S,
): S {
  return {
    ...score,
    parts: score.parts.map((q) => {
      // a criterion already saying its own words keeps them (a meal's moment, FD-51)
      const why = q.why ?? (q.key ? whyOf("food", q.key) : undefined);
      return why ? { ...q, why } : q;
    }),
  };
}

type Judged = {
  key: string;
  name: string;
  score?: {
    value: number | null;
    parts: { key?: string; name: string; score: number }[];
  };
};

/**
 * Each brand's score read against the best of the others (VIS-113: hatched where it is higher;
 * the W-41 study: «another marca»), keyed by brand; one brand alone has nothing to read against.
 */
export function againstBest<T extends Judged>(
  all: T[],
): Record<string, Omit<T, "key" | "name">> {
  return Object.fromEntries(
    all.map(({ key, name: _name, ...own }) => {
      const best = all
        .filter((o) => o.key !== key && o.score?.value != null)
        .sort((a, b) => b.score!.value! - a.score!.value!)[0];
      const s = own.score;
      return [
        key,
        s && best?.score
          ? {
              ...own,
              score: {
                ...s,
                compare: {
                  label: best.name,
                  value: best.score.value!,
                  scores: Object.fromEntries(
                    best.score.parts.map((q) => [q.key ?? q.name, q.score]),
                  ),
                },
              },
            }
          : own,
      ];
    }),
  ) as Record<string, Omit<T, "key" | "name">>;
}
