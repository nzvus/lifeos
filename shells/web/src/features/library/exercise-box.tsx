"use client";
/**
 * An exercise's box in the Library (PAT-30 level 1, PAT-105; his §329: «non tutto è nelle tile…
 * le sessioni a cui appartiene e cos'altro?»). Built like a meal's (MOD-62): its measures first —
 * «andamento», «record», «l'ultima volta», «sessioni» (OBJ-45, OBJ-62, OBJ-63, TR-23, TR-24) — then its own
 * values with «Di solito» first (PAT-107, MOD-51), its routines (REL-22), the actions, and two
 * halves: its sessions (REL-20) | its guide. Every fact a tile (VIS-111); a tile with a stored
 * value edits it where it is, a computed one never (his §311, PAT-13).
 */
import { useState } from "react";
import {
  F,
  FactRow,
  InfoTile,
  PlanBox,
  type BoxEntry,
  type Fact,
  type PlanAction,
  SHUT_ROW,
} from "@lifeos/kit";
import { at, planBox } from "@/features/box/plan";
import type { ExerciseView } from "@/features/objects/use-object-verbs";
import {
  EQUIPMENT_WORDS,
  EXERCISE_FIELDS,
  PATTERN_WORDS,
  SIDES_WORDS,
  training,
} from "@/i18n/training";
import { food as foodWords } from "@/i18n/food";
import { useDaysPlace, type DaysGiven } from "./days-place";
import { drawnOf } from "./thing-day";
import { usePickedView } from "./picked-view";
import { useReadGround } from "@/features/training/ground";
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
 * Its own values as tiles (his §311, Q-51 (a); ATT-44): movimento, attrezzo, lati, riscaldamento
 * held are drop-downs; salto di carico, recovery, posizionamento held are numbers; muscoli shown.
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
    // a tap says what it is and what it changes, as a food's group (Q-375 (a), PAT-112)
    ...(x[key]
      ? { about: { of: key + ":" + x[key], title: head(words[x[key]!] ?? x[key]!) } }
      : {}),
    ...(save
      ? {
          choose: {
            value: x[key] ?? "",
            options: options(words),
            // «—» first: back to not set, learnt again or from the attrezzo (his §315, TR-02)
            none: "—",
            // each choice's «cos'è» in the row (Q-507 (C)): the families are the field's names
            of: key,
            save: (v: string) => save(key, v === "" ? null : v),
          },
        }
      : {}),
  });
  const num = (key: "loadStepKg" | "restS" | "setupS", unit: string) => ({
    key,
    label: W[key],
    shown: x[key] != null ? F.num(x[key]!, unit) : "—",
    ...(save
      ? {
          edit: {
            value: x[key] ?? 0,
            grouped: key !== "loadStepKg",
            save: (n: number) => save(key, n),
          },
        }
      : {}),
  });
  const muscles = x.muscles ?? [];
  return [
    choice("pattern", PATTERN_WORDS),
    choice("equipment", EQUIPMENT_WORDS),
    choice("sides", SIDES_WORDS),
    ...muscles.map((m, i) => ({
      key: "m:" + m.key,
      label: i === 0 ? B.muscle : B.also,
      shown: m.word,
      about: { of: "muscle:" + m.key, title: m.word },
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

/** Its routines (REL-22), most used first: each a tile with its uses. */
const routineFacts = (rs: Exercise["routines"]): Fact[] =>
  (rs ?? []).map((r) => ({ key: r.key, label: B.routineUses(r.uses), shown: r.name }));

/**
 * An exercise (his §329–§332): shut, its movement's icon, the list's value and its score (its
 * last session's), as a food; open, only its title on top, then its measures, the row of its
 * sessions — one picked, its last at first, like a food's brands — that session's cube zoomed on
 * it and its score in that session, its own values (held to change them), the actions, and the
 * halves «Guida | Usato in». Nothing twice (his §272): the picked session is the last time.
 */
export function ExercisePlanBox({
  r,
  entry,
  actions,
  onRename,
  onEdit,
  onOpen,
  startOpen,
  ...given
}: DaysGiven & {
  /** Open from the start: just made, or named by the address (his §210; W-42). */
  startOpen?: boolean;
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
  // one tile per session (an exercise done twice in one is one pick)
  const sessions = (x.sessions ?? []).filter(
    (s, i, all) => s.id && all.findIndex((o) => o.id === s.id) === i,
  );
  const [wrote, setWrote] = useState(0);
  // read when it opens or a session is picked (W-10), its last at first
  const { open, setOpen, picked, pick, view } = usePickedView<ExerciseView>(onOpen, {
    first: sessions[0]?.id ?? null,
    needsPick: true,
    stamp: String(wrote),
  });
  const time = useDaysPlace(r.obj ? given : {}, {
    ...{ id: r.obj?.id ?? "", title: r.name, open },
    onRead: (d) => {
      const of = d && drawnOf(d.read, d);
      pick(of && of !== "next" ? of.use : (sessions[0]?.id ?? null));
    },
    onWrote: () => setWrote((n) => n + 1),
  });
  // the picked session's score; the last one's is the row's own meanwhile
  const sessionScore =
    view?.voto ?? (picked === sessions[0]?.id ? entry.score : undefined);
  const ground = useReadGround(view?.ground, entry.title);
  const routines = routineFacts(x.routines);
  // shut: icon, value and score (his 27 Nov); open: the title alone, the score in full below
  const { value, score, ...head } = entry;
  const shown: BoxEntry = open
    ? { ...head, ...(sessionScore ? { score: sessionScore } : {}) }
    : { ...head, ...(value ? { value } : {}), ...(score ? { score } : {}) };
  return (
    <PlanBox
      {...SHUT_ROW}
      // its score under the time chart: the list alone (VIS-115, round 17)
      scoreList
      {...(onRename ? { onRename } : {})}
      {...(startOpen ? { startOpen } : {})}
      entry={shown}
      actions={actions}
      onOpened={setOpen}
      {...time}
      // everything by slot key, through the one door (PAT-108, Q-75 (a))
      {...planBox("exercise", {
        // no e1RM door: the cube draws it over 12 weeks (§331)
        doors: {
          // with its own values, tiles in place of the words (his §311)
          ...(set ? {} : { facts: { words: facts } }),
        },
        // its sessions, one picked — its last at first — then that session's cube (PAT-108)
        instruments: [
          // where its days are drawn, they are the sessions to pick
          ...(sessions.length > 0 && !("time" in time)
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
                    onPick: pick,
                    label: B.halves.sessions,
                  },
                },
              ]
            : []),
          // that session as the gym draws it, cut to it (W-129 (24); Q-422 (a))
          // (still read: its place waits, W-251)
          ...(ground || (picked && onOpen && !view)
            ? [
                {
                  slot: "cube",
                  key: "ground:" + (picked ?? ""),
                  kind: "exercise",
                  ground,
                },
              ]
            : []),
        ],
        ...(set
          ? {
              facts: [...at("facts", exerciseFacts(set, onEdit))],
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
