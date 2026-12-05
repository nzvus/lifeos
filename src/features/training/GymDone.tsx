"use client";
/**
 * The sessione over (PAT-63, TR-07): its own box, open — the cube with the serie done, what came
 * before it (ATT-144), the voto's lowest criterion or what to add (Q-121 (a), TR-34) — and
 * «Riprendi» at the foot. Round K drew only the live screen; this keeps the box. Split from
 * Gym.tsx.
 */
import type { ReactNode } from "react";
import {
  ActionRow,
  ClockKey,
  F,
  LiveFoot,
  LiveStrip,
  PlanBox,
  type BoxEntry,
  type CubeData,
  type Fact,
  type PlanAction,
} from "@lifeos/kit";
import { at as under, planBox } from "@/features/box/plan";
import { training } from "@/i18n/training";
import { lowestAdvice } from "./gym-control";

const W = training.gym;

export function GymDone({
  entry,
  before,
  toAdd,
  minutes,
  count,
  cube,
  start,
  mark,
  onPick,
  onSet,
  error,
  main,
  verbs,
  children,
}: {
  entry: BoxEntry;
  before: Fact[];
  toAdd: string[];
  minutes: number | null;
  count: string;
  cube: CubeData;
  /** The esercizio the cube opens on, and its serie ringed. */
  start: string | null;
  mark: { part: string; index: number } | null;
  onPick: (key: string) => void;
  onSet: (part: string, i: number) => void;
  error: string | null;
  main: Parameters<typeof ClockKey>[0];
  verbs: PlanAction[];
  /** The confirm and the toast. */
  children: ReactNode;
}) {
  const { how, ...score } = entry.score ?? {};
  const advice = entry.score
    ? lowestAdvice(entry.score.parts, toAdd)
    : toAdd[0]
      ? { title: W.adviceAdd, text: toAdd[0] }
      : null;
  return (
    <main className="k-page">
      <section className="k-section g2" aria-label={W.place}>
        <LiveStrip
          label={W.session}
          count={{ label: W.count, shown: count }}
          parts={[]}
        />
        <PlanBox
          entry={{
            ...entry,
            ...(entry.score ? { score: score as typeof entry.score } : {}),
            ...(minutes !== null ? { value: F.num(minutes, "min") } : {}),
          }}
          startOpen
          rail={false}
          {...planBox("session", {
            instruments: under("exercises", [
              {
                key: "cube",
                cube,
                ...(start ? { start } : {}),
                ...(mark ? { mark } : {}),
                onPick: (k: string | null) => k !== null && onPick(k),
                onSet,
              },
            ]),
            // what came before the session (ATT-144)
            ...(before.length > 0 ? { facts: under("now", before) } : {}),
            bands: [
              ...(error
                ? under("note", [{ key: "error", note: { text: error, doubt: true } }])
                : []),
              ...(advice
                ? under("note", [
                    {
                      key: "advice",
                      note: {
                        ...advice,
                        ...(how ? { why: { href: how, label: W.how } } : {}),
                      },
                    },
                  ])
                : []),
            ],
          })}
          factsLabel={W.row}
        />
      </section>
      <LiveFoot label={W.row} fam={entry.fam} steps={[]} stepsLabel="">
        <ClockKey {...main} share={1} />
        <ActionRow actions={verbs} />
      </LiveFoot>
      {children}
    </main>
  );
}
