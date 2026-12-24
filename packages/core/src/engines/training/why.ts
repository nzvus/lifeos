/**
 * E6 Training — why a proposed set asks what it asks (W-211, MOD-52; TR-30…TR-32), read from the
 * sets themselves: his last time beside the proposal. `Target.reason` alone cannot say it — a
 * `hold` keeps the load and still adds a rep to the weakest set, a lighter last set stays while
 * the others go up. Pure; the words are the screen's.
 */
import { backOff, tooHard, type Guide, type LastSet } from "./progression";

type Asked = { reps: number | null; loadKg: string | null; durationS: number | null };

/** What moves the load next: every set at the top; only the heavier ones, a lighter end aside
 * (`backOff`); every set at one load, when they had several; or nothing, reps alone grow. */
export type LoadRule =
  { on: "all" } | { on: "heavy"; kg: number } | { on: "one" } | { on: "reps" };

export type SetWhy =
  /** Nothing to start from: the bottom of the range. */
  | { kind: "start" }
  /** No movement known: his last sets as they were. */
  | { kind: "asIs" }
  | { kind: "up"; fromKg: number; kg: number; rule: LoadRule }
  /** The load went up on the others: this lighter one, at the end, stays. */
  | { kind: "lighter"; kg: number }
  | { kind: "down"; fromKg: number; kg: number }
  /** Every set at the top with no load to raise: add one. */
  | { kind: "addLoad" }
  /** The load stays after a set too hard: no rep more. */
  | { kind: "effort" }
  /** The load stays; `more` reps than that set of his last time. */
  | { kind: "stay"; more: number; top: boolean; rule: LoadRule }
  /** One set more than his last time: the one before it again. */
  | { kind: "again"; were: number }
  /** By the clock: from his last time's seconds. */
  | { kind: "time"; fromS: number };

const kgOf = (s: { loadKg: string | null }) =>
  s.loadKg === null ? null : Number(s.loadKg);
const topOf = (sets: readonly { loadKg: string | null }[]) => {
  const kg = sets.flatMap((s) => kgOf(s) ?? []);
  return kg.length ? Math.max(...kg) : null;
};

export function whySets(p: {
  guide: Guide | null;
  /** The sets the proposal started from, warm-ups left out or not. */
  last: readonly LastSet[];
  proposed: readonly Asked[];
}): SetWhy[] {
  const { guide } = p;
  const last = p.last.filter((s) => !s.warmup);
  const all = (w: SetWhy) => p.proposed.map(() => w);
  if (last.length === 0) return all({ kind: "start" });
  if (!guide) return all({ kind: "asIs" });
  if (guide.progression === "time") {
    const s = last.map((x) => x.durationS ?? 0);
    const fromS = guide.role === "cardio" ? s.reduce((a, b) => a + b, 0) : Math.max(...s);
    return all(fromS > 0 ? { kind: "time", fromS } : { kind: "start" });
  }
  const hi = guide.reps[1];
  const was = topOf(last);
  const now = topOf(p.proposed);
  const tail = backOff(last);
  const reached = last.every((s) => (s.reps ?? 0) >= hi);
  if (now === null && (was !== null || reached)) return all({ kind: "addLoad" });
  const rule: LoadRule =
    guide.progression === "reps" || was === null
      ? { on: "reps" }
      : tail.length > 0
        ? { on: "heavy", kg: was }
        : last.every((s) => kgOf(s) === was)
          ? { on: "all" }
          : { on: "one" };
  if (now !== null && was !== null && now > was)
    return p.proposed.map((q) =>
      kgOf(q)! < now
        ? { kind: "lighter", kg: kgOf(q)! }
        : { kind: "up", fromKg: was, kg: now, rule },
    );
  if (now !== null && was !== null && now < was)
    return all({ kind: "down", fromKg: was, kg: now });
  if (
    rule.on !== "reps" &&
    tooHard(
      guide,
      last.filter((s) => kgOf(s) === was),
    )
  )
    return all({ kind: "effort" });
  return p.proposed.map((q, i) => {
    const l = last[i];
    if (!l) return { kind: "again", were: last.length };
    return {
      kind: "stay",
      more: (q.reps ?? 0) - (l.reps ?? q.reps ?? 0),
      top: (q.reps ?? 0) >= hi,
      rule,
    };
  });
}
