/**
 * number-source.ts — where a number comes from, said and changed inside its own open tile (PAT-13,
 * VIS-23; the user's 26 Dec). The kit knows no source (PAT-81): the caller answers, for a number's
 * key («kcal», «micro:zn», «kind:fiber:pectin»), its word and, where the number is the thing's
 * own, its choices. The choices
 * are the kit's own `ChoiceList`, `inside` the tile, for a micro, a kind, a macro and the kcal alike.
 */
import type { ChoiceOption } from "./ChoiceList";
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

/** The word beside the choices: none where the marked one says the same (rule 03). */
export const sourceWord = (from: NumberSource | undefined): string | undefined => {
  const on = from?.choose?.options.find((o) => o.value === from.choose!.value)?.label;
  return from?.word && from.word !== on ? from.word : undefined;
};
