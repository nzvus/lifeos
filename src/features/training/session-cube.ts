/**
 * features/training/session-cube.ts — a session as its cube (PAT-106; his §284, Q-43 (a); MOD-62):
 * each exercise a part with its sets (work = load × reps, or seconds without a load), the last
 * time's sets as ghosts, a record notch, the rest before each set; its e1RM over 12 weeks; each
 * muscle's working sets in the 7 days against 10–20 (TR-25). Pure: the reads are the caller's.
 */
import { F, type CubeData, type CubeSet } from "@lifeos/kit";
import type { DayItem } from "@/core/day";
import { e1rm } from "@/core/engines/training/sets";
import type { HistorySet, TrainingHistory } from "@/core/training/history";
import { MUSCLE_WORDS } from "./present";

/** TR-25: hard sets per muscle a week. */
export const WEEK_BAND: [number, number] = [10, 20];
const WEEKS_DAYS = 84;

type AnySet = {
  reps: number | null;
  loadKg: string | null;
  warmup: boolean;
  durationS: number | null;
};

const work = (s: AnySet) =>
  s.reps !== null && s.loadKg !== null && Number(s.loadKg) > 0
    ? s.reps * Number(s.loadKg)
    : (s.durationS ?? s.reps ?? 0);
const label = (s: AnySet) =>
  s.loadKg !== null && s.reps !== null
    ? s.reps + " × " + F.num(Number(s.loadKg), "kg")
    : s.durationS !== null
      ? F.clock(s.durationS)
      : String(s.reps ?? "?");
const best = (sets: readonly AnySet[]) =>
  Math.max(
    0,
    ...sets
      .filter((s) => !s.warmup && s.reps !== null && s.loadKg !== null)
      .map((s) => e1rm(s.reps!, Number(s.loadKg)) ?? 0),
  );

export function sessionCube(
  s: DayItem,
  history: TrainingHistory,
  muscles: ReadonlyMap<string, string[]>,
  week: readonly { exerciseId: string; sets: number }[],
  day: string,
): CubeData {
  // the 12 weeks before the session's day (a point outside them is not drawn)
  const since = (d: string) => Date.parse(d) >= Date.parse(day) - WEEKS_DAYS * 864e5;
  const parts = s.children.map((c, k) => {
    const id = c.item?.id ?? "";
    const past = history.byExercise.get(id) ?? [];
    const lastSets: HistorySet[] = past.at(-1)?.sets ?? [];
    const before = Math.max(0, ...past.map((h) => best(h.sets)));
    const today = best(c.sets);
    const sets: CubeSet[] = c.sets.map((x, i) => {
      const prev = c.sets[i - 1];
      const restS =
        prev?.endedAt && x.startedAt
          ? (x.startedAt.getTime() - prev.endedAt.getTime()) / 1000
          : null;
      const e =
        x.reps !== null && x.loadKg !== null ? e1rm(x.reps, Number(x.loadKg)) : null;
      return {
        work: work(x),
        label: label(x),
        warmup: x.warmup,
        ...(x.done ? {} : { planned: true }),
        ...(e !== null && before > 0 && e > before && !x.warmup ? { record: true } : {}),
        restS,
      };
    });
    const over = past
      .filter((h) => since(h.day))
      .map((h) => best(h.sets))
      .filter((v) => v > 0);
    const record = before > 0 && today > before;
    return {
      key: id + ":" + k,
      name: c.item?.name ?? "Esercizio",
      groups: (muscles.get(id) ?? []).map((m) => MUSCLE_WORDS[m] ?? m),
      sets,
      last: lastSets.map((x) => ({ work: work(x), label: label(x), warmup: x.warmup })),
      over: today > 0 ? [...over, today] : over,
      ...(today > 0
        ? {
            best: {
              value: record
                ? "record"
                : before > 0
                  ? Math.abs(today - before) < 0.05
                    ? "pari"
                    : F.signed(Math.round((today - before) * 10) / 10, "kg")
                  : F.num(Math.round(today), "kg"),
              record,
            },
          }
        : {}),
    };
  });
  // each exercise's sets of the week count for its main muscle (TR-25's «sets per muscle»)
  const perMuscle = new Map<string, number>();
  for (const w of week) {
    const main = muscles.get(w.exerciseId)?.[0];
    if (main) perMuscle.set(main, (perMuscle.get(main) ?? 0) + w.sets);
  }
  const mine = new Set(
    s.children.flatMap((c) => muscles.get(c.item?.id ?? "")?.[0] ?? []),
  );
  const groups = [...perMuscle.entries()]
    .filter(([m]) => mine.has(m))
    .map(([m, n]) => ({ name: MUSCLE_WORDS[m] ?? m, sets: n, band: WEEK_BAND }))
    .sort((a, b) => a.sets - b.sets);
  return {
    parts,
    groups,
    words: {
      sets: "Le serie",
      parts: "Per esercizio",
      groups: "Per muscolo",
      time: "Nel tempo",
      compare: "Confronta",
      timeCap: "e1RM, 12 settimane",
      compareCap: "volume rispetto all'ultima volta",
      weekCap: "serie in 7 giorni, 10–20",
    },
  };
}
