/**
 * features/box/number-source.ts — where a number comes from, for its open tile (MOD-12, VIS-23,
 * PAT-13): its word, and its three choices when the number is the thing's own. One builder for an
 * ingrediente, a marca, a typed pasto and a rough food of the day. Pure.
 */
import type { NutrientsData, SourceFor } from "@lifeos/kit";
import { sourceKind, SOURCES, type SourceKind } from "@lifeos/core/food/source";
import { food, originWord } from "@/i18n/food";
import { typedField } from "./typed-field";

const W = food.brands.source;
const OPTIONS = SOURCES.map((value) => ({ value, ...W.of[value] }));

export function numberSources(
  /** The thing's own numbers (`NutrientsData.sources`); none: a sum, nothing to say. */
  sources: NutrientsData["sources"],
  /** Saves the source of a field: a refusal, or null. */
  save?: (field: string, to: SourceKind) => Promise<string | null>,
): SourceFor | undefined {
  if (!sources) return undefined;
  return (key) => {
    const field = typedField(key);
    const was = sources[field];
    // sodium is read from the salt (Q-550 (a)): its source is the salt's
    if (was === undefined || field === "na") return undefined;
    return {
      word: was === null ? undefined : originWord(was),
      ...(save
        ? {
            choose: {
              label: W.label,
              value: sourceKind(was) ?? "",
              options: OPTIONS,
              save: (to: string) => save(field, to as SourceKind),
            },
          }
        : {}),
    };
  };
}
