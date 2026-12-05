"use client";
/**
 * The live gym's round K (PAT-63; his W-111…W-113, photos `LIFEOS/review/2026-12-05/study/FK1`,
 * `FK2`, `FK4`): the head, the card with its two views, the foot's tiles — composed from the kit,
 * read from the live cube. Gym.tsx keeps the clock and the taps; split from it.
 */
import { Fragment } from "react";
import {
  BandRows,
  BlockHead,
  F,
  Find,
  LiveHead,
  LiveKeys,
  LiveSerie,
  LiveStrip,
  LiveViews,
  PairTiles,
  StackCells,
  Trend,
  type BoxEntry,
  type CubeData,
  type DockStepTile,
  type FindItem,
  type LivePart,
  type LiveStep,
} from "@lifeos/kit";
import { training } from "@/i18n/training";
import { trendData } from "./exercise-trend";
import { serieBars, sessionView } from "./gym-k";
import type { GymExercise } from "./gym-types";

const W = training.gym;

/** The head (W-116): the scheda's name alone, the row's voto tile, a segment per esercizio, the
 * save that finishes. «n di N» gone: the segments say how far. */
export function GymHead({
  entry,
  parts,
  note,
  onFinish,
}: {
  entry: BoxEntry;
  parts: LivePart[];
  note: { hue?: string; name: string; left: string } | null;
  onFinish: () => void;
}) {
  const { how: _how, ...score } = entry.score ?? {};
  return (
    <LiveHead
      name={entry.title}
      score={entry.score ? (score as typeof entry.score) : undefined}
      votoLabel={W.votoOpen}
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

/** The card: the lit esercizio's serie, the legend and its time chart; a tap, the sessione. */
export function GymCard({
  cube,
  at,
  x,
  exercises,
  title,
  lit,
  rest,
  onPick,
}: {
  cube: CubeData;
  at: number;
  x: GymExercise | undefined;
  exercises: readonly GymExercise[];
  title: string;
  lit: number;
  rest: { work: number; warm: number };
  onPick: (i: number) => void;
}) {
  const p = cube.parts[at];
  const view = sessionView(cube);
  const trend = x?.trend ? trendData(x.trend, { fam: "train", ...x.of }) : null;
  return (
    <LiveViews
      hue={p?.hue}
      label={W.nextView}
      views={[
        <Fragment key="serie">
          {p && (
            <LiveSerie
              label={W.bars}
              bars={serieBars(p, rest)}
              lit={lit}
              onPick={onPick}
            />
          )}
          <LiveKeys
            done={cube.words.done}
            plan={cube.words.plan}
            last={cube.words.last}
          />
          {trend && (
            <Trend
              d={{
                ...trend,
                // a line with no value draws nothing: no key for it (rule 03)
                lines: trend.lines.filter((l) => l.values.some((v) => v !== null)),
                windows: [30, 90],
              }}
            />
          )}
        </Fragment>,
        <Fragment key="sessione">
          <BlockHead
            icon={{ icon: "chart-donut" }}
            name={W.sessions(title)}
            unit={W.tonLast(F.n(view.before, 1))}
          />
          <StackCells label={W.sessions(title)} cols={view.cols} />
          <BlockHead icon={{ icon: "target" }} name={W.week} unit={W.weekUnit} />
          <BandRows rows={view.rows} />
          <BlockHead icon={{ icon: "barbell" }} name={W.today} unit={W.todayUnit} />
          <PairTiles
            tiles={view.tiles.map((t, i) => ({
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
            }))}
          />
        </Fragment>,
      ]}
    />
  );
}

const ICON: Record<string, string> = {
  reps: "refresh",
  dur: "clock",
  kg: "barbell",
  rest: "clock",
  setup: "body-scan",
};
/** Each tile's «cos'è» (i18n/about.ts, PAT-112): the tile says only its icon and number (W-115). */
const ABOUT: Record<string, string> = {
  reps: "serie:reps",
  kg: "serie:load",
  rest: "field:session_exercise.restS",
  setup: "field:exercise.setupS",
};

/** The foot's tiles (W-111, W-115): the serie's numbers on the muscle's ground, then the times
 * on the tile's; each its icon faint behind its number, no word — a tap says what it is. */
export function footSteps(
  serie: readonly DockStepTile[],
  times: readonly DockStepTile[],
  /** What is asked (RIR, how he feels): already with its icon and «cos'è» (W-116). */
  asked: readonly LiveStep[] = [],
): LiveStep[] {
  return [
    ...serie.map((t) => ({
      ...t,
      shown: t.shown.replace(/\s(kg|s)$/, ""),
      icon: ICON[t.key] ?? "refresh",
      part: true,
    })),
    ...times.map((t) => ({ ...t, icon: ICON[t.key] ?? "clock" })),
  ]
    .map((t): LiveStep => {
      const about = ABOUT[t.key];
      return about ? { ...t, about } : t;
    })
    .concat(asked);
}

/** The «+» and «Cambia» search (W-116 (7)): the app's one in-place search window (PAT-41,
 * `.k-findwin`, as «Aggiungi un ingrediente»), only esercizi, his most used first. */
export function GymFind({
  catalog,
  label,
  onPick,
}: {
  catalog: readonly FindItem[];
  label: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="k-findwin">
      <Find
        items={catalog}
        label={label}
        hour={new Date().getHours()}
        autoFocus
        onPick={(c) => onPick(c.id)}
      />
    </div>
  );
}
