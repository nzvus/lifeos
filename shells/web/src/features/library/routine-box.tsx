"use client";
/**
 * A routine's box in the Library (PAT-30 level 1; W-129 (24), his 7 Dec: «Uniformare le
 * visualizzazioni delle voci delle sessioni e esercizi nell elenco… Andrebbe tutto conformato sia
 * nella sessione live, sia nella timeline, sia nell elenco»): shut, its row; open, its days first
 * under the title (`ThingDays`, W-219), then one session as the gym draws it (`useReadGround`: the
 * exercises's chips, the card), with its score: its last at first, else «la prossima»; the one of
 * the day opened when one is. Read on open (W-10). Then its exercises (W-42), added, moved, taken
 * off, always in view.
 */
import { useCallback, useState, type ReactNode } from "react";
import { F, PlanBox, SHUT_ROW, type BoxEntry } from "@lifeos/kit";
import { useLater } from "@/features/later";
import { planBox } from "@/features/box/plan";
import type { Answer, RoutineView } from "@/features/objects/use-object-verbs";
import { usePickedView } from "./picked-view";
import { RoutineExercises, type RoutineServer } from "./RoutineExercises";
import { drawnOf, type DaysServer } from "./thing-day";
import type { ThingDaysProps } from "./ThingDays";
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

/** The days and what a day draws, asked for once the list is drawn (W-237). */
const loadDays = () => import("./ThingDays");

export function RoutinePlanBox({
  r,
  server,
  saved,
  refused,
  days,
  told,
  mark,
  startOpen,
  ...place
}: ShelfBox & {
  r: RoutineRow;
  /** Its reads and its writes; none: shown only. */
  server?: RoutineServer;
  saved?: (answer: Promise<Answer>) => Promise<string | null>;
  refused?: (why: string) => void;
  /** Its days, and the toast of their keys; none: not drawn. */
  days?: DaysServer;
  told?: ThingDaysProps["told"];
}) {
  const empty = r.exercises.length === 0;
  // nothing done and nothing to do: no session's place waits (PRD-22)
  const nothing = empty && !r.done;
  // opened with nothing, it is being filled: «la prossima» comes when it is next opened, never above
  // the list while he adds to it (it pushed the add off the phone's screen)
  const [filling, setFilling] = useState(false);
  const bare = nothing || filling;
  // a day written: what the box draws of it is read again
  const [wrote, setWrote] = useState(0);
  const { open, setOpen, pick, view } = usePickedView<RoutineView>(
    server && !bare ? (sessionId) => server.view(r.id, sessionId) : undefined,
    // «la prossima» asks its exercises: another, moved or off, and it is read again
    { keep: true, stamp: r.exercises.map((x) => x.exerciseId).join() + "|" + wrote },
  );
  const ground = useReadGround(view?.ground, r.name);
  if (open && nothing && !filling) setFilling(true);
  const onOpened = useCallback(
    (o: boolean) => {
      setOpen(o);
      if (o) return;
      setFilling(false);
      // opened again it has no day opened
      pick(null);
    },
    [setOpen],
  );
  const late = useLater(loadDays, { wanted: !!days && !bare, now: open });
  const time =
    !days || !told || bare
      ? undefined
      : late
        ? (waiting: ReactNode) => (
            <late.ThingDays
              id={r.id}
              title={r.name}
              empty={empty}
              server={days}
              told={told}
              onRead={(d) => {
                const of = d && drawnOf(d.read, d);
                pick(of === "next" ? NEXT : (of?.use ?? null));
              }}
              onWrote={() => setWrote((n) => n + 1)}
              waiting={waiting}
            />
          )
        : null;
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
      {...(time !== undefined ? { time } : {})}
      {...planBox("routine", {
        instruments:
          bare || !server
            ? []
            : view
              ? ground
                ? [
                    {
                      slot: "exercises",
                      key: "ground:" + view.on,
                      kind: "routine",
                      ground,
                    },
                  ]
                : []
              : // still read: its place waits (W-251)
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
              // nothing to choose between: its days say the sessions
              parts: training.routine.exercises,
              panel: () => (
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
