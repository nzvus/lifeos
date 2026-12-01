/**
 * An esercizio's box in the Elenco (PAT-30 level 1, PAT-105; his §329: «non tutto è nelle tile…
 * le sessioni a cui appartiene e cos'altro?»). Built like a pasto's (MOD-62): its misure first —
 * andamento, record, l'ultima volta, sessioni (OBJ-45, OBJ-62, OBJ-63, TR-23, TR-24) — then its own
 * values with «Di solito» first (PAT-107, MOD-51), its schede (REL-22), the actions, and two
 * halves: its sessions (REL-20) | its guide. Every fact a tile (VIS-111); a tile with a stored
 * value edits it where it is, a computed one never (his §311, PAT-13).
 */
import {
  F,
  FactRow,
  InfoTile,
  PlanBox,
  type BoxEntry,
  type Fact,
  type PlanAction,
  type TrendData,
} from "@lifeos/kit";
import { useEffect, useState } from "react";
import { at, planBox, type At } from "@/features/box/plan";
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

/** Its time chart's data with its words (VIS-115): Forza · Volume (dashed) · Voto. */
function trendOf(t: NonNullable<ExerciseView["trend"]>): TrendData {
  const w = B.chart;
  return {
    days: t.days,
    lines: [
      { key: "forza", name: w.forza, values: t.forza },
      { key: "volume", name: w.volume, values: t.volume, dashed: true },
      { key: "voto", name: w.voto, values: t.voto },
    ],
    windows: [7, 30, 90],
    words: { window: w.window, chart: w.name },
  };
}

const options = (w: Record<string, string>) =>
  Object.entries(w).map(([value, label]) => ({ value, label }));
/** A choice's word on its tile: its head only («Spinta orizzontale», not the examples). */
const head = (w: string) => w.split(" (")[0]!;

/**
 * Its misure across its sessions (computed, never edited, §311): andamento and the records.
 * The last time is the picked session (its cube), the count its row: never twice (his §272).
 */
export function exerciseMisure(x: Exercise): At<Fact>[] {
  const w = training.exercise;
  const p = x.progress;
  const r = x.records;
  return [
    ...(p
      ? [
          {
            // its andamento is its e1RM's (ATT-43), its records ATT-114: tiles today
            slot: "e1rm",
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
    // no «forza stimata» in kg: an estimate he never lifts says nothing to him (his 27 Nov)
    ...(r?.load
      ? [
          {
            slot: "record",
            key: "max",
            label: w.maxLoad,
            shown: F.num(r.load.kg, "kg") + " × " + r.load.reps,
          },
        ]
      : []),
    ...(r?.repsAt
      ? [
          {
            slot: "record",
            key: "repsAt",
            label:
              r.repsAt.kg === null ? w.recordReps : w.recordAt(F.num(r.repsAt.kg, "kg")),
            // «Più ripetizioni» already says the word (VIS-11): the number alone
            shown: r.repsAt.kg === null ? String(r.repsAt.reps) : w.reps(r.repsAt.reps),
          },
        ]
      : []),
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

/**
 * An esercizio (his §329–§332): shut, its movement's icon, the list's value and its voto (its
 * last session's), as a cibo; open, only its title on top, then its misure, the row of its
 * sessions — one picked, its last at first, like a cibo's marche — that session's cube zoomed on
 * it and its voto in that session, its own values (held to change them), the actions, and the
 * halves «Guida | Usato in». Nothing twice (his §272): the picked session is the last time.
 */
export function ExercisePlanBox({
  r,
  entry,
  actions,
  onRename,
  onEdit,
  onOpen,
}: {
  /** A session's cube cut to it, read when it opens or a session is picked (never per list). */
  onOpen?: (sessionId?: string) => Promise<ExerciseView | null>;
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
  // one tile per sessione (an esercizio done twice in one is one pick)
  const sessions = (x.sessions ?? []).filter(
    (s, i, all) => s.id && all.findIndex((o) => o.id === s.id) === i,
  );
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(sessions[0]?.id ?? null);
  const [view, setView] = useState<ExerciseView | null>(null);
  // the picked session's voto, read on open (W-10); the last one's is the row's own meanwhile
  const voto = view?.voto ?? (picked === sessions[0]?.id ? entry.score : undefined);
  // read when it opens or a session is picked (W-10): once per pick, a late answer dropped
  useEffect(() => {
    if (!open || !picked || !onOpen) return;
    let live = true;
    void onOpen(picked).then((v) => live && setView(v));
    return () => {
      live = false;
    };
    // once per open and pick, as the mount of a keyed reader was
  }, [open, picked]);
  const routines = routineFacts(x.routines);
  // shut: icon, value and voto (his 27 Nov); open: the title alone, the voto in full below
  const { value, score, ...head } = entry;
  const shown: BoxEntry = open
    ? { ...head, ...(voto ? { score: voto } : {}) }
    : { ...head, ...(value ? { value } : {}), ...(score ? { score } : {}) };
  return (
    <PlanBox
      density="row"
      lead="shut"
      {...(onRename ? { onRename } : {})}
      entry={shown}
      actions={actions}
      onOpened={setOpen}
      // everything by slot key, through the one door (PAT-108, Q-75 (a))
      {...planBox("exercise", {
        // no e1RM door: the cube draws it over 12 weeks (§331)
        doors: {
          // with its own values, tiles in place of the words (his §311)
          ...(set ? {} : { facts: { words: facts } }),
        },
        misure: { facts: exerciseMisure(x), label: B.misure },
        // its sessions, one picked — its last at first — then that session's cube (PAT-108)
        instruments: [
          ...(sessions.length > 0
            ? [
                {
                  slot: "uses",
                  key: "sessions",
                  pick: {
                    items: sessions.map((s) => ({
                      key: s.id!,
                      label: F.DayShort(s.day),
                      ...(s.routine ? { meta: s.routine } : {}),
                    })),
                    on: picked ?? undefined,
                    onPick: (k: string) => {
                      setPicked(k);
                      // never the last pick's cube and voto under this one
                      setView(null);
                    },
                    label: B.halves.sessions,
                  },
                },
              ]
            : []),
          ...(view?.cube
            ? [
                {
                  slot: "cube",
                  key: "cube:" + (picked ?? ""),
                  cube: {
                    ...view.cube,
                    ...(view.trend ? { trend: trendOf(view.trend) } : {}),
                  },
                  ...(view.start ? { start: view.start } : {}),
                },
              ]
            : []),
        ],
        ...(set
          ? {
              facts: [
                ...at("usual", usualFacts(x.usual)),
                ...at("facts", exerciseFacts(set, onEdit)),
              ],
            }
          : {}),
      })}
      {...(set ? { factsLabel: foodWords.brands.facts.row } : {})}
      halves={{
        made: B.halves.guide,
        parts: B.halves.usedIn,
        first: "guide",
        panel: (p) =>
          p ? (
            <InfoTile text={x.guide ?? B.noGuide} />
          ) : routines.length ? (
            <FactRow facts={routines} label={B.routines} />
          ) : (
            <InfoTile text={training.exercise.notInRoutine} />
          ),
      }}
    />
  );
}
