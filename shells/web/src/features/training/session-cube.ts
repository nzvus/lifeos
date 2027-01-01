/**
 * features/training/session-cube.ts — a session as its cube (PAT-106; his §284, Q-43 (a); MOD-62):
 * each exercise a part with its sets (work = load × reps, or seconds without a load), the last
 * time's sets as ghosts, a record notch, the rest before each set; its e1RM over 12 weeks; each
 * muscle's working sets in the 7 days against 10–20 (TR-25). Pure: the reads are the caller's.
 */
import { F, type CubeData, type CubeSet } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { weekVolume } from "@lifeos/core/engines/training/session";
import { e1rm } from "@lifeos/core/engines/training/sets";
import type { HistorySet, TrainingHistory } from "@lifeos/core/training/history";
import type { ProposedSet } from "@lifeos/core/training/plan";
import { training } from "@/i18n/training";
import { MUSCLE_FAMILY, MUSCLE_WORDS } from "./present";

/** TR-25: hard sets per muscle a week. */
export const WEEK_BAND: [number, number] = [10, 20];
const WEEKS_DAYS = 84;

type AnySet = {
  reps: number | null;
  loadKg: string | null;
  warmup?: boolean;
  durationS: number | null;
  rir?: number | null;
};

const work = (s: AnySet) =>
  s.reps !== null && s.loadKg !== null && Number(s.loadKg) > 0
    ? s.reps * Number(s.loadKg)
    : (s.durationS ?? s.reps ?? 0);
/** A set in words: «8 × 40 kg». */
export const label = (s: AnySet) =>
  s.loadKg !== null && s.reps !== null
    ? s.reps + " × " + F.num(Number(s.loadKg), "kg")
    : s.durationS !== null
      ? F.clock(s.durationS)
      : String(s.reps ?? "?");
/**
 * A set's height on the cube: Epley's estimate with no cap on the reps. `e1rm` answers null
 * over 12 reps (too far to estimate a maximum, so never a record), which drew a set of 13 as
 * an empty column with its numbers one over the other (found 30 Nov, the gym's stop B).
 */
export const heightOf = (reps: number | null, loadKg: number | null) =>
  reps !== null && reps >= 1 && loadKg !== null && loadKg > 0
    ? loadKg * (1 + reps / 30)
    : null;
const e1Of = (s: AnySet) => heightOf(s.reps, s.loadKg === null ? null : Number(s.loadKg));
const loaded = (s: AnySet) => s.loadKg !== null && Number(s.loadKg) > 0;
/**
 * A set with no load (body libero, a tempo) stands by its reps, else its seconds (TR-21:
 * «corpo libero: reps; a tempo: seconds»). Found 30 Nov (W-34): his leg raises — 81 series, none
 * with a load — were drawn with no height at all, though 30 Nov was his best (36 reps).
 */
const bareOf = (s: AnySet) =>
  s.reps !== null && s.reps > 0
    ? s.reps
    : s.durationS !== null && s.durationS > 0
      ? s.durationS
      : null;
const bareBest = (sets: readonly AnySet[]) =>
  Math.max(0, ...sets.filter((s) => !s.warmup).map((s) => bareOf(s) ?? 0));
/** The best before today as the record's line says it (PAT-115): its e1RM, or its reps or seconds. */
const beforeSaid = (before: number, bare: boolean, past: readonly AnySet[]) =>
  before <= 0
    ? null
    : !bare
      ? F.num(Math.round(before * 10) / 10, "kg") + " di e1RM"
      : past.some((s) => !s.warmup && s.reps === before)
        ? training.exercise.reps(before)
        : F.clock(before);
/** The volume in the sessions' columns: loaded work only (kg × reps); seconds and bodyweight
 * reps are not tonnes (decided by Claude, 25 Nov; undo: use `work`). */
const volume = (s: Pick<AnySet, "reps" | "loadKg">) =>
  s.reps !== null && s.loadKg !== null && Number(s.loadKg) > 0
    ? s.reps * Number(s.loadKg)
    : 0;
const volumeOf = (sets: readonly AnySet[]) =>
  sets.filter((x) => !x.warmup).reduce((n, x) => n + volume(x), 0);
/** The wait from a set's end to the next one's start, seconds; null when either is not known. */
const restBetween = (ended: number | null | undefined, started: number | null) =>
  ended != null && started != null && started > ended ? (started - ended) / 1000 : null;
const loadOf = (s: AnySet) =>
  s.loadKg !== null && Number(s.loadKg) > 0 ? { load: F.n(Number(s.loadKg), 1) } : {};
const familyOf = (m: string | undefined) => (m ? MUSCLE_FAMILY[m]?.[0] : undefined);
const best = (sets: readonly AnySet[]) =>
  Math.max(
    0,
    ...sets
      .filter((s) => !s.warmup && s.reps !== null && s.loadKg !== null)
      .map((s) => e1rm(s.reps!, Number(s.loadKg)) ?? 0),
  );

/** In the 12 weeks before the session's day (a point outside them is not drawn). */
const inWeeks = (d: string, day: string) =>
  Date.parse(d) >= Date.parse(day) - WEEKS_DAYS * 864e5;

/**
 * The week's sets of each muscle that is the main one of an exercise of the week, the least first,
 * against the band, counted as «da aggiungere» counts them (`weekVolume`, TR-25: indirect ½): the
 * session's own in its cube, all of them where it ends (TR-34). Pure.
 */
export function weekGroups(
  week: readonly { exerciseId: string; sets: number }[],
  muscles: ReadonlyMap<string, string[]>,
  of: (muscle: string) => boolean = () => true,
): CubeData["groups"] {
  const sets = weekVolume(week, muscles);
  const mains = new Set(week.flatMap((w) => muscles.get(w.exerciseId)?.[0] ?? []));
  return [...mains]
    .filter(of)
    .sort() // as many sets: by their key, as «da aggiungere»
    .map((m) => {
      const fam = familyOf(m);
      return {
        name: MUSCLE_WORDS[m] ?? m,
        sets: sets.get(m) ?? 0,
        band: WEEK_BAND,
        ...(fam ? { hue: fam } : {}),
      };
    })
    .sort((a, b) => a.sets - b.sets);
}

/**
 * `proposed`: what the gym proposed for each exercise today (its working sets, `adviseExercise`),
 * by the child's index — drawn hatched behind what was done (his §287). `last`: the last time's
 * sets each proposal started from (TR-20, `ExerciseAdvice.last`), by the same index.
 */
export function sessionCube(
  s: DayItem,
  history: TrainingHistory,
  muscles: ReadonlyMap<string, string[]>,
  week: readonly { exerciseId: string; sets: number }[],
  day: string,
  proposed: readonly (readonly ProposedSet[])[] = [],
  last: readonly (readonly HistorySet[])[] = [],
  /** The day of each of those (`lastDay`). */
  lastDays: readonly (string | null)[] = [],
): CubeData {
  const since = (d: string) => inWeeks(d, day);
  const parts = s.children.map((c, k) => {
    const id = c.item?.id ?? "";
    const past = history.byExercise.get(id) ?? [];
    const lastSets = last[k] ?? past.at(-1)?.sets ?? [];
    const lastDay = last[k] ? lastDays[k] : past.at(-1)?.day;
    // an exercise never done with a load is measured by its reps (or seconds), never by kg
    const bare = ![...c.sets, ...past.flatMap((h) => h.sets)].some(loaded);
    const top = bare ? bareBest : best;
    const sizeOf = bare ? bareOf : e1Of;
    const before = Math.max(0, ...past.map((h) => top(h.sets)));
    const today = top(c.sets);
    // a set's height: its e1RM (or its reps) against the best before today (1 = the record line)
    const ref = before > 0 ? before : Math.max(today, top(lastSets), 1);
    const pct = (x: AnySet) => {
      const e = sizeOf(x);
      return e === null ? null : e / ref;
    };
    // the plan beside each set: warm-ups keep their place, the working sets take the proposal
    const queue = [...(proposed[k] ?? [])];
    const planned = (q: ProposedSet): CubeSet => ({
      work: work(q),
      label: label(q),
      ...loadOf(q),
      pct: pct(q),
      reps: q.reps,
    });
    const plan: CubeSet[] = c.sets.map((x) => {
      if (x.warmup) return { work: 0, label: "", warmup: true };
      const q = queue.shift();
      return q ? planned(q) : { work: 0, label: "" };
    });
    for (const q of queue) plan.push(planned(q));
    const sets: CubeSet[] = c.sets.map((x, i) => {
      const prev = c.sets[i - 1];
      const restS =
        prev?.endedAt && x.startedAt
          ? (x.startedAt.getTime() - prev.endedAt.getTime()) / 1000
          : null;
      const e = bare
        ? bareOf(x)
        : x.reps !== null && x.loadKg !== null
          ? e1rm(x.reps, Number(x.loadKg))
          : null;
      return {
        work: work(x),
        label: label(x),
        ...loadOf(x),
        pct: pct(x),
        reps: x.reps,
        rir: x.rir,
        warmup: x.warmup,
        ...(x.done ? {} : { planned: true }),
        // a side at a time (TR-13): each side's own count, sx then dx
        ...(x.sides
          ? {
              sides: [
                x.sides[0].reps ?? x.sides[0].durationS,
                x.sides[1].reps ?? x.sides[1].durationS,
              ] as const,
            }
          : {}),
        ...(e !== null && before > 0 && e > before && !x.warmup ? { record: true } : {}),
        restS,
      };
    });
    // his most reps at each load before today, by the load as a bar writes it (Q-432 (a))
    const records: Record<string, number> = {};
    for (const h of past)
      for (const x of h.sets)
        if (!x.warmup && x.reps !== null) {
          const k = loadOf(x).load ?? "";
          records[k] = Math.max(records[k] ?? 0, x.reps);
        }
    // the e1RM's trend and tile are kilos: none for an exercise with no load
    const over = (bare ? [] : past)
      .filter((h) => since(h.day))
      .map((h) => best(h.sets))
      .filter((v) => v > 0);
    const record = before > 0 && today > before;
    const line = beforeSaid(
      before,
      bare,
      past.flatMap((h) => h.sets),
    );
    const fam = familyOf(muscles.get(id)?.[0]);
    return {
      key: id + ":" + k,
      name: c.item?.name ?? "Esercizio",
      groups: (muscles.get(id) ?? []).map((m) => MUSCLE_WORDS[m] ?? m),
      ...(fam ? { hue: fam } : {}),
      sets,
      plan,
      records,
      before: line,
      ...(lastDay ? { lastDay } : {}),
      // with its load: the gym's bars stand by their kilos, and the last time's mark beside
      // them was drawn by its reps on that scale (W-129 (6), (26))
      last: lastSets.map((x, i) => ({
        work: work(x),
        label: label(x),
        ...loadOf(x),
        // the pausa before it, that day (W-129 (29): the last time, for each pausa too)
        restS: restBetween(lastSets[i - 1]?.endedAt, x.startedAt),
        warmup: x.warmup,
        pct: pct(x),
        reps: x.reps,
      })),
      over: today > 0 && !bare ? [...over, today] : over,
      ...(today > 0 && !bare
        ? {
            // today's e1RM, its change drawn as the score's chevrons (his §289)
            best: {
              value: F.num(Math.round(today), "kg"),
              record,
              delta: before > 0 ? Math.round((today - before) * 10) / 10 : null,
            },
          }
        : {}),
    };
  });
  const mine = new Set(
    s.children.flatMap((c) => muscles.get(c.item?.id ?? "")?.[0] ?? []),
  );
  const groups = weekGroups(week, muscles, (m) => mine.has(m));
  // its routine's earlier sessions in the 12 weeks, then today's (VIS-115, Q-182 (a), as
  // `sessionTrend`): never another routine's that shares an exercise. A session of no routine has
  // no earlier one to stand against, so today's stands alone (TR-22 «with no comparable: nothing»).
  // Each its work by part, so the columns stack by muscle and a pick keeps its share (§289).
  const routine = s.item?.id;
  const before = new Map<string, { day: string; row: Record<string, number> }>();
  s.children.forEach((c, k) => {
    const key = parts[k]!.key;
    for (const h of history.byExercise.get(c.item?.id ?? "") ?? []) {
      if (!routine || history.past.get(h.sessionId)?.routine !== routine) continue;
      if (!since(h.day) || h.day >= day) continue;
      const row = before.get(h.sessionId)?.row ?? {};
      row[key] = (row[key] ?? 0) + volumeOf(h.sets);
      before.set(h.sessionId, { day: h.day, row });
    }
  });
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, w) => a + w, 0);
  const now = Object.fromEntries(
    s.children.map((c, k) => [parts[k]!.key, volumeOf(c.sets.filter((x) => x.done))]),
  );
  const sessions = [
    ...[...before.values()]
      .sort((a, b) => a.day.localeCompare(b.day))
      .map(({ row }) => ({ work: sum(row), parts: row })),
    { work: sum(now), today: true, parts: now },
  ];
  return {
    parts,
    groups,
    sessions,
    words: {
      sets: "Le serie",
      parts: "Per esercizio",
      time: "Nel tempo",
      done: "fatto",
      plan: "previsto",
      last: "l'ultima volta",
      record: "record",
      ton: "t",
      e1rm: "e1RM",
      count: "serie",
      timeCap: "volume",
      weekCap: "serie in 7 giorni, 10–20",
    },
  };
}

/**
 * A session's cube cut to one exercise (his 27 Nov: the gym's charts in the exercise's box):
 * its part only, its main muscle's week, and its own earlier sessions from its log — in any
 * routine, since what is followed here is the exercise. Null when the session does not hold it. Pure.
 */
export function cubeOfExercise(
  d: CubeData,
  exerciseId: string,
  /** Its sessions as the log reads them, newest first, warm-ups left out. */
  log: readonly {
    day: string;
    sets: readonly { reps: number | null; loadKg: string | null }[];
  }[],
  /** The session's day. */
  day: string,
): CubeData | null {
  const part = d.parts.find((p) => p.key.startsWith(exerciseId + ":"));
  if (!part) return null;
  const column = (work: number) => ({ work, parts: { [part.key]: work } });
  const earlier = log
    .filter((s) => s.day < day && inWeeks(s.day, day))
    .map((s) => column(s.sets.reduce((n, x) => n + volume(x), 0)))
    .filter((s) => s.work > 0)
    .reverse();
  const today = d.sessions
    .filter((s) => s.today)
    .map((s) => ({ ...column(s.parts?.[part.key] ?? 0), today: true }));
  return {
    ...d,
    parts: [part],
    groups: d.groups.filter((g) => g.name === part.groups[0]),
    sessions: [...earlier, ...today],
  };
}
