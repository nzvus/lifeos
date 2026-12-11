/**
 * Round K's data (PAT-63; his W-107…W-113, 5 Dec): what the live screen's kit pieces draw, read
 * from the live cube and the esercizi. Pure.
 * - Each serie done is judged against its plan, each pausa against the esercizio's (W-108 (6)):
 *   the round's rules, kept here as constants (Claude's, 5 Dec; undo: change `JUDGE`).
 * - The muscles' week is never red while the week runs (FD-34): in its range green, over it
 *   yellow, under it grey with today's planned serie hatched after it.
 */
import {
  F,
  type CubeData,
  type CubeSet,
  type Judged,
  type LiveBar,
  type LiveChip,
  type LiveHalf,
} from "@lifeos/kit";
import { repsAtLoad } from "@/core/engines/training/expected";
import { REST_BAND, restVerdict, WARMUP_REST } from "@/core/engines/training/rests";
import { training } from "@/i18n/training";

const W = training.gym;

/** A serie: reps met → good, one short → fair, more → bad — at another load than planned, first
 * read as the reps it is worth at the planned load (Q-427 (a), TR-21). A pausa: `restJudged`; the change of esercizio within 20 % of the planned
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

export function serieJudged(
  reps: number | null | undefined,
  plan: number | null | undefined,
  /** The loads as written, done and planned: a serie heavier than planned with fewer reps can
   * be as strong as the plan (W-129 (19)). Left out, or the same: reps against reps. */
  load?: { done?: string | undefined; plan?: string | undefined },
): Judged | undefined {
  if (reps == null || plan == null) return undefined;
  // the voto's own reading (`sessionParts`): whole reps, so the colour and the voto agree
  const worth = repsAtLoad(reps, kilos(load?.done), kilos(load?.plan));
  return worth >= plan ? "good" : worth >= plan - JUDGE.repsShort ? "fair" : "bad";
}

/**
 * A pausa's colour. After a working serie it is TR-63's verdict (Q-352 (a)), after a warm-up the
 * same on TR-12's band: nella fascia good; corta fair, bad under half the floor (where the voto's
 * part reaches 0, `restScore`); judged on the minutes as written; lunga no colour — «shown as time, never as an error». The change
 * of esercizio has no band: against the planned one, as before.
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
 * then its planned working serie past them, each with the plan and the last time beside. */
export function columns(p: Part) {
  const extra = p.plan
    .slice(p.sets.length)
    .filter((x) => !x.warmup && x.work > 0)
    .map((x) => ({ ...x, planned: true }));
  // the last time beside a column of its own kind (W-129 (26)): a warm-up against a warm-up,
  // a working serie against that working serie — by place alone, one more warm-up today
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

/** The marks of an esercizio's chip: a warm-up small, a done serie in its judged colour. */
export function chipMarks(p: Part) {
  return columns(p).map(({ s, plan }) => ({
    ...(s.warmup ? { warmup: true } : {}),
    ...(s.planned
      ? {}
      : {
          done: s.warmup
            ? (true as const)
            : (serieJudged(s.reps, plan?.reps, loads(s, plan)) ?? true),
        }),
  }));
}

/** The esercizi's row: each chip its name, its colour, its marks; a skipped one off. */
export function liveChips(
  cube: CubeData,
  exercises: readonly { skipped: boolean }[],
): LiveChip[] {
  return cube.parts.map((q, i) => ({
    key: q.key,
    name: q.name,
    ...(q.hue ? { hue: q.hue } : {}),
    marks: chipMarks(q),
    ...(exercises[i]?.skipped ? { off: true } : {}),
  }));
}

/** A serie a side at a time as two halves, sx · dx (TR-13): a done pair, each side judged
 * against the plan by itself; between his two taps sx done and dx to do; one still to do, both
 * hatched. A serie stored as one row (both sides together) has none. */
function halvesOf(
  s: CubeSet,
  plan: CubeSet | undefined,
  twoSides: boolean,
): readonly [LiveHalf, LiveHalf] | undefined {
  if (s.sides) {
    const [sx, dx] = s.sides;
    // between his two taps the serie's own number is dx's, as the keys set it
    const aim = dx ?? s.reps ?? null;
    const differ = aim !== null && sx !== aim;
    const half = (n: number | null, shown: number | null): LiveHalf => {
      const j =
        n !== null && !s.warmup ? serieJudged(n, plan?.reps, loads(s, plan)) : undefined;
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

/** The lit esercizio's serie as bars, each with the pausa before it. */
export function serieBars(
  p: Part,
  /** The pausa planned after a working serie and after a warm-up; `change`: the change of
   * esercizio planned before its first serie, when a serie of another came before it, and
   * `first` that wait as measured (W-129 (8): «mancano le barre di alcune pause»). */
  rest: { work: number; warm: number; change?: number; first?: number | null },
  /** The esercizio is done a side at a time (TR-13): each serie is two halves, sx · dx. */
  twoSides = false,
  /** The plan of the serie the keys are on (Q-432 (a)): under it, the keys' number wears the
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
      done && !s.warmup ? serieJudged(s.reps, plan?.reps, loads(s, plan)) : undefined;
    const nth = s.warmup ? W.warm(++w, warm) : W.set(++k, work);
    const halves = halvesOf(s, plan, twoSides);
    // his most reps at this load before today; a serie a tempo has none
    const best = s.warmup || s.reps == null ? undefined : p.records?.[s.load ?? ""];
    const reaches = !!best && s.reps != null && s.reps >= best;
    // the serie the keys are on: the first working one still to do
    const next =
      !done && !s.warmup && cols.findIndex((c) => c.s.planned && !c.s.warmup) === i;
    // the keys' number wears the colour the bar would get, only when under the plan
    const keyed =
      next && more.aim
        ? serieJudged(s.reps, more.aim.reps, {
            done: s.load,
            plan: more.aim.load ?? undefined,
          })
        : undefined;
    return {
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
              ...judgedGap(r, i),
            },
          }
        : {}),
      aria: nth + ": " + s.label + (done ? "" : ", " + W.toDo),
    };
  });
}

/** The sessione view's three blocks (W-112, W-113). */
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
      ...(s.today ? { now: true } : {}),
      parts: parts.map(([k, w]) => ({
        ...(hueOf.get(k) ? { hue: hueOf.get(k)! } : {}),
        share: w / all,
      })),
    };
  });
  const before = ss.filter((s) => !s.today).at(-1)?.work ?? 0;
  // the muscles this sessione trains, then the others
  const mine = new Set(cube.parts.map((p) => p.groups[0]));
  const planned = (g: string) =>
    cube.parts
      .filter((p) => p.groups[0] === g)
      .reduce(
        (a, p) => a + columns(p).filter(({ s }) => s.planned && !s.warmup).length,
        0,
      );
  const groups = [...cube.groups]
    .sort((a, b) => Number(mine.has(b.name)) - Number(mine.has(a.name)))
    // four rows fit his phone's card (W-113's critic, 360 × 649)
    .slice(0, 4);
  const gtop =
    Math.max(...groups.map((g) => Math.max(g.sets + planned(g.name), g.band[1])), 1) *
    1.05;
  const rows = groups.map((g) => {
    const j: Judged | undefined =
      g.sets > g.band[1] ? "fair" : g.sets >= g.band[0] ? "good" : undefined;
    return {
      key: g.name,
      name: g.name,
      ...(g.hue ? { hue: g.hue } : {}),
      value: g.sets,
      plan: planned(g.name),
      band: g.band,
      top: gtop,
      ...(j ? { judged: j } : {}),
    };
  });
  const tiles = cube.parts.slice(0, 8).map((p) => {
    const done = tons(p.sets);
    const plan = tons(columns(p).map(({ s }) => ({ ...s, planned: false })));
    const was = tons(p.last);
    const j = tonJudged(done, was);
    return { key: p.key, part: p, done, plan, was, ...(j ? { judged: j } : {}) };
  });
  return { cols, before: before / 1000, rows, tiles };
}

/** The pauses planned around the lit esercizio's serie (`serieBars`): the change of esercizio
 * before its first one only once a serie of another esercizio is done (W-129 (8)). */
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

/** The side a count's tile is of (TR-13, W-129 (27)): a done pair lit — sx then dx; the serie of
 * now on an esercizio a side at a time — sx to his first tap, dx from the change on. */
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
