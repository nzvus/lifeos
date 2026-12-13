/**
 * E1 Time — «the advised» hours of a thing (MOD-60 change, Q-503 (a), Q-504 (a); his W-133 «range
 * di fasce orarie migliori per quella cosa»). A kind declares rules (the registry, `advised`); each
 * runs from one anchor of the day to another, with a gap in minutes, its source and how sure it is.
 * This engine reads them on the anchors given — the day's own (its night, its session), else his
 * usual: the caller decides. Pure. The science: `LIFEOS/review/2026-12-13/hours/reports/`.
 */
export type Strength =
  "guideline" | "meta-analysis" | "position" | "convention" | "stima";

/** The points of a day a rule hangs on; `lastDose` is the day's last harmless coffee for this dose. */
export type Anchor = "wake" | "bed" | "sessionStart" | "sessionEnd" | "lastDose";

export type AdvisedEnd = {
  at: Anchor;
  min: number;
  /** Less the entry's own length (a session ends before the margin, not starts). */
  lessLength?: boolean | undefined;
};

export type AdvisedRule = {
  /** The rule's letter in the change's table (A–J). */
  rule: string;
  from: AdvisedEnd;
  to: AdvisedEnd;
  /** Only for an entry carrying this tag (a sleep's end, a caffeine dose, a protein snack); `!x` = without it. */
  when?: string | undefined;
  strength: Strength;
  source: string;
};

export type DayAnchors = {
  wake: Date | null;
  bed: Date | null;
  sessions: readonly { start: Date; end: Date }[];
  lastDose: Date | null;
};

export type AdvisedSpan = {
  from: Date;
  to: Date;
  rule: string;
  strength: Strength;
  source: string;
};

const at = (
  a: DayAnchors,
  s: { start: Date; end: Date } | null,
  k: Anchor,
): Date | null =>
  k === "sessionStart"
    ? (s?.start ?? null)
    : k === "sessionEnd"
      ? (s?.end ?? null)
      : a[k];

const holds = (when: string | undefined, tags: ReadonlySet<string>) =>
  !when || (when.startsWith("!") ? !tags.has(when.slice(1)) : tags.has(when));

const usesSession = (r: AdvisedRule) =>
  [r.from.at, r.to.at].some((k) => k === "sessionStart" || k === "sessionEnd");

/**
 * The spans an entry's time is advised in, on its day: each rule whose tag holds, read on the
 * anchors (a rule on a session, once for each); none without its anchor, none empty, none
 * before waking.
 */
export function advisedSpans(
  rules: readonly AdvisedRule[],
  tags: ReadonlySet<string>,
  anchors: DayAnchors,
  lengthMin = 0,
): AdvisedSpan[] {
  const out: AdvisedSpan[] = [];
  for (const r of rules) {
    if (!holds(r.when, tags)) continue;
    for (const s of usesSession(r) ? anchors.sessions : [null]) {
      const f = at(anchors, s, r.from.at);
      const t = at(anchors, s, r.to.at);
      if (!f || !t) continue;
      let from = new Date(f.getTime() + r.from.min * 60_000);
      const to = new Date(
        t.getTime() + (r.to.min - (r.to.lessLength ? lengthMin : 0)) * 60_000,
      );
      if (anchors.wake && r.from.at !== "bed" && from < anchors.wake) from = anchors.wake;
      if (to > from)
        out.push({ from, to, rule: r.rule, strength: r.strength, source: r.source });
    }
  }
  return out;
}
