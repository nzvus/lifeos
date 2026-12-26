"use client";
/**
 * A routine's «Esercizi» in its Library box (W-42), the pasto's own table (`IngredientTable`,
 * PAT-103): the add tile at the head, which turns into its search in place (PAT-109, VIS-110), then
 * a line an exercise in the session's order — its name, its place («1°») typed to move it, the door
 * to its own box. Swiped left it is taken off. Each change is saved alone, with «Annulla» (PAT-21).
 */
import { useEffect, useState } from "react";
import { AddTile, IngredientTable, ShutBox, type BoxEntry } from "@lifeos/kit";
import { disusedChips, disusedFilter } from "@lifeos/core/catalog/disused";
import type { Answer, VerbServer } from "@/features/objects/use-object-verbs";
import { add } from "@/i18n/add";
import { common } from "@/i18n/common";
import { training } from "@/i18n/training";

const W = training.routine.box;
const EXERCISES = "/corpo/elenco";

/** An exercise the add offers: its closed row, his most trained first. */
export type RoutineOffer = {
  id: string;
  name: string;
  aliases: string[];
  disused?: true;
  entry: BoxEntry;
};

export type RoutineServer = NonNullable<VerbServer["routine"]>;

export function RoutineExercises({
  id,
  exercises,
  server,
  saved,
  refused,
}: {
  id: string;
  exercises: readonly { exerciseId: string; name: string }[];
  server: RoutineServer;
  /** «Salvato · Annulla» after a change; a refusal in his words, or null. */
  saved: (answer: Promise<Answer>) => Promise<string | null>;
  /** Says a refusal no field shows (one added, one swiped off). */
  refused: (why: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const change = (exerciseId: string, to: number | "end" | null) =>
    saved(server.exercise(id, exerciseId, to));
  const tell = (answer: Promise<string | null>) =>
    void answer.then((why) => why && refused(why));
  return (
    <IngredientTable
      rows={exercises.map((x, i) => ({
        key: x.exerciseId,
        name: x.name,
        amount: i + 1 + "°",
        value: i + 1,
        unit: "",
        editable: true,
        href: EXERCISES + "?apri=" + x.exerciseId,
      }))}
      words={{ add: W.add, edit: W.place, remove: W.off, open: W.open }}
      onAdd={() => setAdding((a) => !a)}
      finding={
        adding && (
          <ExerciseAdd
            read={server.offers}
            not={new Set(exercises.map((x) => x.exerciseId))}
            onPick={(x) => {
              setAdding(false);
              tell(change(x, "end"));
            }}
            onClose={() => setAdding(false)}
          />
        )
      }
      // a place is a whole number, the last one at most
      onSet={(x, v) => change(x, Math.min(exercises.length, Math.max(1, Math.round(v))))}
      onRemove={(x) => tell(change(x, null))}
    />
  );
}

/** The search the add tile opens: his exercises, read then (W-10), without the ones in it. */
function ExerciseAdd({
  read,
  not,
  onPick,
  onClose,
}: {
  read: RoutineServer["offers"];
  not: ReadonlySet<string>;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [got, setGot] = useState<readonly RoutineOffer[] | null>(null);
  useEffect(() => {
    let on = true;
    void read().then((r) => on && setGot(r));
    return () => {
      on = false;
    };
  }, [read]);
  const offers = (got ?? []).filter((x) => !not.has(x.id));
  return (
    <AddTile
      results={offers.map((x) => ({
        id: x.id,
        name: x.name,
        aliases: x.aliases,
        type: "exercise",
        ...disusedChips(x),
        node: <ShutBox entry={x.entry} />,
      }))}
      filters={disusedFilter(offers, common.list.disused)}
      busy={got === null}
      onPick={(r) => onPick(r.id)}
      onClose={onClose}
      // a new exercise is made in the Library's exercises, as a new food in its foods
      makeHref={EXERCISES}
      words={{
        add: training.exercise.make.add,
        search: training.routine.find,
        name: training.exercise.make.add,
        close: add.inPlace.close,
        none: add.inPlace.none,
      }}
    />
  );
}
