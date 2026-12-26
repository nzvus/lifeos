/**
 * features/library/nature-facts.ts — what a food is, as tiles changed where they are (PAT-13): its
 * group (Q-51 (a), VIS-30) and its origin, plant, animal or both (FD-94). Both are the food's: a
 * brand's box shows and changes them on its food. Each choice says its words, read before it is
 * picked (Q-507 (C)); not known, «—». Pure.
 */
import { ICONS, type Fact } from "@lifeos/kit";
import { food } from "@/i18n/food";

const W = food.brands.facts;

/** The groups he picks from: the icons' list, in its order (VIS-30). */
const GROUPS = Object.entries(ICONS.foodGroups).map(([value, [label]]) => ({
  value,
  label,
}));
const ORIGINS = Object.entries(W.origins).map(([value, label]) => ({ value, label }));

export type NatureField = "group" | "origin";

export function natureFacts(
  /** The food's words that pick its drawing, and its origin with them. */
  of: Readonly<Record<string, string>> | undefined,
  save?: (field: NatureField, value: string) => Promise<string | null>,
): Fact[] {
  const tile = (
    key: NatureField,
    label: string,
    options: readonly { value: string; label: string }[],
  ): Fact[] => {
    const value = of?.[key] ?? "";
    const word = options.find((o) => o.value === value)?.label;
    if (word === undefined && !save) return [];
    return [
      {
        key,
        label,
        shown: word ?? "—",
        ...(word !== undefined ? { about: { of: key + ":" + value, title: word } } : {}),
        ...(save
          ? { choose: { value, options, of: key, save: (v: string) => save(key, v) } }
          : {}),
      },
    ];
  };
  return [...tile("group", W.group, GROUPS), ...tile("origin", W.origin, ORIGINS)];
}
