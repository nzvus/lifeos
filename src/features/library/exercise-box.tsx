/**
 * An esercizio's box in the Elenco (PAT-30 level 1, PAT-105; his §329: «non tutto è nelle tile…
 * le sessioni a cui appartiene e cos'altro?»). Built like a pasto's (MOD-62): its misure first —
 * andamento, record, l'ultima volta, sessioni (OBJ-45, OBJ-62, OBJ-63, TR-23, TR-24) — then its own
 * values with «Di solito» first (PAT-107, MOD-51), its schede (REL-22), the actions, and two
 * halves: its sessions (REL-20) | its guide. Every fact a tile (VIS-111); a tile with a stored
 * value edits it where it is, a computed one never (his §311, PAT-13).
 */
import {
  Cube,
  F,
  FactRow,
  PlanBox,
  type BoxEntry,
  type Fact,
  type PlanAction,
} from "@lifeos/kit";
import { useEffect, useState } from "react";
import { planSlots } from "@/features/box/slots";
import type { ExerciseView } from "@/features/objects/use-object-verbs";
import {
  EQUIPMENT_WORDS,
  EXERCISE_FIELDS,
  PATTERN_WORDS,
  SIDES_WORDS,
  training,
} from "@/i18n/training";
import { food as foodWords } from "@/i18n/food";
import type { LibraryRow } from "./library";

type Exercise = NonNullable<LibraryRow["exercise"]>;
type Value = string | number | boolean | null;
type Save = (key: string, value: Value) => Promise<string | null>;
const B = training.exercise.box;

const options = (w: Record<string, string>) =>
  Object.entries(w).map(([value, label]) => ({ value, label }));
/** A choice's word on its tile: its head only («Spinta orizzontale», not the examples). */
const head = (w: string) => w.split(" (")[0]!;

/**
 * Its misure (computed, never edited, §311): andamento, the records, l'ultima volta, sessioni.
 * The e1RM itself is the trend door's (ATT-43), never twice (his §272).
 */
export function exerciseMisure(x: Exercise, uses: number): Fact[] {
  const w = training.exercise;
  const p = x.progress;
  const r = x.records;
  return [
    ...(p
      ? [
          {
            key: "trend",
            label: B.trend,
            shown:
              p.state === "few"
                ? B.trendFew(p.n)
                : p.state === "stable"
                  ? B.stable
                  : B.perMonth(F.signed(Math.round((p.perMonthPct ?? 0) * 10) / 10, "%")),
          },
        ]
      : []),
    ...(r?.e1rm
      ? [
          {
            key: "rec",
            label: B.record + " · " + F.dayShort(r.e1rm.day),
            shown: F.num(r.e1rm.kg, "kg"),
          },
        ]
      : []),
    ...(r?.load
      ? [
          {
            key: "max",
            label: w.maxLoad,
            shown: F.num(r.load.kg, "kg") + " × " + r.load.reps,
          },
        ]
      : []),
    ...(r?.repsAt
      ? [
          {
            key: "repsAt",
            label:
              r.repsAt.kg === null ? w.recordReps : w.recordAt(F.num(r.repsAt.kg, "kg")),
            // «Più ripetizioni» already says the word (VIS-11): the number alone
            shown: r.repsAt.kg === null ? String(r.repsAt.reps) : w.reps(r.repsAt.reps),
          },
        ]
      : []),
    ...(x.last
      ? [
          {
            key: "last",
            label: B.last + " · " + F.dayShort(x.last.day),
            shown: x.last.sets,
          },
        ]
      : []),
    { key: "uses", label: B.sessions, shown: String(uses) },
  ];
}

/** «Di solito» (PAT-107): sets, reps, load per session, then the load per scheda where it differs. */
function usualFacts(u: Exercise["usual"]): Fact[] {
  if (!u) return [];
  return [
    ...(u.sets
      ? [{ key: "u:sets", label: B.usual + " · " + B.sets, shown: String(u.sets) }]
      : []),
    ...(u.reps ? [{ key: "u:reps", label: B.repsShort, shown: F.n(u.reps, 0) }] : []),
    ...(u.load ? [{ key: "u:load", label: B.load, shown: F.num(u.load, "kg") }] : []),
    ...u.byRoutine.map((b) => ({
      key: "u:" + b.key,
      label: b.name,
      shown: F.num(b.load, "kg"),
    })),
  ];
}

/**
 * Its own values as tiles (his §311, Q-51 (a); ATT-44): movimento, attrezzo, lati, riscaldamento
 * held are drop-downs; salto di carico, recupero, posizionamento held are numbers; muscoli shown.
 * «—» = not set (then learnt or from the attrezzo, TR-02).
 */
export function exerciseFacts(x: NonNullable<Exercise["set"]>, save?: Save): Fact[] {
  const W = EXERCISE_FIELDS;
  const choice = (
    key: "pattern" | "equipment" | "sides",
    words: Record<string, string>,
  ) => ({
    key,
    label: W[key],
    shown: x[key] ? head(words[x[key]!] ?? x[key]!) : "—",
    ...(save
      ? {
          choose: {
            value: x[key] ?? "",
            options: options(words),
            // «—» first: back to not set, learnt again or from the attrezzo (his §315, TR-02)
            none: "—",
            save: (v: string) => save(key, v === "" ? null : v),
          },
        }
      : {}),
  });
  const num = (key: "loadStepKg" | "restS" | "setupS", unit: string) => ({
    key,
    label: W[key],
    shown: x[key] != null ? F.num(x[key]!, unit) : "—",
    ...(save ? { edit: { value: x[key] ?? 0, save: (n: number) => save(key, n) } } : {}),
  });
  const muscles = x.muscles ?? [];
  return [
    choice("pattern", PATTERN_WORDS),
    choice("equipment", EQUIPMENT_WORDS),
    choice("sides", SIDES_WORDS),
    ...muscles.map((m, i) => ({
      key: "m:" + m,
      label: i === 0 ? B.muscle : B.also,
      shown: m,
    })),
    num("loadStepKg", "kg"),
    num("restS", "s"),
    num("setupS", "s"),
    {
      key: "warmup",
      label: W.warmup,
      shown: x.warmup === false ? B.no : B.yes,
      ...(save
        ? {
            choose: {
              value: x.warmup === false ? "no" : "yes",
              options: [
                { value: "yes", label: B.yes },
                { value: "no", label: B.no },
              ],
              save: (v: string) => save("warmup", v === "yes"),
            },
          }
        : {}),
    },
  ];
}

/** Its schede (REL-22), most used first: each a tile with its uses. */
const routineFacts = (rs: Exercise["routines"]): Fact[] =>
  (rs ?? []).map((r) => ({ key: r.key, label: B.routineUses(r.uses), shown: r.name }));

/** An esercizio: its misure, values, schede and sessions as tiles (his §329). */
export function ExercisePlanBox({
  r,
  entry,
  actions,
  onRename,
  onEdit,
  onOpen,
}: {
  /** Its last session's cube and its voto, read when it opens (never for the whole list). */
  onOpen?: () => Promise<ExerciseView | null>;
  /** One of its values saved in place (PAT-13): by key; a refusal, or null. */
  onEdit?: Save;
  /** A long press on the title renames it (his §241 (e), §311): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  r: LibraryRow & { exercise: Exercise };
  entry: BoxEntry;
  actions: PlanAction[];
}) {
  const x = r.exercise;
  const { facts, set } = x;
  // its last session as the gym draws it, read once it opens (his 27 Nov; PAT-106, A5)
  const [view, setView] = useState<ExerciseView | null>(null);
  const routines = routineFacts(x.routines);
  const sessions = x.sessions ?? [];
  return (
    <PlanBox
      density="row"
      lead={false}
      {...(onRename ? { onRename } : {})}
      entry={view?.score ? { ...entry, score: view.score } : entry}
      actions={actions}
      // no e1RM door: the cube draws it over 12 weeks (his 27 Nov; §330 (b))
      slots={planSlots("exercise", {
        // with its own values, tiles in place of the words (his §311)
        ...(set ? {} : { facts: { words: facts } }),
      })}
      before={
        <>
          <FactRow facts={exerciseMisure(x, r.uses)} label={B.misure} />
          {onOpen && <OnOpen load={onOpen} done={setView} />}
          {view?.cube && (
            <Cube d={view.cube} {...(view.start ? { start: view.start } : {})} />
          )}
        </>
      }
      {...(set
        ? {
            facts: [...usualFacts(x.usual), ...exerciseFacts(set, onEdit)],
            factsLabel: foodWords.brands.facts.row,
          }
        : {})}
      {...(routines.length
        ? { between: <FactRow facts={routines} label={B.routines} /> }
        : {})}
      halves={{
        made: B.halves.guide,
        parts: B.halves.sessions,
        first: "guide",
        panel: (picked) =>
          picked ? (
            <p className="k-infotile">{x.guide ?? B.noGuide}</p>
          ) : sessions.length ? (
            // one sideways row of tiles, newest first (his §290: «tile scorrevoli… su una riga»)
            <FactRow
              facts={sessions.map((x) => ({
                key: x.key,
                label: F.DayShort(x.day) + (x.routine ? " · " + x.routine : ""),
                shown: x.sets,
              }))}
              label={B.halves.sessions}
            />
          ) : (
            <p className="k-infotile">{training.exercise.never}</p>
          ),
      }}
    />
  );
}

/** Mounted only when the box is open (a closed Box draws no children): reads its view once. */
function OnOpen({
  load,
  done,
}: {
  load: () => Promise<ExerciseView | null>;
  done: (v: ExerciseView | null) => void;
}) {
  useEffect(() => {
    let live = true;
    void load().then((v) => live && done(v));
    return () => {
      live = false;
    };
    // once per opening: `load` and `done` are the box's own
  }, []);
  return null;
}
