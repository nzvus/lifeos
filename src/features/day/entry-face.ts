/**
 * An entry's line on the day, after its rows (PAT-108, VIS-111; types-left task 8, his 29 Nov:
 * «sono sintomo di qualcosa di più grande?»). `present` still writes a sentence and pills for
 * every type; an entry on the door shows neither: every fact of it is a tile of its box or sits
 * in its panel, said once (rule 03). One rule, no type named:
 * - **a meal** keeps its sentence (its dish), no pill: its context, estimate, origine are tiles
 *   of its box as every entry's (ATT-144, rule 07; his crop of 1 Dec);
 * - **every other entry**: no sentence, no pill; its head's value is its own, else its grown
 *   value's, else its row's. A planned's origin is a tile of its action row (`EntryRow`, Q-180).
 * Pure.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { Grown } from "./session-grown";

export function entryFace<T extends BoxEntry>(
  shown: T,
  o: {
    /** It has a box of its own (the meal's `MealBox`). */
    own: boolean;
    /** Its value grown, by its builder or by its row. */
    dose: Grown | null;
    /** Its level-0 row's value when nothing else says it (a come stai's «4/5»). */
    head?: string | null;
  },
) {
  // no pill on any entry: each fact is a tile of its box (rule 03)
  const { meta, pills: _pills, members, ...bare } = shown;
  const value = bare.value || o.dose?.value || o.head || "";
  return {
    ...bare,
    ...(o.own && meta && !o.dose ? { meta } : {}),
    // a session's drawings of its exercises: its tiles name them when grown (§283)
    ...(members && !o.dose?.facts && !o.dose?.cube ? { members } : {}),
    ...(o.dose ? { gauge: o.dose.gauge } : {}),
    ...(value ? { value } : {}),
  };
}
