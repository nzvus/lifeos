"use client";
/**
 * The live gym's round K (PAT-63; his W-111…W-113, photos `LIFEOS/review/2026-12-05/study/FK1`,
 * `FK2`, `FK4`): the head, the card with its two views, the foot's tiles — composed from the kit,
 * read from the live cube. Gym.tsx keeps the clock and the taps; split from it.
 */
import type { ComponentProps } from "react";
import {
  AddTile,
  F,
  LiveCard,
  LiveHead,
  LiveSteps,
  LiveStrip,
  ShutBox,
  type BoxEntry,
  type CubeData,
  type DockStepTile,
  type Fact,
  type LiveCardData,
  type LivePart,
  type LiveStep,
  type LiveVerb,
  Group,
} from "@lifeos/kit";
import { add } from "@/i18n/add";
import { training } from "@/i18n/training";
import { trendData } from "./exercise-trend";
import { liveAdvice } from "./gym-control";
import { setBars, sessionView, stepSide } from "./gym-k";
import type { GymExercise } from "./gym-types";

const W = training.gym;

/** The head (W-116): the routine's name alone, the row's score tile, a segment per exercise, the
 * save that finishes. «n di N» gone: the segments say how far. The name held shows the session's
 * verbs (Q-581 (a)). */
export function GymHead({
  entry,
  parts,
  note,
  verbs,
  onFinish,
}: {
  entry: BoxEntry;
  parts: LivePart[];
  note: { hue?: string; name: string; left: string } | null;
  verbs: readonly LiveVerb[];
  onFinish: () => void;
}) {
  const { how: _how, ...score } = entry.score ?? {};
  return (
    <LiveHead
      name={entry.title}
      score={entry.score ? (score as typeof entry.score) : undefined}
      scoreLabel={W.scoreOpen}
      held={verbs.length > 0 ? { label: W.heldHead, shut: W.close, verbs } : undefined}
    >
      <LiveStrip
        label={W.session}
        parts={parts}
        out={{ label: W.finish, onClick: onFinish, icon: { ui: "save" } }}
        {...(note ? { note } : {})}
      />
    </LiveHead>
  );
}

/** What the card reads of an exercise: its drawing, its sides, today skipped, its time chart. */
export type CardExercise = Pick<GymExercise, "of" | "unilateral" | "skipped" | "trend"> &
  // the gym's own exercise: what was proposed and from what (W-211); a finished session has none
  Partial<Pick<GymExercise, "pattern" | "proposed" | "lastSets" | "dumbbells">>;

/** The card's data (W-111…W-113): the lit exercise's set, the legend and its time chart; then
 * the session's blocks. The gym and a finished session's box on the day draw it alike (W-129 (23)). */
export function gymCard({
  cube,
  at,
  x,
  exercises,
  title,
  lit,
  rest,
  onPick,
  aim,
}: {
  cube: CubeData;
  at: number;
  x: CardExercise | undefined;
  exercises: readonly CardExercise[];
  title: string;
  lit: number;
  rest: { work: number; warm: number; change?: number; first?: number | null };
  onPick: (i: number) => void;
  /** The plan of the set the keys are on (Q-432 (a)). */
  aim?: { reps: number; load?: string | null | undefined } | null | undefined;
}): LiveCardData {
  const p = cube.parts[at];
  const view = sessionView(cube);
  const { pattern, proposed, lastSets, dumbbells = false } = x ?? {};
  const of =
    pattern !== undefined && proposed && lastSets
      ? { pattern, proposed, lastSets, dumbbells }
      : undefined;
  const trend = x?.trend ? trendData(x.trend, { fam: "train", ...x.of }) : null;
  return {
    hue: p?.hue,
    label: W.nextView,
    ...(p
      ? {
          serie: {
            label: W.bars,
            bars: setBars(p, rest, !!x?.unilateral, { ...(aim ? { aim } : {}), of }),
            ...(x ? { icon: { fam: "train", ...x.of } } : {}),
            lit,
            onPick,
          },
        }
      : {}),
    keys: {
      done: cube.words.done,
      plan: cube.words.plan,
      last: cube.words.last,
      about: { done: "chart:done", plan: "chart:plan", last: "chart:last" },
    },
    trend: trend && {
      ...trend,
      // a line with no value draws nothing: no key for it (rule 03)
      lines: trend.lines
        .filter((l) => l.values.some((v) => v !== null))
        .map((l) => ({ ...l, about: "chart:" + l.key })),
      windows: [30, 90],
    },
    session: {
      heads: [
        {
          icon: { icon: "chart-donut" },
          name: W.sessions(title),
          unit: W.tonLast(F.n(view.before, 1)),
          about: "chart:sessions",
        },
        { icon: { icon: "target" }, name: W.week, unit: W.weekUnit, about: "chart:week" },
        {
          icon: { icon: "barbell" },
          name: W.today,
          unit: W.todayUnit,
          about: "chart:today",
        },
      ],
      cells: { label: W.sessions(title), cols: view.cols },
      rows: view.rows,
      tiles: view.tiles.map((t, i) => ({
        key: t.key,
        icon: { fam: "train", ...(exercises[i]?.of ?? {}) },
        ...(t.part.hue ? { hue: t.part.hue } : {}),
        was: t.was,
        plan: t.plan,
        done: t.done,
        ...(t.judged ? { judged: t.judged } : {}),
        shown: F.n(t.done || t.plan, 1),
        ...(exercises[i]?.skipped ? { off: true } : {}),
        aria: t.part.name + ": " + F.num(t.done, "t"),
      })),
    },
  };
}

/** The card (round K): its data drawn by the kit's one piece. */
export function GymCard(props: Parameters<typeof gymCard>[0]) {
  return <LiveCard {...gymCard(props)} />;
}

const ICON: Record<string, string> = {
  reps: "refresh",
  dur: "clock",
  // a done pair's other side (TR-13): the same number, dx's
  repsDx: "refresh",
  durDx: "clock",
  kg: "barbell",
  rest: "clock",
  setup: "body-scan",
};
/** Each tile's «cos'è» (i18n/about.ts, PAT-112): the tile says only its icon and number (W-115). */
const ABOUT: Record<string, string> = {
  reps: "serie:reps",
  repsDx: "serie:reps",
  kg: "serie:load",
  rest: "field:session_exercise.restS",
  setup: "field:exercise.setupS",
};

/** The foot's tiles (W-111, W-115): the set's numbers on the muscle's ground, then the times
 * on the tile's; each its icon faint behind its number, no word — a tap says what it is. */
export function footSteps(
  set: readonly DockStepTile[],
  times: readonly DockStepTile[],
  /** What is asked (RIR, how he feels): already with its icon and «cos'è» (W-116). */
  asked: readonly LiveStep[] = [],
  /** One side at a time, the set of now: its stage (`sideStage`); undefined on any other. */
  stage?: 0 | 1 | 2 | null,
): LiveStep[] {
  const pair = set.some((t) => t.key.endsWith("Dx"));
  return [
    ...set.map((t) => {
      const side = stepSide(t.key, pair, stage);
      return {
        ...t,
        shown: t.shown.replace(/\s(kg|s)$/, ""),
        icon: ICON[t.key] ?? "refresh",
        part: true,
        ...(side ? { side } : {}),
      };
    }),
    ...times.map((t) => ({ ...t, icon: ICON[t.key] ?? "clock" })),
  ]
    .map((t): LiveStep => {
      // a count of one side says so in its «cos'è» (Q-434 (a))
      const about = "side" in t && ABOUT[t.key] ? "serie:side" : ABOUT[t.key];
      return about ? { ...t, about } : t;
    })
    .concat(asked);
}

/** The foot with the one advice of now above its key (Q-433 (b), W-129 (30)): `liveAdvice`, with
 * its «?» to «Come valutiamo». */
export function GymFoot({
  now,
  ...foot
}: Omit<ComponentProps<typeof LiveSteps>, "advice"> & {
  now: {
    session: { before: Fact[]; toAdd: string[]; entry: BoxEntry };
    exercises: readonly { done: readonly unknown[] }[];
    /** The clock's phase: none while a set or its setup runs. */
    phase: string;
  };
}) {
  const score = now.session.entry.score;
  const told = liveAdvice({
    running: now.phase === "set" || now.phase === "setup",
    fresh: now.exercises.every((e) => e.done.length === 0),
    before: now.session.before,
    parts: score?.parts ?? null,
    toAdd: now.session.toAdd,
  });
  const how = score?.how;
  return (
    <LiveSteps
      {...foot}
      advice={told && { ...told, ...(how ? { why: { href: how, label: W.how } } : {}) }}
    />
  );
}

/** The «+» and «Cambia» (W-117): the app's one add (`AddTile`, PAT-109) — as Today's and the
 * Library's: the search in place, each result the exercise's own closed box (`ShutBox`), his
 * most used first; only exercises. The chip «+» opens it and shuts it (`onClose`). */
export function GymAdd({
  catalog,
  label,
  onPick,
  onClose,
}: {
  catalog: readonly {
    id: string;
    name: string;
    aliases?: string[];
    uses?: number;
    entry: BoxEntry;
  }[];
  label: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const results = [...catalog]
    .sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0))
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.aliases ? { aliases: c.aliases } : {}),
      type: "exercise",
      node: <ShutBox entry={c.entry} />,
    }));
  return (
    <Group flow="live">
      <AddTile
        results={results}
        onPick={(r) => onPick(r.id)}
        onClose={onClose}
        words={{
          add: add.inPlace.title,
          search: label,
          name: add.inPlace.name,
          close: add.inPlace.close,
          none: add.inPlace.none,
        }}
      />
    </Group>
  );
}
