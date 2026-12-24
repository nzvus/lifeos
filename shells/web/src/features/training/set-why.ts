/**
 * What a bar of the gym's card says when it is touched (W-211; PAT-112): a set to do, why it
 * asks what it asks and the range it aims at. Pure: the reason is core's (`whySets`), the words
 * `i18n/training.ts`. No sentence at rest (his 22 Dec).
 */
import { whySets, type SetWhy } from "@lifeos/core/engines/training/why";
import { guideOf } from "@lifeos/core/training/plan";
import { F } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { GymExercise } from "./gym-types";

const W = training.gym.why;

/** The tile a touched bar opens; its title, the bar's own name, is `setBars`'. */
export type BarSays = { text: string; note?: string };

export type Proposal = Pick<GymExercise, "pattern" | "proposed" | "lastSets"> & {
  dumbbells?: boolean;
};

/** A load as he reads it on the rack: a pair is «2 × 8 kg». */
const load = (kg: number, pair?: boolean) =>
  // to the gram he can lift (18,75), never a rounded one
  (pair ? "2 × " + F.n(kg / 2, 2) : F.n(kg, 2)) + "\u00a0kg";
const secs = (s: number) => (s < 120 ? F.num(s, "s") : F.num(Math.round(s / 60), "min"));

/** The range the exercise's sets aim at, as written: «8–12 ripetizioni», «30–60 s», «20–45 min». */
export function rangeText(pattern: string | null): string | null {
  const g = guideOf(pattern);
  if (!g) return null;
  const [lo, hi] = g.reps;
  if (g.progression !== "time") return W.repsRange(lo + "–" + hi);
  return F.range(lo, hi, g.role === "cardio" ? "min" : "s");
}

function words(why: SetWhy, x: Proposal, i: number): string {
  const q = x.proposed[i]!;
  const guide = guideOf(x.pattern);
  const [lo, hi] = guide?.reps ?? [0, 0];
  const kg = (v: number) => load(v, x.dumbbells);
  const reps = training.exercise.reps(q.reps ?? 0);
  switch (why.kind) {
    case "start":
      return !guide ? W.free : guide.progression === "time" ? W.startTime : W.start;
    case "asIs":
      return W.asIs;
    case "up":
      return W.up(kg(why.kg), kg(why.fromKg), hi, reps, why.rule.on === "heavy");
    case "lighter":
      return W.lighter(kg(why.kg));
    case "down":
      return W.down(kg(why.kg), kg(why.fromKg), lo, why.kg <= why.fromKg / 2);
    case "addLoad":
      return W.addLoad(hi, reps);
    case "effort":
      return W.effort(reps, lo);
    case "again":
      return W.again(reps, String(why.were));
    case "time": {
      const now = q.durationS ?? 0;
      const pct = Math.round((now / why.fromS - 1) * 100);
      return pct > 0 ? W.time(secs(now), secs(why.fromS), pct) : W.timeTop(secs(now));
    }
    case "stay": {
      const rule =
        why.rule.on === "reps"
          ? W.repsOnly(hi)
          : why.rule.on === "heavy"
            ? W.risesHeavy(hi, kg(why.rule.kg))
            : why.rule.on === "one"
              ? W.risesOne(hi)
              : W.rises(hi);
      const head =
        why.more > 0 ? W.more(reps, why.more) : why.top ? W.top(reps) : W.same(reps);
      return head + rule;
    }
  }
}

/** Each proposed working set's words, in order. */
export function whyTexts(x: Proposal): BarSays[] {
  const range = rangeText(x.pattern);
  const whys = whySets({
    guide: guideOf(x.pattern),
    last: x.lastSets.map((s) => ({
      reps: s.reps,
      loadKg: s.loadKg,
      durationS: s.durationS ?? null,
      rir: s.rir ?? null,
      warmup: false,
    })),
    proposed: x.proposed,
  });
  return whys.map((w, i) => ({
    text: words(w, x, i),
    ...(range ? { note: W.range(range) } : {}),
  }));
}

/** A warm-up to do: its load against the first working set's. */
export function warmText(
  kg: number,
  x: Pick<Proposal, "proposed" | "dumbbells">,
): BarSays | null {
  const first = Number(x.proposed[0]?.loadKg ?? 0);
  return kg > 0 && first > 0
    ? { text: W.warm(load(kg, x.dumbbells), Math.round((kg / first) * 100)) }
    : null;
}
