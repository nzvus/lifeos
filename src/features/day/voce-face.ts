/**
 * A voce's line on the day, after its rows (PAT-108, VIS-111; types-left task 8, his 29 Nov:
 * «sono sintomo di qualcosa di più grande?»). `present` still writes a sentence and pills for
 * every type; a voce on the door shows neither: every fact of it is a tile of its box or sits
 * in its panel, said once (rule 03). One rule, no type named:
 * - **a pasto** keeps what its own box reads (its dish from the sentence, its pills);
 * - **every other voce**: no sentence, no pill but a previsto's origin (ATT-143, a link that
 *   opens it); its head's value is its own, else its grown value's, else its row's.
 * Pure.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { Grown } from "./session-grown";

type Pill = NonNullable<BoxEntry["pills"]>[number];

export function voceFace<T extends BoxEntry>(
  shown: T,
  o: {
    /** It has a box of its own (the pasto's `MealBox`). */
    own: boolean;
    /** Its value grown, by its builder or by its row. */
    dose: Grown | null;
    /** A previsto's origin (`fromTag`). */
    from: Pill | null;
    /** Its level-0 row's value when nothing else says it (a come stai's «4/5»). */
    head?: string | null;
  },
) {
  const { meta, pills, members, ...bare } = shown;
  const kept = o.own && !o.dose ? (pills ?? []) : [];
  const all = [...kept, ...(o.from ? [o.from] : [])];
  const value = bare.value || o.dose?.value || o.head || "";
  return {
    ...bare,
    ...(o.own && meta && !o.dose ? { meta } : {}),
    // a session's drawings of its exercises: its tiles name them when grown (§283)
    ...(members && !o.dose?.facts && !o.dose?.cube ? { members } : {}),
    ...(o.dose ? { gauge: o.dose.gauge } : {}),
    ...(value ? { value } : {}),
    ...(all.length > 0 ? { pills: all } : {}),
  };
}
