/**
 * features/training/present.ts — gym mode's words and numbers (V-05), pure:
 * a set as written ("8 × 60 kg", "45 s"), the last time as one line, the
 * suggested rest of an exercise (E6 `restAfter` on its guide's role), and
 * the step of its load stepper. Numbers through `F` (content.md).
 */
import { criterionPart } from "@/i18n/judgements";
import {
  learnStep,
  rackFor,
  stepFor,
  type Equipment,
  type Rack,
} from "@lifeos/core/engines/training";
import { F, type BoxEntry, type Fact } from "@lifeos/kit";
import { training } from "@/i18n/training";
import {
  dayE1rm,
  type LastSet,
  type Role,
  type Trend,
} from "@lifeos/core/engines/training";
import type { Score } from "@lifeos/core/engines/judgements";
import type { SessionContext } from "@lifeos/core/training/context";
import { guideOf } from "@lifeos/core/training/plan";

export type SetView = {
  reps: number | null;
  loadKg: string | null;
  durationS: number | null;
  rir?: number | null | undefined;
  /** "per_dumbbell": shown as one dumbbell's load × 2. */
  loadEntry?: string | undefined;
};

const seconds = (s: number) => (s >= 120 ? F.hm(s / 60) : F.num(s, "") + " s");

/** "8 × 60 kg", "12" (bodyweight), "45 s", "8 × 60 kg · RIR 2". */
export function setText(s: SetView, withRir = false): string {
  const base =
    s.durationS !== null && s.reps === null
      ? seconds(s.durationS)
      : (s.reps ?? "–") +
        (s.loadKg === null
          ? ""
          : s.loadEntry === "per_dumbbell"
            ? " × 2 × " + F.num(Number(s.loadKg) / 2, "kg")
            : " × " + F.num(Number(s.loadKg), "kg"));
  return base + (withRir && s.rir != null ? " · RIR " + s.rir : "");
}

/** The role gym mode rests by: its guide's, else a compound's (the longer rest is the safer). */
export function roleOf(pattern: string | null): Role {
  return guideOf(pattern)?.role ?? "compound";
}

/** Whether an exercise is timed (a plank, a run): its sets are seconds, not reps. */
export function timed(pattern: string | null): boolean {
  return guideOf(pattern)?.progression === "time";
}

/**
 * One tap of load for an exercise (TR-02, target.md §7.4): his own step, else the step his past
 * working loads show (`history`), else its equipment (dumbbells by his `rack`, Q-361 (a)) — with no equipment set, dumbbells are
 * still read from its name («Curl manubri»).
 */
export function stepOf(
  name: string,
  e: { equipment: Equipment | null; loadStepKg: number | null } | undefined,
  history?: readonly { sets: readonly { warmup: boolean; loadKg: string | null }[] }[],
  rack?: Rack | null,
): (kg: number) => number {
  const equipment = equipmentOf(name, e);
  const learntStepKg = history
    ? learnStep(
        history.flatMap((h) =>
          h.sets
            .filter((s) => !s.warmup && s.loadKg !== null)
            .map((s) => Number(s.loadKg)),
        ),
      )
    : null;
  return (kg) =>
    stepFor({ equipment, loadStepKg: e?.loadStepKg ?? null, learntStepKg }, kg, rack);
}

const equipmentOf = (name: string, e: { equipment: Equipment | null } | undefined) =>
  e?.equipment ?? (usesDumbbells(name, null) ? "dumbbell" : null);

/** The rack its «− / +» land on (W-222): where `stepOf` steps by his rack, else none. */
export function rackOf(
  name: string,
  e: { equipment: Equipment | null; loadStepKg: number | null } | undefined,
  rack: Rack | null | undefined,
): Rack | null {
  return rackFor({ equipment: equipmentOf(name, e), loadStepKg: e?.loadStepKg }, rack);
}

/** What the load's «− / +» move by (W-222): its step, or his rack's next pair. */
export const loadKeys = (e: { stepKg: number; rack?: Rack }) => ({
  stepKg: e.stepKg,
  rack: e.rack ?? null,
});

/** Whether an exercise is done with dumbbells, from its equipment or its name. */
export function usesDumbbells(name: string, equipment: string | null): boolean {
  return (
    /dumbbell|manubri/i.test(equipment ?? "") ||
    /\b(db|dumbbells?|manubri\w*)\b/i.test(name)
  );
}

/** Where a rest comes from, in words: "tua media", "+30 s: le ripetizioni calavano"… */
export function restSourceText(source: string, change: number): string {
  if (source === "set") return "impostata";
  if (source === "default") return "consigliata";
  if (change > 0) return "tua media +" + change + " s: le ripetizioni calavano";
  if (change < 0) return "tua media " + change + " s: ti avanzavano ripetizioni";
  return "tua media";
}

/** An exercise's trend in one line (dossiers/training.md §6). */
export function trendText(t: Trend): string {
  if (t.state === "few")
    return t.n === 0
      ? ""
      : "Andamento: servono 3 sessioni (ne hai " + t.n + " dal " + F.date(t.since!) + ")";
  const noise = "±" + F.n(t.te * 100, 0) + " %";
  const order =
    t.orderPctPerSet !== null && t.orderPctPerSet < -0.5
      ? " · dopo altre serie per gli stessi muscoli " +
        F.n(t.orderPctPerSet, 1) +
        " % a serie"
      : "";
  if (t.state === "stable")
    return "Andamento: stabile (" + noise + " è normale da un giorno all’altro)" + order;
  return (
    "Andamento: " +
    (t.state === "rising" ? "in crescita, " : "in calo, ") +
    (t.perMonthPct > 0 ? "+" : "") +
    F.n(t.perMonthPct, 1) +
    " % al mese" +
    order
  );
}

/**
 * What came before the session as tiles (ATT-144, TR-26, VIS-111): each a name and its value,
 * outlined «da controllare» where it is low (a night under 7 h, under 1 200 kcal, low stores).
 */
export function contextFacts(c: SessionContext): Fact[] {
  const W = training.gym.context;
  const f = (key: string, label: string, shown: string, doubt = false): Fact => ({
    key,
    label,
    shown,
    ...(doubt ? { doubt } : {}),
  });
  return [
    ...(c.sleptMin !== null
      ? [f("slept", W.slept, F.hm(c.sleptMin), c.sleptMin < 420)]
      : []),
    ...(c.kcal24h !== null
      ? [f("kcal", W.kcal, F.num(Math.round(c.kcal24h), ""), c.kcal24h < 1200)]
      : []),
    ...(c.carbs3h !== null ? [f("carbs", W.carbs, F.num(c.carbs3h, "g"))] : []),
    ...(c.coffees3h > 0 ? [f("coffee", W.coffee, String(c.coffees3h))] : []),
    ...(c.creatineStores != null
      ? [
          f(
            "creatine",
            W.creatine,
            "≈ " + F.num(Math.round(c.creatineStores * 100), "%"),
            c.creatineStores < 0.5,
          ),
        ]
      : c.creatineDays !== null
        ? [f("creatine", W.creatine, c.creatineDays + "/28", c.creatineDays < 20)]
        : []),
  ];
}

/** The day's «forza stimata» (TR-21 round 2, no RIR) of the working sets: `dayE1rm`. */
export function bestE1rm(sets: readonly LastSet[]): number | null {
  return dayE1rm(
    sets
      .filter((x) => !x.warmup && x.reps !== null && x.loadKg !== null)
      .map((x) => ({ reps: x.reps!, kg: Number(x.loadKg) })),
  );
}

const PART_WORDS: Record<string, string> = {
  progression: "progressione",
  volume: "volume",
  effort: "sforzo",
  rests: "recuperi",
  holding: "tenuta",
  constancy: "costanza",
};
/** A tile's name where the whole one is cut at 320 px (his §304 «yc»: «progressione» → «progressi»). */
const PART_SHORT: Record<string, string> = { progression: "progressi" };

/**
 * The muscle groups of the catalog (v1's `muscleGroups`) in the six
 * families the boards colour (tokens `--muscle-*`).
 */
export const MUSCLE_FAMILY: Record<string, [string, string]> = {
  chest: ["chest", "petto"],
  lats: ["back", "schiena"],
  upper_back: ["back", "schiena"],
  lower_back: ["back", "schiena"],
  traps: ["back", "schiena"],
  front_delts: ["shoulders", "spalle"],
  side_delts: ["shoulders", "spalle"],
  rear_delts: ["shoulders", "spalle"],
  biceps: ["arms", "braccia"],
  triceps: ["arms", "braccia"],
  forearms: ["arms", "braccia"],
  abs: ["core", "core"],
  obliques: ["core", "core"],
  quads: ["legs", "gambe"],
  hamstrings: ["legs", "gambe"],
  glutes: ["legs", "gambe"],
  calves: ["legs", "gambe"],
  adductors: ["legs", "gambe"],
  abductors: ["legs", "gambe"],
};

/** A muscle group in words, for «cosa aggiungere» (session.md §5.4). */
export const MUSCLE_WORDS: Record<string, string> = {
  chest: "petto",
  lats: "dorsali",
  upper_back: "parte alta della schiena",
  lower_back: "lombari",
  traps: "trapezi",
  front_delts: "deltoidi anteriori",
  side_delts: "deltoidi laterali",
  rear_delts: "deltoidi posteriori",
  biceps: "bicipiti",
  triceps: "tricipiti",
  forearms: "avambracci",
  abs: "addome",
  obliques: "obliqui",
  quads: "quadricipiti",
  hamstrings: "femorali",
  glutes: "glutei",
  calves: "polpacci",
  adductors: "adduttori",
  abductors: "abduttori",
};

/**
 * Where the session's working sets went (the board's «La sessione finora»):
 * each set to its exercise's first muscle group's family, as shares of all,
 * largest first. Exercises without groups are left out.
 */
export function muscleSplit(
  xs: readonly { muscles: readonly string[]; sets: number }[],
): { key: string; label: string; pct: number }[] {
  const by = new Map<string, { label: string; sets: number }>();
  for (const x of xs) {
    const fam = MUSCLE_FAMILY[x.muscles[0] ?? ""];
    if (!fam || x.sets <= 0) continue;
    const b = by.get(fam[0]) ?? { label: fam[1], sets: 0 };
    by.set(fam[0], { label: b.label, sets: b.sets + x.sets });
  }
  const all = [...by.values()].reduce((a, b) => a + b.sets, 0);
  return [...by]
    .map(([key, b]) => ({ key, label: b.label, pct: Math.round((b.sets / all) * 100) }))
    .sort((a, b) => b.pct - a.pct);
}

/**
 * The session so far as a kit box: its minutes, its score's parts (the
 * skyline; E7 «Training session» on what is done), the muscle split as a
 * strip and pills.
 */
export function sessionBox(
  s: Score,
  minutes: number | null,
  split: readonly { key: string; label: string; pct: number }[],
  done: boolean,
): BoxEntry {
  return {
    fam: "train",
    sub: "strength",
    title: done ? "La sessione" : "La sessione finora",
    ...(minutes !== null ? { value: F.num(minutes, "min") } : {}),
    ...(s.value !== null
      ? {
          score: {
            value: s.value,
            parts: s.parts.map((p) =>
              criterionPart(
                s.model,
                p,
                PART_WORDS[p.key] ?? p.key,
                PART_SHORT[p.key] ?? PART_WORDS[p.key] ?? p.key,
              ),
            ),
            missing: s.missing.map((k) =>
              k === "effort"
                ? "sforzo (nessun RIR)"
                : k === "rests"
                  ? "recuperi (non cronometrati)"
                  : k === "holding"
                    ? "tenuta (meno di due serie allo stesso carico)"
                    : k === "constancy"
                      ? "costanza (nessuna sessione nelle 12 settimane prima)"
                      : (PART_WORDS[k] ?? k) + " (mancano i dati)",
            ),
            how: "/oggi/andamento/come-valutiamo?modello=session",
          },
        }
      : {}),
    ...(split.length
      ? {
          strip: split.map((m) => ({ w: m.pct, c: "var(--muscle-" + m.key + ")" })),
          pills: split.map((m) => ({ t: m.label + " " + F.num(m.pct, "%") })),
        }
      : {}),
  };
}

/** A routine's shut row where one is started («Allenati», the gym's start page): its name and
 * its uses as the value, the Library's own — no loose line (rule 04, Q-435 (a)). */
export const startEntry = (r: { name: string; uses: number }): BoxEntry => ({
  fam: "train",
  of: { kind: "session" },
  title: r.name,
  ...(r.uses ? { value: F.plural(r.uses, "volta", "volte") } : {}),
});
