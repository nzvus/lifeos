/**
 * Round K's data (PAT-63; his W-107…W-113, 5 Dec): what the live screen's kit pieces draw, read
 * from the live cube and the exercises. Pure.
 * - Each set done is judged against its plan, each pausa against the exercise's (W-108 (6)):
 *   the round's rules, kept here as constants (Claude's, 5 Dec; undo: change `JUDGE`).
 * - The muscles' week is never red while the week runs (FD-34): in its range green, over it
 *   yellow, under it grey with today's planned set hatched after it.
 */
import {
  F,
  type CubeData,
  type CubeSet,
  type GlyphOf,
  type Judged,
  type LiveBar,
  type LiveChip,
  type LiveHalf,
} from "@lifeos/kit";
import { repsAtLoad } from "@lifeos/core/engines/training/expected";
import { INDIRECT } from "@lifeos/core/engines/training/session";
import { REST_BAND, restVerdict, WARMUP_REST } from "@lifeos/core/engines/training/rests";
import { equipmentOf, type Equipment } from "@lifeos/core/engines/training/equipment";
import { training } from "@/i18n/training";
import type { SetPart } from "./done-set";
import { label } from "./session-cube";

const W = training.gym;

/** A set: reps met → good, one short → fair, more → bad — at another load than planned, first
 * read as the reps it is worth at the planned load (Q-427 (a), TR-21). A pausa: `restJudged`; the change of exercise within 20 % of the planned
 * one good, within 40 % fair, else bad. A tonnage against the last time's: as much → good, 90 %
 * → fair, less → bad. */
export const JUDGE = {
  repsShort: 1,
  restGood: 0.2,
  restFair: 0.4,
  tonFair: 0.9,
} as const;

/** A load as the cube writes it («62,5») in kilos; none: 0. */
const kilos = (load: string | undefined) => {
  const kg = Number(String(load ?? "").replace(",", "."));
  return kg > 0 ? kg : 0;
};

export function setJudged(
  reps: number | null | undefined,
  plan: number | null | undefined,
  /** The loads as written, done and planned: a set heavier than planned with fewer reps can
   * be as strong as the plan (W-129 (19)). Left out, or the same: reps against reps. */
  load?: { done?: string | undefined; plan?: string | undefined },
): Judged | undefined {
  if (reps == null || plan == null) return undefined;
  // the score's own reading (`sessionParts`): whole reps, so the colour and the score agree
  const worth = repsAtLoad(reps, kilos(load?.done), kilos(load?.plan));
  return worth >= plan ? "good" : worth >= plan - JUDGE.repsShort ? "fair" : "bad";
}

/**
 * A pausa's colour. After a working set it is TR-63's verdict (Q-352 (a)), after a warm-up the
 * same on TR-12's band: «nella fascia» good; «corta» fair, bad under half the floor (where the score's
 * part reaches 0, `restScore`); judged on the minutes as written; «lunga» no colour — «shown as time, never as an error». The change
 * of exercise has no band: against the planned one, as before.
 */
export function restJudged(
  restS: number,
  planS: number,
  after: "work" | "warm" | "change" = "work",
): Judged | undefined {
  if (after === "change") {
    const r = Math.abs(restS / Math.max(planS, 1) - 1);
    return r <= JUDGE.restGood ? "good" : r <= JUDGE.restFair ? "fair" : "bad";
  }
  const band = after === "warm" ? WARMUP_REST : REST_BAND;
  // judged as written, to a tenth of a minute: 59 s reads «1′» and is not yellow under it
  const shown = Math.round(restS / 6) * 6;
  const v = restVerdict(shown, band);
  if (v === "in") return "good";
  return v === "long" ? undefined : shown >= band.low / 2 ? "fair" : "bad";
}

export function tonJudged(done: number, was: number): Judged | undefined {
  if (done <= 0 || was <= 0) return undefined;
  return done >= was ? "good" : done >= JUDGE.tonFair * was ? "fair" : "bad";
}

/** A set's height: its load, else its reps (a bare one), else its work. */
const size = (s: CubeSet | undefined) => {
  if (!s) return 0;
  return kilos(s.load) || (s.reps ?? s.work);
};
const tons = (xs: readonly CubeSet[]) =>
  xs.reduce((a, x) => a + (x.warmup || x.planned ? 0 : x.work), 0) / 1000;

/** A pausa as written on its block: minutes to a tenth («1,5′»). */
const mins = (s: number) => F.n(Math.round(s / 6) / 10, 1) + W.minutes;

type Part = CubeData["parts"][number];

const loads = (s: CubeSet, plan: CubeSet | undefined) => ({
  done: s.load,
  plan: plan?.load,
});

/** A part's columns as the cube draws them (PAT-106): its sets (done, or warm-ups to do),
 * then its planned working set past them, each with the plan and the last time beside. */
export function columns(p: Part) {
  const extra = p.plan
    .slice(p.sets.length)
    .filter((x) => !x.warmup && x.work > 0)
    .map((x) => ({ ...x, planned: true }));
  // the last time beside a column of its own kind (W-129 (26)): a warm-up against a warm-up,
  // a working set against that working set — by place alone, one more warm-up today
  // moved every mark a column
  const lastWarm = p.last.filter((x) => x.warmup);
  const lastWork = p.last.filter((x) => !x.warmup);
  return [...p.sets, ...extra].map((s, i) => {
    const last = s.warmup ? lastWarm.shift() : lastWork.shift();
    return {
      s,
      plan: i < p.sets.length ? p.plan[i] : s,
      last: last?.work || last?.load ? last : undefined,
    };
  });
}

/** The marks of an exercise's chip: a warm-up small, a done set in its judged colour. */
export function chipMarks(p: Part) {
  return columns(p).map(({ s, plan }) => ({
    ...(s.warmup ? { warmup: true } : {}),
    ...(s.planned
      ? {}
      : {
          done: s.warmup
            ? (true as const)
            : (setJudged(s.reps, plan?.reps, loads(s, plan)) ?? true),
        }),
  }));
}

/** The tool's mark a symbol carries (icons.md §4), by the exercise's equipment. */
const TOOL: Partial<Record<Equipment, string>> = {
  barbell: "bilanciere",
  dumbbell: "manubri",
  cable: "cavi",
  machine: "macchina",
};

/** An exercise's drawing for its small chip: its movement with its tool's mark; none known: none. */
export function symbolOf(of: SetPart["of"] | undefined): GlyphOf | null {
  if (!of?.pattern) return null;
  // a bar and the parallels are drawn apart, though both are the body's own weight
  const own = of.equipment === "sbarra" || of.equipment === "parallele";
  const tool = own ? of.equipment : TOOL[equipmentOf(of.equipment) ?? "bodyweight"];
  return { fam: "train", pattern: of.pattern, ...(tool ? { equipment: tool } : {}) };
}

/**
 * The exercises's row: each chip its name, its colour, its marks; a skipped one off. Small, its
 * symbol stands for its name (W-214, Q-646 (a)).
 */
export function liveChips(
  cube: CubeData,
  exercises: readonly Pick<SetPart, "skipped" | "of">[],
): LiveChip[] {
  const symbols = cube.parts.map((_, i) => symbolOf(exercises[i]?.of));
  return cube.parts.map((q, i) => ({
    key: q.key,
    name: q.name,
    ...(symbols[i] ? { symbol: symbols[i] } : {}),
    ...(q.hue ? { hue: q.hue } : {}),
    marks: chipMarks(q),
    ...(exercises[i]?.skipped ? { off: true } : {}),
  }));
}

/** A set a side at a time as two halves, sx · dx (TR-13): a done pair, each side judged
 * against the plan by itself; between his two taps sx done and dx to do; one still to do, both
 * hatched. A set stored as one row (both sides together) has none. */
function halvesOf(
  s: CubeSet,
  plan: CubeSet | undefined,
  twoSides: boolean,
): readonly [LiveHalf, LiveHalf] | undefined {
  if (s.sides) {
    const [sx, dx] = s.sides;
    // between his two taps the set's own number is dx's, as the keys set it
    const aim = dx ?? s.reps ?? null;
    const differ = aim !== null && sx !== aim;
    const half = (n: number | null, shown: number | null): LiveHalf => {
      const j =
        n !== null && !s.warmup ? setJudged(n, plan?.reps, loads(s, plan)) : undefined;
      return {
        done: n !== null,
        ...(j ? { judged: j } : {}),
        ...(differ && shown !== null ? { foot: String(shown) } : {}),
      };
    };
    return [half(sx, sx), half(dx, aim)];
  }
  return twoSides && s.planned ? [{ done: false }, { done: false }] : undefined;
}

/** The lit exercise's set as bars, each with the pausa before it. */
export function setBars(
  p: Part,
  /** The pausa planned after a working set and after a warm-up; `change`: the change of
   * exercise planned before its first set, when a set of another came before it, and
   * `first` that wait as measured (W-129 (8): «mancano le barre di alcune pause»). */
  rest: { work: number; warm: number; change?: number; first?: number | null },
  /** The exercise is done a side at a time (TR-13): each set is two halves, sx · dx. */
  twoSides = false,
  /** The plan of the set the keys are on (Q-432 (a)): under it, the keys' number wears the
   * colour the bar would get. */
  more: { aim?: { reps: number; load?: string | null | undefined } | null } = {},
): LiveBar[] {
  const cols = columns(p);
  const warm = cols.filter((c) => c.s.warmup).length;
  const work = cols.length - warm;
  const top = Math.max(...cols.map((c) => Math.max(size(c.s), size(c.last))), 1) * 1.12;
  const planRest = (i: number) =>
    i === 0 ? (rest.change ?? 0) : cols[i - 1]?.s.warmup ? rest.warm : rest.work;
  const gapped = (i: number) => i > 0 || rest.change !== undefined;
  // a pausa against twice the longest planned one: a long break fills its block, never
  // squashing the others (TR-18 flags a break over 3 × the planned)
  const gapTop = 2 * Math.max(...cols.map((_, i) => (gapped(i) ? planRest(i) : 0)), 60);
  const judgedGap = (r: number | null, i: number) => {
    const j =
      r === null
        ? undefined
        : restJudged(
            r,
            planRest(i),
            i === 0 ? "change" : cols[i - 1]?.s.warmup ? "warm" : "work",
          );
    return j ? { judged: j } : {};
  };
  let w = 0;
  let k = 0;
  return cols.map(({ s, plan, last }, i) => {
    const done = !s.planned;
    const before = i === 0 ? rest.first : s.restS;
    const r = done && before != null ? before : null;
    const gapS = r ?? planRest(i);
    const j =
      done && !s.warmup ? setJudged(s.reps, plan?.reps, loads(s, plan)) : undefined;
    const nth = s.warmup ? W.warm(++w, warm) : W.set(++k, work);
    const halves = halvesOf(s, plan, twoSides);
    // his most reps at this load before today; a set a tempo has none
    const best = s.warmup || s.reps == null ? undefined : p.records?.[s.load ?? ""];
    const reaches = !!best && s.reps != null && s.reps >= best;
    // the set the keys are on: the first working one still to do
    const next =
      !done && !s.warmup && cols.findIndex((c) => c.s.planned && !c.s.warmup) === i;
    // the keys' number wears the colour the bar would get, only when under the plan
    const keyed =
      next && more.aim
        ? setJudged(s.reps, more.aim.reps, {
            done: s.load,
            plan: more.aim.load ?? undefined,
          })
        : undefined;
    // what a tap says of it (PAT-115): a set to do stands on the keys, its plan is the aim
    const asked = done
      ? plan
      : next && more.aim
        ? {
            work: 0,
            reps: more.aim.reps,
            label: label({
              reps: more.aim.reps,
              loadKg: more.aim.load ?? null,
              durationS: null,
            }),
          }
        : undefined;
    return {
      of: { s, plan: asked, last, day: p.lastDay, best },
      ...(reaches && done ? { reached: true } : {}),
      ...(reaches && next ? { reach: true } : {}),
      ...(keyed && keyed !== "good" ? { keyed } : {}),
      ...(s.load ? { top: s.load } : {}),
      // each half says its own number when the two differ (TR-13), else the bar says it once
      ...(s.reps != null && !halves?.[0].foot ? { foot: String(s.reps) } : {}),
      ...(halves ? { halves } : {}),
      size: size(s) / top,
      ...(last ? { last: size(last) / top } : {}),
      // the last time's own number, for a section inside the bar (W-129 (29))
      ...(last?.reps != null ? { was: String(last.reps) } : {}),
      done,
      ...(j ? { judged: j } : {}),
      ...(s.warmup ? { warmup: true } : {}),
      ...(gapped(i)
        ? {
            gap: {
              size: Math.min(gapS / gapTop, 1),
              shown: mins(gapS),
              ...(last?.restS != null && i > 0
                ? { last: Math.min(last.restS / gapTop, 1), was: mins(last.restS) }
                : {}),
              done: r !== null,
              ...(r !== null ? { plan: mins(planRest(i)) } : {}),
              ...judgedGap(r, i),
            },
          }
        : {}),
      aria: nth + ": " + s.label + (done ? "" : ", " + W.toDo),
    };
  });
}

/** A muscle's week as a row: the card's, and the end of the session's (nothing planned any more). */
export function weekRow(g: CubeData["groups"][number], plan = 0) {
  const j: Judged | undefined =
    g.sets > g.band[1] ? "fair" : g.sets >= g.band[0] ? "good" : undefined;
  return {
    key: g.name,
    name: g.name,
    ...(g.hue ? { hue: g.hue } : {}),
    value: g.sets,
    plan,
    band: g.band,
    ...(j ? { judged: j } : {}),
  };
}

/** The session view's three blocks (W-112, W-113). */
export function sessionView(cube: CubeData) {
  const hueOf = new Map(cube.parts.map((p) => [p.key, p.hue]));
  // today's column read live: what is done now
  const todayWork = cube.parts.reduce((a, p) => a + tons(p.sets) * 1000, 0);
  const ss = cube.sessions
    .slice(-10)
    .map((s) => (s.today ? { ...s, work: Math.max(s.work, todayWork) } : s));
  const top = Math.max(...ss.map((s) => s.work), 1);
  const cols = ss.map((s) => {
    const parts = Object.entries(s.parts ?? {}).filter(([, w]) => w > 0);
    const all = parts.reduce((a, [, w]) => a + w, 0) || 1;
    return {
      size: s.work / top,
      tons: s.work / 1000,
      ...(s.today ? { now: true } : {}),
      parts: parts.map(([k, w]) => ({
        ...(hueOf.get(k) ? { hue: hueOf.get(k)! } : {}),
        share: w / all,
      })),
    };
  });
  const before = ss.filter((s) => !s.today).at(-1)?.work ?? 0;
  // the muscles this session trains, then the others
  const mine = new Set(cube.parts.map((p) => p.groups[0]));
  // what is left to do counts as it will once done: half for a muscle trained indirectly (TR-25)
  const planned = (g: string) =>
    cube.parts
      .filter((p) => p.groups.includes(g))
      .reduce(
        (a, p) =>
          a +
          columns(p).filter(({ s }) => s.planned && !s.warmup).length *
            (p.groups[0] === g ? 1 : INDIRECT),
        0,
      );
  const groups = [...cube.groups].sort(
    (a, b) => Number(mine.has(b.name)) - Number(mine.has(a.name)),
  );
  const rows = groups.map((g) => weekRow(g, planned(g.name)));
  const tiles = cube.parts.map((p) => {
    const done = tons(p.sets);
    const plan = tons(columns(p).map(({ s }) => ({ ...s, planned: false })));
    const was = tons(p.last);
    const j = tonJudged(done, was);
    return { key: p.key, part: p, done, plan, was, ...(j ? { judged: j } : {}) };
  });
  return { cols, before: before / 1000, rows, tiles };
}

/** The pauses planned around the lit exercise's set (`serieBars`): the change of exercise
 * before its first one only once a set of another exercise is done (W-129 (8)). */
export function restPlan<E extends { done: readonly { restBeforeS: number | null }[] }>(
  x: E | undefined,
  work: number,
  t: { warmupRestS: number; transitionS: number },
  lastOn: E | undefined,
): { work: number; warm: number; change?: number; first?: number | null } {
  const first = x?.done[0]?.restBeforeS ?? null;
  const changed =
    !!x && (first !== null || (!!lastOn && lastOn !== x && x.done.length === 0));
  return {
    work,
    warm: t.warmupRestS,
    ...(changed ? { change: t.transitionS, first } : {}),
  };
}

/** The side a count's tile is of (TR-13, W-129 (27)): a done pair lit — sx then dx; the set of
 * now on an exercise a side at a time — sx to his first tap, dx from the change on. */
export function stepSide(
  key: string,
  pair: boolean,
  stage: 0 | 1 | 2 | null | undefined,
): "sx" | "dx" | null {
  if (key.endsWith("Dx")) return "dx";
  if (key !== "reps" && key !== "dur") return null;
  if (pair) return "sx";
  if (stage === undefined) return null;
  return stage === 0 || stage === 2 ? "dx" : "sx";
}
