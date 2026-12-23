/**
 * The score a line's food would have on each of its brands (W-214, Q-646 (a)): said on the brand's
 * chip under the line, small and open. By the line's own judge — the brand read as eaten after the
 * line's preps, per 100 kcal — so the chip on says what the line says. By the preps asked
 * (`pickKey`; «» none). Pure.
 */
import { presetChoices, weighed, type FoodChoice } from "@lifeos/core/food/choices";
import { pickKey } from "@lifeos/core/food/states";
import { foodScore } from "@/features/day/score";
import { estimatesOf, type MealRefs } from "./elenco/meal-box";

/** A line's food, judged: its values as eaten, its estimates after the same preps. */
export function lineJudge(c: FoodChoice | undefined, refs: MealRefs) {
  if (!c?.foodId) return undefined;
  const est = estimatesOf(c, refs);
  return foodScore(
    weighed(c),
    est,
    refs.targets,
    refs.micros,
    est?.["group"],
    refs.weights,
    refs.valueRef,
  );
}

export function brandScores(
  key: string,
  by: ReadonlyMap<string, FoodChoice>,
  refs: MealRefs,
  /** Every pick of preps its food's lines have here. */
  picks: Iterable<readonly string[]>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const preps of picks) {
    const eaten = preps.length
      ? presetChoices([{ key, quantity: "100", stati: [...preps] }], by)
      : by;
    const v = lineJudge(eaten.get(key), refs)?.value;
    if (v != null) out[pickKey(preps)] = v;
  }
  return out;
}

/** The picks of preps each food's lines have, none always first: by the food's key. */
export function picksByFood(
  lines: Iterable<{ food: string; stati?: readonly string[] | undefined }>,
): Map<string, readonly string[][]> {
  const seen = new Map<string, Map<string, string[]>>();
  for (const l of lines) {
    const picks = seen.get(l.food) ?? new Map([["", [] as string[]]]);
    picks.set(pickKey(l.stati ?? []), [...(l.stati ?? [])]);
    seen.set(l.food, picks);
  }
  return new Map([...seen].map(([k, p]) => [k, [...p.values()]]));
}
