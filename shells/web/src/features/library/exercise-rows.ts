/**
 * features/library/exercise-rows.ts — the Library's exercises as rows (V-07): each with its
 * sessions (uses), its last day, the latest e1RM, and what its open box shows as tiles (his §329:
 * «l'ultima volta», records, «andamento», «Di solito», routines, sessions). Pure.
 */
import { F, type BoxEntry } from "@lifeos/kit";
import { exerciseTrend } from "@lifeos/core/engines/training";
import { standardOf, standardsByContext, type Use } from "@lifeos/core/engines/standard";
import { recordsOf, type ExerciseSession } from "@lifeos/core/training";
import type { LibraryRow } from "./library";

/** An exercise's shut row where it is picked (the add, a routine's own): its movement's icon and
 *  its last session's score, no number of its own (his 27 Nov). */
export const exerciseEntry = (
  x: { name: string; pattern: string | null; equipment: string | null },
  score: BoxEntry["score"] | undefined,
): BoxEntry => ({
  fam: "train",
  of: {
    ...(x.pattern ? { pattern: x.pattern } : {}),
    ...(x.equipment ? { equipment: x.equipment } : {}),
  },
  title: x.name,
  ...(score ? { score } : {}),
});

/** An exercise's own values the Library shows as tiles (MOD-01 fields; TR-02, TR-13). */
export type ExerciseSet = {
  pattern: string | null;
  equipment: string | null;
  sides: string | null;
  loadStepKg: number | null;
  restS: number | null;
  /** Its muscles, the main one first (ATT-44); [] = not set. The key asks its «cos'è» (Q-375). */
  muscles?: { key: string; word: string }[];
  /** False: no warm-up sets proposed (TR-03). */
  warmup?: boolean;
  setupS?: number | null;
};

type LoggedSets = ExerciseSession["sets"];
/** Its work sets in words, the shortest way (VIS-111): «3 × 10 · 40 kg», «10 · 10 · 8 · 40 kg»,
 * else each «10 × 40». */
export function setsWords(sets: LoggedSets): string {
  const w = sets.filter((s) => s.reps !== null);
  if (w.length === 0) return "—";
  const loads = new Set(w.map((s) => (s.loadKg === null ? null : Number(s.loadKg))));
  const reps = new Set(w.map((s) => s.reps));
  const kg = (l: number | null) => (l === null || !(l > 0) ? "" : " · " + F.num(l, "kg"));
  if (loads.size === 1) {
    const l = [...loads][0]!;
    return reps.size === 1
      ? w.length + " × " + w[0]!.reps + kg(l)
      : w.map((s) => s.reps).join(" · ") + kg(l);
  }
  return w
    .map((s) => s.reps + (s.loadKg === null ? "" : " × " + F.n(Number(s.loadKg), 2)))
    .join(" · ");
}

/** A session's load: its heaviest work set; its reps: their median (MOD-51's «a use»). */
const sessionLoad = (s: LoggedSets) =>
  Math.max(0, ...s.map((x) => (x.loadKg === null ? 0 : Number(x.loadKg))));
const sessionReps = (s: LoggedSets) => {
  const r = s.flatMap((x) => (x.reps === null ? [] : [x.reps])).sort((a, b) => a - b);
  return r.length ? r[Math.floor((r.length - 1) / 2)]! : 0;
};

/** «Di solito» of an exercise (PAT-107, MOD-51): each a standard over its last sessions. */
export function exerciseUsual(
  sessions: readonly ExerciseSession[],
  routineNames: ReadonlyMap<string, string>,
): NonNullable<NonNullable<LibraryRow["exercise"]>["usual"]> | undefined {
  if (sessions.length === 0) return undefined;
  const uses = (f: (s: LoggedSets) => number): Use[] =>
    sessions.map((s) => ({ value: f(s.sets), ctx: s.routineId ?? null }));
  const of = (f: (s: LoggedSets) => number) =>
    standardOf({ uses: uses(f) })?.value ?? null;
  const load = of(sessionLoad);
  const order = [...new Set(sessions.flatMap((s) => (s.routineId ? [s.routineId] : [])))];
  return {
    sets: of((s) => s.length),
    reps: of(sessionReps),
    load,
    byRoutine: standardsByContext(uses(sessionLoad), order).flatMap(
      ({ ctx, standard }) =>
        standard.value !== load && routineNames.has(ctx)
          ? [{ key: ctx, name: routineNames.get(ctx)!, load: standard.value }]
          : [],
    ),
  };
}

export function exerciseRows(
  exercises: readonly {
    id: string;
    name: string;
    pattern?: string | null;
    equipment?: string | null;
    sides?: string | null;
    loadStepKg?: number | null;
    restS?: number | null;
    muscles?: readonly { key: string; word: string }[];
    warmup?: boolean;
    setupS?: number | null;
    guide?: string | null;
    aliases?: readonly string[];
  }[],
  log: ReadonlyMap<string, readonly ExerciseSession[]>,
  dayWords: (day: string) => string,
  /** Its facts' words (movimento, attrezzo), from the caller's catalogue (PAT-81). */
  factWords: (x: {
    pattern?: string | null;
    equipment?: string | null;
  }) => string[] = () => [],
  /** The routines, each with its exercises (REL-22) and its uses in 90 days. */
  routines: readonly {
    id: string;
    name: string;
    uses: number;
    exercises: readonly { exerciseId: string }[];
  }[] = [],
  /** «Più usati» counts the sessions from this day, as the foods's last 30 days (§241 (k)). */
  since?: string,
): LibraryRow[] {
  const names = new Map(routines.map((r) => [r.id, r.name]));
  return exercises.map((x) => {
    const sessions = log.get(x.id) ?? [];
    const last = sessions[0];
    // The last 12 sessions with a best, oldest first: its trend (ATT-43).
    const trend = sessions
      .flatMap((s) => (s.best !== null ? [{ d: s.day, v: s.best }] : []))
      .slice(0, 12)
      .reverse();
    return {
      key: x.id,
      href: "/corpo/esercizio/" + x.id,
      name: x.name,
      sub: last ? "ultima " + dayWords(last.day) : "mai fatto",
      ...(x.aliases?.length ? { also: x.aliases.join(" ") } : {}),
      uses: since ? sessions.filter((s) => s.day >= since).length : sessions.length,
      // no e1RM on its row: an estimate in kg he never lifts says nothing to him (his 27 Nov)
      values: {},
      exercise: {
        trend,
        facts: factWords(x),
        set: {
          pattern: x.pattern ?? null,
          equipment: x.equipment ?? null,
          sides: x.sides ?? null,
          loadStepKg: x.loadStepKg ?? null,
          restS: x.restS ?? null,
          muscles: [...(x.muscles ?? [])],
          warmup: x.warmup ?? true,
          setupS: x.setupS ?? null,
        },
        records: recordsOf(sessions),
        ...((t) =>
          t.state === "few"
            ? t.n > 0
              ? { progress: { state: "few" as const, n: t.n } }
              : {}
            : { progress: { state: t.state, n: t.n, perMonthPct: t.perMonthPct } })(
          exerciseTrend(
            sessions.flatMap((s) => (s.best ? [{ day: s.day, value: s.best }] : [])),
          ),
        ),
        ...((u) => (u ? { usual: u } : {}))(exerciseUsual(sessions, names)),
        routines: routines
          .filter((r) => r.exercises.some((e) => e.exerciseId === x.id))
          .sort((a, b) => b.uses - a.uses)
          .map((r) => ({ key: r.id, name: r.name, uses: r.uses })),
        sessions: sessions.map((s, i) => ({
          key: (s.sessionId ?? s.day) + ":" + i,
          day: s.day,
          routine: s.routineId ? (names.get(s.routineId) ?? null) : null,
          sets: setsWords(s.sets),
          best: s.best,
          href: s.sessionId ? "/corpo/sessione/" + s.sessionId : null,
          id: s.sessionId ?? null,
        })),
        ...(x.guide ? { guide: x.guide } : {}),
      },
      of: {
        ...(x.pattern ? { pattern: x.pattern } : {}),
        ...(x.equipment ? { equipment: x.equipment } : {}),
      },
    };
  });
}
