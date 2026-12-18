/**
 * day/score-box.ts — a model's score as a box's score tiles (E7; his §189–§192, §298): the
 * engine's score (`core/engines/judgements`) with each criterion's words, its note and its
 * reference. Moved here from the web shell's `features/day/score.ts` (change
 * `2026-12-18-acqua-local`, slice 8) so the device's worker draws the water's box as the server
 * does; the words are data the shell makes (`ScoreWords`, PAT-81: UI strings stay in the shell),
 * so they cross to the worker as they are.
 */
import type { WeightBook } from "@lifeos/core/account/weights";
import { score, type ScoringModel } from "@lifeos/core/engines/judgements";
import type { BoxEntry } from "@lifeos/kit";

/** One criterion's words: its name, its tile's short name, its note (description, reference). */
export type CriterionWords = {
  name: string;
  short: string;
  note: {
    why?: string;
    against?: string;
    refs?: readonly string[];
    icon?: string;
    place?: number;
  };
};

/** A model's words: each criterion's, what a missing one says after its name, the link to how. */
export type ScoreWords = {
  parts: Readonly<Record<string, CriterionWords>>;
  missing: string;
  how: string;
};

/** The score's tiles; undefined when nothing can be judged. */
export function scoreBox(
  model: ScoringModel,
  parts: Readonly<Record<string, number | null>>,
  words: ScoreWords,
  weights?: WeightBook,
  /** Per criterion, his usual range of its score (a history reference's bracket, MOD-43). */
  bands?: Readonly<Record<string, [number, number] | null>>,
): BoxEntry["score"] | undefined {
  const s = score(model, parts, weights?.[model.id]);
  if (s.value === null) return undefined;
  return {
    value: s.value,
    parts: s.parts.map((p) => {
      const w = words.parts[p.key];
      const band = bands?.[p.key];
      return {
        name: w?.name ?? p.key,
        key: p.key,
        short: w?.short ?? p.key,
        score: p.score,
        weight: p.weight,
        ...w?.note,
        ...(band ? { refBand: band } : {}),
      };
    }),
    // a tile's name is short, the missing one's too (his §289: the tiles in one row)
    missing: s.missing.map((k) => (words.parts[k]?.short ?? k) + words.missing),
    how: words.how,
  };
}
