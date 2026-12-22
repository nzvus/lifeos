/**
 * features/progress/models.ts — «Come valutiamo» (V-16, the board Scores):
 * each E7 model in the person's words — its name, what it judges, each
 * part's name and why, its weight as a share and the range it may move in,
 * locked health limits. The words are the board's; the numbers come from
 * the registry (core/engines/judgements), so the page never disagrees with
 * the scores. Pure.
 */
import { F } from "@lifeos/kit";
import { REGISTRY, type ScoringModel } from "@lifeos/core/engines/judgements";
import { MODEL_WORDS, OWN_NOTE, REFERENCE_WORDS, whyOf } from "@/i18n/judgements";

export { MODEL_WORDS, REFERENCE_WORDS } from "@/i18n/judgements";

export type ModelPage = {
  id: string;
  name: string;
  fam: string;
  sub: string;
  intro: string;
  since: string;
  sources: string;
  parts: {
    key: string;
    name: string;
    why: string;
    /** The default weight as a share of the total, "40 %". */
    share: string;
    /** What it is judged against (MOD-43): one, or a combination where the worse counts. */
    against: { short: string; line: string }[];
    /** Its weight's own number and the range it may move in. */
    weight: number;
    min: number;
    max: number;
    locked: boolean;
  }[];
};

export function modelPage(model: ScoringModel): ModelPage {
  const w = MODEL_WORDS[model.id]!;
  const total = model.parts.reduce((a, p) => a + p.weight.default, 0) || 1;
  return {
    id: model.id,
    name: w.name,
    fam: w.fam,
    sub: w.sub,
    intro: w.intro,
    since: model.date,
    sources: [
      ...model.sources,
      ...(model.parts.some((p) => p.own) ? [OWN_NOTE] : []),
    ].join(" · "),
    parts: model.parts.map((p) => ({
      key: p.key,
      name: w.parts[p.key]?.name ?? p.key,
      why: whyOf(model.id, p.key) ?? p.why,
      // Against what (the worse counts when more than one), for «Perché?» and the tile.
      against: p.ref.map((r) => REFERENCE_WORDS[r]),
      share: F.num((p.weight.default / total) * 100, "%"),
      weight: p.weight.default,
      min: p.weight.min,
      max: p.weight.max,
      locked: !!p.locked,
    })),
  };
}

/** The models with words, in the tabs' order. */
export const MODELS = Object.keys(MODEL_WORDS).flatMap((id) => {
  const m = REGISTRY.find((r) => r.id === id);
  return m ? [m] : [];
});
