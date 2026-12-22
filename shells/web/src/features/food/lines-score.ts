/**
 * features/food/lines-score.ts — a meal's score (E7 FOOD) from its lines:
 * pure, no database, so the composer scores the meal as it is built and Today
 * scores the logged one the same way (dossiers/meal-score.md §8).
 */
import { MOMENT_WORDS, REFERENCE_WORDS, criterionNote, whyOf } from "@/i18n/judgements";
import type { BoxEntry } from "@lifeos/kit";
import type { FoodTargets } from "@lifeos/core/day";
import { FOOD, score, type Weights } from "@lifeos/core/engines/judgements";
import type { MicroTarget } from "@lifeos/core/engines/targets";
import {
  MOMENT_READS,
  MOMENT_WEIGHT,
  inMoment,
  type Moment,
} from "@lifeos/core/food/moment";
import { foodParts, lineCuts, partsOf } from "@lifeos/core/food/score";

export const PART_WORDS: Record<string, string> = {
  density: "densità di nutrienti",
  limits: "limiti",
  value: "valore",
  portion: "porzione",
  carbsQuality: "qualità dei carboidrati",
  fatQuality: "qualità dei grassi",
  satiety: "sazietà",
  variety: "varietà",
};
/** Each criterion's short name, for its tile (his §189, V-A). */
export const PART_SHORT: Record<string, string> = {
  density: "densità",
  limits: "limiti",
  value: "valore",
  portion: "porzione",
  carbsQuality: "q. carbo",
  fatQuality: "q. grassi",
  satiety: "sazietà",
  variety: "varietà",
};
/**
 * The measures each criterion is made from, the most important first (FD-51; his §181, §189,
 * §191): a criterion picked widens its first two measures and lights the rest; a measure picked
 * lights the criteria it feeds and widens the two that weigh most. The kcal feed every criterion
 * «per 100 kcal»; here only those they decide. Micro holds the limits' salt (§190).
 */
export const CRITERION_SOURCES: Record<string, string[]> = {
  density: ["protein", "micro", "fiber", "fat"],
  // sale is a tile of its own since W-40 zone 4
  limits: ["micro", "fat", "carbs", "salt"],
  portion: ["kcal", "protein", "carbs", "fat", "fiber"],
  carbsQuality: ["carbs", "fiber"],
  fatQuality: ["fat"],
  satiety: ["protein", "fiber"],
  variety: ["kcal"],
  // value per euro reads the price: no tile, it lights the confezione and the price line (Q-192)
  value: ["price"],
};
/** Why a criterion does not count for this meal (his 19 Nov: «che significa "senza: …"?»). */
const MISSING_WHY: Record<string, string> = {
  value: "manca il prezzo",
  portion: "conta nel giorno",
};
const LIMIT_WORDS: Record<string, string> = {
  sodium: "sale",
  saturated: "grassi saturi",
  freeSugars: "zuccheri liberi",
  trans: "grassi trans",
};

/** «Come valutiamo», one model at a time (`?modello=`). */
const HOW = "/oggi/andamento/come-valutiamo?modello=";

/** The day's references the food parts read (E5), from the targets. */
export function dailyRefs(
  targets: FoodTargets,
  microTargets: readonly MicroTarget[] | null,
  valueRef?: number,
) {
  return {
    kcal: targets.kcal,
    // A day without a protein or fibre target: that nutrient is left out of density.
    protein: targets.protein ?? 0,
    fibre: targets.fibre ?? 0,
    micros: Object.fromEntries((microTargets ?? []).map((t) => [t.micro, t.value])),
    ...(valueRef ? { valueRef } : {}),
  };
}

/**
 * A pasto whose voto is not known (Q-636 (a), W-241): enough kcal to be judged, too few nutrients
 * known for density. Its known criteria at their grade and the others marked not known, each as
 * wide as its weight, for the row's small drawing; no number. Undefined when it has a voto, or
 * would never get one.
 */
export function linesUnscored(
  lines: Parameters<typeof foodParts>[0],
  servings: string | null,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
  portion: number | null = null,
  weights?: Weights,
  valueRef?: number,
): BoxEntry["unscored"] {
  if (targets === null) return undefined;
  const parts = foodParts(lines, servings, dailyRefs(targets, microTargets, valueRef));
  if (!parts || parts.density !== null) return undefined;
  const grades: Record<string, number | null> = { ...partsOf(parts), portion };
  // «porzione» is the day's to judge, not a thing's alone: left out, as in a voto
  const out = new Set<string>([
    ...parts.notItsOwn,
    ...(portion === null ? ["portion"] : []),
  ]);
  const drawn = Object.fromEntries(
    Object.entries(grades).map(([k, g]) => [k, out.has(k) ? null : (g ?? 0)]),
  );
  return score(FOOD, drawn, weights).parts.map((p) => {
    const { place } = criterionNote(FOOD.id, p.key);
    return {
      name: PART_WORDS[p.key] ?? p.key,
      key: p.key,
      score: p.score,
      weight: p.weight,
      ...(place === undefined ? {} : { place }),
      ...(grades[p.key] === null ? { unknown: true as const } : {}),
    };
  });
}

export function linesScore(
  lines: Parameters<typeof foodParts>[0],
  servings: string | null,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
  /** «Porzione» (FD-55): its score in its day, 0–1; null for a thing alone. */
  portion: number | null = null,
  /** The person's weights for FOOD (V-16); missing: the defaults. */
  weights?: Weights,
  /** «Valore per euro»'s full value (his Q-55 (a)); none: left out. */
  valueRef?: number,
  /** Its moment in its day (`momentOf`, FD-51); null for a thing alone. */
  moment: Moment | null = null,
): BoxEntry["score"] | undefined {
  if (targets === null) return undefined;
  const refs = dailyRefs(targets, microTargets, valueRef);
  const parts = foodParts(lines, servings, refs);
  // Without density (too few nutrients known) only the limits would speak: «no excess» is
  // not «good food» (a cake scored 100 on them alone). No score then.
  if (!parts || parts.density === null) return undefined;
  // Each line's share of each criterion's input (MOD-61): the link the score bar draws;
  // varietà, valore and porzione are drawn whole (W-180, Q-635 (a)).
  const cuts = lineCuts(lines, servings, refs);
  const alone = score(FOOD, { ...partsOf(parts), portion }, weights, undefined, cuts);
  const fuel = moment
    ? score(
        FOOD,
        { ...partsOf(inMoment(parts, moment)), portion },
        weights,
        MOMENT_WEIGHT[moment],
        cuts,
      )
    : null;
  // a moment never lowers (Q-484): a meal good out of its moment stays so; it counts only
  // where it reads the meal better (a slow-carb meal before a session is no worse: Burdon 2017)
  const counted =
    fuel !== null && (fuel.value ?? -1) > (alone.value ?? -1) ? moment : null;
  const s = counted ? fuel! : alone;
  // a criterion the moment reads its own way, or weighs its own way, says so (MOD-43, Q-49 (a))
  const momentNote = (key: string) => {
    const said = counted ? MOMENT_WORDS[counted].parts[key] : undefined;
    if (!counted || !said) return {};
    const why = whyOf(FOOD.id, key, said)!;
    return {
      why,
      ...(MOMENT_READS[counted].includes(key)
        ? { against: REFERENCE_WORDS.context.line, refs: ["context"] as const }
        : {}),
    };
  };
  if (s.value === null) return undefined;
  const split = (p: (typeof s.parts)[number]) => {
    const xs = p.pieces?.map((x) => x.share) ?? [];
    return xs.length === lines.length && lines.length > 1
      ? { split: Object.fromEntries(lines.map((l, i) => [l.key ?? String(i), xs[i]!])) }
      : {};
  };
  // Over its allowance: the limit that decided it, by name.
  const worst = Object.entries(parts.detail.limits).sort((a, b) => b[1] - a[1])[0];
  const over = worst && worst[1] > 1 ? " · " + (LIMIT_WORDS[worst[0]] ?? worst[0]) : "";
  return {
    value: s.value,
    parts: s.parts.map((p) => ({
      name: (PART_WORDS[p.key] ?? p.key) + (p.key === "limits" ? over : ""),
      key: p.key,
      short: PART_SHORT[p.key] ?? p.key,
      ...criterionNote(s.model, p.key),
      ...momentNote(p.key),
      score: p.score,
      weight: p.weight,
      ...split(p),
    })),
    missing: s.missing.map(
      (k) => (PART_WORDS[k] ?? k) + " (" + (MISSING_WHY[k] ?? "pochi dati") + ")",
    ),
    how: HOW + FOOD.id,
  };
}
