"use client";
/**
 * A routine's box in the Library (PAT-30 level 1; W-129 (24), his 7 Dec: «Uniformare le
 * visualizzazioni delle voci delle sessioni e esercizi nell elenco… Andrebbe tutto conformato sia
 * nella sessione live, sia nella timeline, sia nell elenco»): shut, its row; open, the row of its
 * sessions — one picked, its last at first, as an exercise's — and that session as the gym draws
 * it (`useReadGround`: the exercises's chips, the card), with its score. Read on open (W-10). Then
 * the pasto's two halves, «Sessioni» | «Esercizi» (W-42): its sessions, each the door to its own page;
 * its exercises added, moved, taken off. It opens on «Esercizi», one with no exercise as any other.
 */
import { useCallback, useState } from "react";
import { F, FactRow, InfoTile, PlanBox, Say, SHUT_ROW, type BoxEntry } from "@lifeos/kit";
import { planBox } from "@/features/box/plan";
import type { Answer, RoutineView } from "@/features/objects/use-object-verbs";
import { usePickedView } from "./picked-view";
import { RoutineExercises, type RoutineServer } from "./RoutineExercises";
import type { ShelfBox } from "./use-shelf";
import { NEXT } from "@/features/training/routine-next";
import { useReadGround } from "@/features/training/ground";
import { training } from "@/i18n/training";

export type RoutineRow = {
  id: string;
  name: string;
  /** Its sessions in the list's window; `done`: ever. */
  uses: number;
  done: boolean;
  exercises: readonly { exerciseId: string; name: string }[];
};

const W = training.routine;

/** «Sessioni»: each one done, the door to its page; the row above only picks the one drawn. */
function SessionsHalf({ sessions }: { sessions: RoutineView["sessions"] | undefined }) {
  if (!sessions) return <Say as="waiting" />;
  if (!sessions.length) return <InfoTile text={W.box.none} />;
  return (
    <FactRow
      label={W.box.sessions}
      facts={sessions.map((s) => ({
        key: s.id,
        label: F.Day(s.day).split(" ")[0]!,
        shown: F.date(s.day),
        href: "/corpo/sessione/" + s.id,
      }))}
    />
  );
}

export function RoutinePlanBox({
  r,
  server,
  saved,
  refused,
  mark,
  startOpen,
  ...place
}: ShelfBox & {
  r: RoutineRow;
  /** Its reads and its writes; none: shown only. */
  server?: RoutineServer;
  saved?: (answer: Promise<Answer>) => Promise<string | null>;
  refused?: (why: string) => void;
}) {
  const empty = r.exercises.length === 0;
  // nothing done and nothing to do: no session's place waits (PRD-22)
  const nothing = empty && !r.done;
  // opened with nothing, it is being filled: «la prossima» comes when it is next opened, never above
  // the list while he adds to it (it pushed the add off the phone's screen)
  const [filling, setFilling] = useState(false);
  const bare = nothing || filling;
  const { open, setOpen, pick, view } = usePickedView<RoutineView>(
    server && !bare ? (sessionId) => server.view(r.id, sessionId) : undefined,
    // «la prossima» asks its exercises: another, moved or off, and it is read again
    { keep: true, stamp: r.exercises.map((x) => x.exerciseId).join() },
  );
  const ground = useReadGround(view?.ground, r.name);
  if (open && nothing && !filling) setFilling(true);
  const onOpened = useCallback(
    (o: boolean) => {
      setOpen(o);
      if (!o) setFilling(false);
    },
    [setOpen],
  );
  const sessions = [
    // what it will ask next time, every set still to do (Q-435 (a))
    ...(empty ? [] : [{ key: NEXT, label: W.next }]),
    ...(view?.sessions ?? []).map((s) => ({ key: s.id, label: F.DayShort(s.day) })),
  ];
  const entry: BoxEntry = {
    fam: "train",
    of: { kind: "session" },
    title: r.name,
    ...mark,
    // the uses as the value, as an exercise's and a food's (his §346: no loose «n volte in 90
    // giorni»)
    ...(open
      ? view?.voto
        ? { score: view.voto }
        : {}
      : { value: F.plural(r.uses, "volta", "volte") }),
  };
  return (
    <PlanBox
      {...SHUT_ROW}
      {...place}
      {...(startOpen ? { startOpen } : {})}
      scoreList
      entry={entry}
      onOpened={onOpened}
      // open on its exercises, as the empty one: one way to see a scheda (W-42)
      openParts={open}
      {...planBox("routine", {
        instruments:
          bare || !server
            ? []
            : view
              ? [
                  ...(sessions.length
                    ? [
                        {
                          slot: "uses",
                          key: "sessions",
                          pick: {
                            items: sessions,
                            on: view.on,
                            onPick: pick,
                            label: W.box.sessions,
                          },
                        },
                      ]
                    : []),
                  ...(ground
                    ? [
                        {
                          slot: "exercises",
                          key: "ground:" + view.on,
                          kind: "routine",
                          ground,
                        },
                      ]
                    : []),
                ]
              : // still read: its sessions and its ground come together, their place waits (W-251)
                [
                  {
                    slot: "exercises",
                    key: "ground:wait",
                    kind: "routine",
                    ground: null,
                  },
                ],
      })}
      {...(server && saved && refused
        ? {
            halves: {
              made: W.box.sessions,
              parts: W.exercises,
              first: "sessions",
              panel: (picked: string | null) =>
                picked ? (
                  <SessionsHalf sessions={bare ? [] : view?.sessions} />
                ) : (
                  <RoutineExercises
                    id={r.id}
                    exercises={r.exercises}
                    server={server}
                    saved={saved}
                    refused={refused}
                  />
                ),
            },
          }
        : {})}
    />
  );
}
