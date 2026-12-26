"use client";
/**
 * number-source.ts — where a number comes from, said and changed inside its own open tile (PAT-13,
 * VIS-23; the user's 26 Dec). The kit knows no source (PAT-81): the caller answers, for a number's
 * key («kcal», «micro:zn», «kind:fiber:pectin»), its word and, where the number is the thing's
 * own, its choices. The choices
 * are the kit's own `ChoiceList`, `inside` the tile, for a micro, a kind, a macro and the kcal alike.
 */
import type { ChoiceOption } from "./ChoiceList";
import { useChosen } from "./chosen";
import type { NutrientsData } from "./nutrient-rows";

export type NumberSource = {
  /** As stored, in the app's words: «etichetta», «CIQUAL». */
  word?: string | undefined;
  /** What it can be changed to; none: not this thing's own number. */
  choose?: {
    /** What is chosen, for a screen reader («Provenienza dello zinco»). */
    label: string;
    /** The one on; "" when none of them is. */
    value: string;
    options: readonly ChoiceOption[];
    /** A refusal to show, null when saved. */
    save: (value: string) => Promise<string | null>;
  };
};
export type SourceFor = (key: string) => NumberSource | undefined;

/** Numbers that carry where they come from: every place that draws them has it, handed or not. */
export type SourcedData = NutrientsData & { from?: SourceFor | undefined };

/** A thing's numbers with their source on them: a box draws them in more than one place. */
export const withSource = (
  data: NutrientsData,
  from: SourceFor | undefined,
): SourcedData => (from ? { ...data, from } : data);

/** The sources with the last pick drawn at once, before the server has answered (W-251). */
export function useSources(source: SourceFor | undefined): {
  of: SourceFor;
  toast: ReturnType<typeof useChosen>["toast"];
} {
  const chosen = useChosen();
  return {
    toast: chosen.toast,
    of: (key) => {
      const from = source?.(key);
      const c = from?.choose;
      if (!c) return from;
      const value = chosen.now(key, c.value);
      return {
        word:
          value === c.value ? from.word : c.options.find((o) => o.value === value)?.label,
        choose: {
          ...c,
          value,
          save: (to) => {
            chosen.pick(key, c.value, to, c.save);
            return Promise.resolve(null);
          },
        },
      };
    },
  };
}

/** The word a number's text carries: none where the choice marked under it says the same (rule 03). */
export const sourceNote = (from: NumberSource | undefined): string | undefined => {
  const on = from?.choose?.options.find((o) => o.value === from.choose!.value)?.label;
  return from?.word && from.word !== on ? "· " + from.word : undefined;
};
