/**
 * The cube's numbers, apart from its drawing (`Cube.tsx`, PAT-106): its three runs of work, the line
 * through a series, the sets still to do, the sessions it shows. The drawing and what a tap says of it
 * (`cube-says.ts`, PAT-115) read the same ones. Pure.
 */
import type { CubeData, CubePart, CubeSet } from "./Cube";

const work = (s: readonly CubeSet[]) =>
  s.filter((x) => !x.warmup && !x.planned).reduce((a, x) => a + x.work, 0);

/** Running totals, normalised to `max`, as points across 0–100. */
function running(sets: readonly CubeSet[], n: number, max: number): [number, number][] {
  const out: [number, number][] = [[0, 100]];
  let t = 0;
  sets.forEach((s, i) => {
    if (!s.warmup && !s.planned) t += s.work;
    out.push([((i + 1) / n) * 100, 100 - (t / max) * 92]);
  });
  return out;
}

/** The least-squares line through a series, as its first and last values. */
export function fit(ys: readonly number[]): [number, number] {
  const n = ys.length;
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, y) => a + y, 0) / n;
  let num = 0;
  let den = 0;
  ys.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  const b = den ? num / den : 0;
  return [my - b * mx, my + b * (n - 1 - mx)];
}

/** A part's planned sets past the ones it holds: still to do. */
export const toDo = (p: CubePart) =>
  p.plan.slice(p.sets.length).filter((x) => !x.warmup && x.work > 0);

/** What was proposed for a set, where its column draws it: none behind a warm-up. */
export const planOf = (p: CubePart, i: number): CubeSet | undefined => {
  const plan = p.plan[i];
  return plan && !p.sets[i]?.warmup && plan.work > 0 ? plan : undefined;
};

/** The column a tap on no column of a part stands for: its highest working set; null with none. */
export function topSet(p: CubePart): number | null {
  const all = [...p.sets, ...toDo(p)];
  let top = all.length ? 0 : null;
  all.forEach((s, i) => {
    const than = all[top!]!;
    if (!s.warmup && (than.warmup || (s.pct ?? 0) > (than.pct ?? 0))) top = i;
  });
  return top;
}

// ---- the runs: done solid, planned dashed, the last time faint

export type RunKind = "done" | "plan" | "last";
export type CubeRun = {
  kind: RunKind;
  sets: CubeSet[];
  total: number;
  /** Across the whole width, in order. */
  at: [number, number][];
};

export type CubeRuns = Record<RunKind, CubeRun>;

export function runsOf(parts: readonly CubePart[]): CubeRuns {
  const sets = {
    done: parts.flatMap((p) => p.sets),
    plan: parts.flatMap((p) => p.plan),
    last: parts.flatMap((p) => p.last),
  };
  const max = Math.max(1, work(sets.done), work(sets.plan), work(sets.last));
  const of = (kind: RunKind): CubeRun => ({
    kind,
    sets: sets[kind],
    total: work(sets[kind]),
    at: running(sets[kind], Math.max(sets[kind].length, 1), max),
  });
  return { done: of("done"), plan: of("plan"), last: of("last") };
}

/** The runs that hold work: one with none lies on the ground and says nothing. */
export const drawnRuns = (r: CubeRuns) =>
  [r.done, r.plan, r.last].filter((x) => x.total > 0);

/** How high a run stands at `x`. */
function heightAt(at: readonly [number, number][], x: number): number {
  const i = Math.max(
    1,
    at.findIndex((p) => p[0] >= x),
  );
  const [x0, y0] = at[i - 1]!;
  const [x1, y1] = at[i] ?? at[i - 1]!;
  return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/** The run a finger fell nearest to, by its place in the drawing (0–100); none with no work in any. */
export function nearestRun(runs: CubeRuns, x: number, y: number): RunKind | null {
  const far = (r: CubeRun) => Math.abs(heightAt(r.at, x) - y);
  const [first, ...rest] = drawnRuns(runs);
  if (!first) return null;
  return rest.reduce((a, r) => (far(r) < far(a) ? r : a), first).kind;
}

// ---- the sessions over time

type Session = CubeData["sessions"][number];

/** The sessions «Nel tempo» shows, each with its value: a pick keeps those that hold it, and its share. */
export function timeOf(d: CubeData, lit: CubePart | undefined, grp: string | null) {
  const share = (x: Session, keep: (p: CubePart) => boolean) =>
    d.parts.filter(keep).reduce((a, p) => a + (x.parts?.[p.key] ?? 0), 0);
  const focus: ((p: CubePart) => boolean) | null = lit
    ? (p) => p.key === lit.key
    : grp
      ? (p) => p.groups[0] === grp
      : null;
  const val = (x: Session) => (focus ? share(x, focus) : x.work);
  // zoomed: only the sessions that hold the pick, so its columns get the room (§289)
  const s = focus ? d.sessions.filter((x) => x.today || val(x) > 0) : d.sessions;
  return { s, vals: s.map(val), share, zoom: !!focus };
}
