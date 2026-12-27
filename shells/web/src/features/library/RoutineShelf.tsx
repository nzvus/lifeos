"use client";
/**
 * «Schede» in the Library (PAT-43, PAT-11): the most used first, each its one box
 * (`RoutinePlanBox`). «+» makes one of the name typed and opens that same box, empty, its exercises
 * added in it (W-42, the user, 26 Dec: «Un'unica via di visualizzazione… semplicemente vuota») —
 * no window, no page.
 */
import { catalogType } from "@lifeos/core/kinds/catalog";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { pageVerbs } from "@/features/objects/present";
import { training } from "@/i18n/training";
import { daysGiven } from "./days-place";
import { RoutinePlanBox, type RoutineRow } from "./routine-box";
import { ShelfList } from "./ShelfList";
import { useShelf } from "./use-shelf";

const TYPE = catalogType("routine")!;
const w = training.routine;

export function RoutineShelf({
  routines,
  away = [],
  favs = [],
  server,
}: {
  routines: readonly RoutineRow[];
  away?: readonly string[];
  favs?: readonly string[];
  server: VerbServer;
}) {
  const { verbs, list, marked, box } = useShelf({
    type: TYPE,
    server,
    words: { add: w.newTitle, name: w.name },
    make: server.make?.routine,
    // «Unisci» was drawn on no scheda (26 Dec): its name, its bin
    verbs: pageVerbs(TYPE, [], false),
    away,
    favs,
  });
  return (
    <>
      <ShelfList
        label={w.list}
        sorts={TYPE.list.sort}
        {...list}
        rows={routines.map((r) => ({
          key: r.id,
          name: r.name,
          uses: r.uses,
          ...marked(r.id),
          // found by its exercises too
          also: r.exercises.map((x) => x.name).join(" "),
          node: (
            <RoutinePlanBox
              r={r}
              {...box(r)}
              {...(server.routine
                ? {
                    server: server.routine,
                    saved: verbs.saved,
                    refused: (why: string) => verbs.say(why),
                  }
                : {})}
              {...daysGiven(server, verbs)}
            />
          ),
        }))}
      />
      {verbs.sheet}
      {verbs.toast}
    </>
  );
}
