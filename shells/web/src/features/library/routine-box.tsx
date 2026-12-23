"use client";
/**
 * A routine's box in the Library (PAT-30 level 1; W-129 (24), his 7 Dec: «Uniformare le
 * visualizzazioni delle voci delle sessioni e esercizi nell elenco… Andrebbe tutto conformato sia
 * nella sessione live, sia nella timeline, sia nell elenco»): shut, its row; open, the row of its
 * sessions — one picked, its last at first, as an exercise's — and that session as the gym draws
 * it (`useReadGround`: the exercises's chips, the card), with its score. Read on open (W-10).
 */
import { F, PlanBox, SHUT_ROW, type BoxEntry } from "@lifeos/kit";
import { planBox } from "@/features/box/plan";
import type { RoutineView } from "@/features/objects/use-object-verbs";
import { usePickedView } from "./picked-view";
import { NEXT } from "@/features/training/routine-next";
import { useReadGround } from "@/features/training/ground";
import { training } from "@/i18n/training";

export function RoutinePlanBox({
  entry,
  exercises,
  onOpen,
}: {
  entry: BoxEntry;
  /** Its exercises by name: what it opens to before a session is read, or with none. */
  exercises: readonly string[];
  /** Its sessions and the picked one's ground, read when it opens or one is picked. */
  onOpen?: (sessionId?: string) => Promise<RoutineView | null>;
}) {
  const { open, setOpen, pick, view } = usePickedView<RoutineView>(onOpen, {
    keep: true,
  });
  const ground = useReadGround(view?.ground, entry.title);
  const { value, ...head } = entry;
  const shown: BoxEntry = open
    ? { ...head, ...(view?.voto ? { score: view.voto } : {}) }
    : { ...head, ...(value ? { value } : {}) };
  return (
    <PlanBox
      {...SHUT_ROW}
      scoreList
      entry={shown}
      onOpened={setOpen}
      {...planBox("routine", {
        // its exercises by name only while no session draws them as chips (rule 03)
        doors:
          ground || (onOpen && !view) ? {} : { exercises: { words: [...exercises] } },
        instruments: view
          ? [
              {
                slot: "uses",
                key: "sessions",
                pick: {
                  items: [
                    // what it will ask next time, every set still to do (Q-435 (a))
                    { key: NEXT, label: training.routine.next },
                    ...view.sessions.map((s) => ({
                      key: s.id,
                      label: F.DayShort(s.day),
                    })),
                  ],
                  on: view.on,
                  onPick: pick,
                  label: training.exercise.box.halves.sessions,
                },
              },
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
          : onOpen
            ? // still read: its sessions and its ground come together, their place waits (W-251)
              [{ slot: "exercises", key: "ground:wait", kind: "routine", ground: null }]
            : [],
      })}
    />
  );
}
