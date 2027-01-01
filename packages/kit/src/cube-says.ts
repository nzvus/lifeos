/**
 * What the cube says of the sign touched on it (PAT-115; W-211): a set against its plan, the last time
 * and the record; one of the three runs against the others; the trend of an exercise or of the sessions;
 * a muscle's week against its range. Its numbers are the drawing's own (`cube-lines.ts`, `CubeData`).
 * Late, with what only a tap draws. Pure.
 */
import type { CubeData, CubeGroup, CubePart, CubeSet } from "./Cube";
import { drawnRuns, fit, planOf, runsOf, timeOf, toDo, type RunKind } from "./cube-lines";
import { F } from "./format";
import { capital, valueSaid, type SignSaid } from "./sign-says";
import { SIGNS } from "./sign-words";

const S = SIGNS.cube;
/** A name and its facts, each a sentence; the ones that are not there are left out. */
export const said = (
  title: string,
  facts: readonly (string | false | null | undefined)[],
): SignSaid => {
  const text = facts.filter((x) => !!x).map((x, i) => (i ? capital(x as string) : x));
  return { title, text: text.length ? text.join(". ") + "." : "" };
};

/** A set in words, as it is drawn: «8 × 60 kg»; reps alone say what they count. */
export const setOf = (s: CubeSet) =>
  s.reps != null && s.label === String(s.reps) ? S.reps(s.reps) : s.label;

/** How a set stands to the record's line, which is the best before today. */
function recordSaid(p: CubePart, s: CubeSet): string {
  if (p.before === null) return S.noRecord;
  if (s.record) return p.before ? S.record(p.before) : S.isRecord;
  const share = s.pct == null ? null : Math.round(s.pct * 100);
  // over it and no record: a set of too many reps to tell its best, so the line alone is said
  if (share !== null && share < 100) return S.ofRecord(share, p.before);
  if (!p.before) return S.recordUnknown;
  return share === 100 ? S.atRecord(p.before) : S.line(p.before);
}

/** One column: its set, and what stands behind it. */
function setSaid(p: CubePart, i: number): SignSaid | null {
  const s = p.sets[i] ?? toDo(p)[i - p.sets.length];
  if (!s) return null;
  const mine = setOf(s);
  const done = i < p.sets.length && !s.planned;
  const plan = i < p.sets.length ? planOf(p, i) : undefined;
  // drawn only where it has a height
  const last = p.last[i]?.pct == null ? undefined : p.last[i];
  const than = (x: CubeSet | undefined, same: string, other: (v: string) => string) =>
    x && (setOf(x) === mine ? same : other(setOf(x)));
  return said((s.warmup ? S.warmup : done ? S.done : S.toDo) + " " + mine, [
    than(plan, S.asPlanned, S.planned),
    than(last, S.asLast, S.last),
    s.warmup ? S.notCounted : recordSaid(p, s),
  ]);
}

/** «da 74 a 80 kg»; one number where the line is flat. */
const fromTo = (ys: readonly number[], num: (v: number) => string) => {
  const [a, b] = fit(ys).map((v) => num(Math.max(0, v))) as [string, string];
  return a === b ? S.flat(a) : S.fromTo(a, b);
};

/** An exercise over its sessions: the dashed line, and today's point against the best before. */
function overSaid(p: CubePart, e1rm: string, plan?: string): SignSaid {
  const n = p.over.length;
  const gap = p.best?.delta;
  const today =
    gap == null
      ? null
      : p.best?.record
        ? S.recordBy(F.num(gap, "kg"))
        : S.today(gap === 0 ? null : F.num(Math.abs(gap), "kg"), gap > 0);
  return said(n > 1 ? S.trend(n) : e1rm, [
    n > 1 ? fromTo(p.over, (v) => F.num(Math.round(v), "kg")) + S.of(e1rm) : S.noTrend,
    today,
    plan,
  ]);
}

/** What was proposed for the sets done, as the small bars have it: the same one said once, counted. */
function plansSaid(p: CubePart): string | undefined {
  const all: { set: string; n: number }[] = [];
  p.sets.forEach((_, i) => {
    const plan = planOf(p, i);
    if (!plan) return;
    const set = setOf(plan);
    const same = all.at(-1);
    if (same?.set === set) same.n++;
    else all.push({ set, n: 1 });
  });
  if (!all.length) return undefined;
  return S.planned(all.map((x) => (x.n > 1 ? S.times(x.n) : "") + x.set).join(", "));
}

/** How a run's work is counted: kilos with a load; else seconds or reps, where all its sets are alike. */
function unitOf(sets: readonly CubeSet[]): (v: number) => string {
  const counted = sets.filter((s) => !s.warmup && s.work > 0);
  if (counted.some((s) => s.load !== undefined)) return (v) => F.num(v, "kg");
  if (counted.every((s) => s.reps == null)) return F.clock;
  if (counted.every((s) => s.reps === s.work)) return S.reps;
  return (v) => F.n(v, 0);
}

/** One run, against the others that are drawn. */
function runSaid(kind: RunKind, parts: readonly CubePart[]): SignSaid | null {
  const runs = drawnRuns(runsOf(parts)).map((r) => ({
    ...r,
    total: Math.round(r.total),
  }));
  const mine = runs.find((r) => r.kind === kind);
  if (!mine) return null;
  return valueSaid({
    unit: "kg",
    num: unitOf(runs.flatMap((r) => r.sets)),
    done: S.run[kind],
    parts: [{ state: "done", v: mine.total }],
    against: runs
      .filter((r) => r !== mine)
      .map((r) => ({
        by: "mean" as const,
        name: S.than[r.kind],
        v: r.total,
        gap: mine.total - r.total,
      })),
  });
}

/** The sessions' dashed line, in the columns' own unit. */
function timeSaid(vals: readonly number[], ton: string): SignSaid | null {
  if (vals.length < 2) return null;
  return said(S.trend(vals.length), [
    vals.some((v) => v > 0)
      ? fromTo(vals, (v) => F.num(Math.round(v / 100) / 10, ton))
      : S.noLoad,
  ]);
}

/** A muscle's sets of the week, against the range marked under them. */
export const bandSaid = (g: CubeGroup): SignSaid =>
  valueSaid({
    unit: S.sets,
    done: S.week(g.name),
    parts: [{ state: "done", v: g.sets }],
    against: [
      {
        by: "norm",
        v: g.band,
        gap:
          g.sets < g.band[0]
            ? g.sets - g.band[0]
            : g.sets > g.band[1]
              ? g.sets - g.band[1]
              : 0,
      },
    ],
  });

/**
 * The sign touched, by its key: «set:2», «over», «part:bench», «run:plan», «time», «group:petto». `lit`:
 * the exercise the cube is zoomed onto; `grp`: the muscle. Null where nothing of the kind is drawn.
 */
export function cubeSaid(
  sign: string,
  d: CubeData,
  lit: CubePart | undefined,
  grp: string | null,
): SignSaid | null {
  const cut = sign.indexOf(":");
  const kind = cut < 0 ? sign : sign.slice(0, cut);
  const of = sign.slice(cut + 1);
  if (kind === "set") return lit ? setSaid(lit, Number(of)) : null;
  if (kind === "over") return lit ? overSaid(lit, d.words.e1rm) : null;
  if (kind === "run") return runSaid(of as RunKind, lit ? [lit] : d.parts);
  if (kind === "time") return timeSaid(timeOf(d, lit, grp).vals, d.words.ton);
  if (kind === "part") {
    const p = d.parts.find((x) => x.key === of);
    return p ? overSaid(p, d.words.e1rm, plansSaid(p)) : null;
  }
  const g = d.groups.find((x) => x.name === of);
  return g ? bandSaid(g) : null;
}
