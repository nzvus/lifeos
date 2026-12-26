"use client";
/**
 * «Finisci…» (gym mode): what the session holds before it ends — the sets
 * done, the exercises with no set (skipped at the end). The session ends
 * only from here; «Continua» goes back.
 */
import { useState } from "react";
import {
  BandRows,
  BlockHead,
  F,
  Group,
  Key,
  LiveChips,
  Say,
  ScreenAsk,
  useNext,
  type CubeData,
} from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { GymExercise } from "./Gym";
import { liveChips, weekRow } from "./gym-k";
import { workDone } from "./gym-parts";

const W = training.gym;

export function FinishSheet({
  exercises,
  cube,
  week,
  onPick,
  routine,
  onSaveRoutine,
  minutes,
  busy,
  onBack,
  onFinish,
}: {
  exercises: GymExercise[];
  cube: CubeData;
  /** Each muscle of the week, the least trained first (`weekGroups`). */
  week: CubeData["groups"];
  /** Back to an exercise with no set, by its chip's key. */
  onPick: (key: string) => void;
  routine: { name: string } | null;
  onSaveRoutine: () => Promise<boolean>;
  minutes: number | null;
  busy: boolean;
  onBack: () => void;
  onFinish: () => void;
}) {
  // The routine saved into, kept after the page reloads (it no longer differs then).
  const [saved, setSaved] = useState<string | null>(null);
  const work = exercises.reduce((n, e) => n + workDone(e), 0);
  const warm = exercises.reduce((n, e) => n + e.done.filter((d) => d.warmup).length, 0);
  // the gym's own chips, left out as they will be; their names, not their symbols: they are read
  const untouched = liveChips(cube, exercises)
    .filter((_, i) => exercises[i]?.done.length === 0)
    .map(({ symbol: _symbol, ...c }) => ({ ...c, off: true }));
  const under = week.filter((g) => g.sets < g.band[0]);
  // two rows: «Salva nella routine» stays in view under them (W-207 (2))
  const add = useNext(under.length, 2, 10, true);
  return (
    <ScreenAsk
      label="Finire l’allenamento"
      back="Torna all’allenamento"
      title="Finire l’allenamento?"
      {...(minutes !== null ? { meta: F.num(minutes, "min") } : {})}
      onBack={onBack}
      foot={
        <>
          <Key wide onPress={onBack}>
            Continua
          </Key>
          <Key rank="main" wide busy={busy} onPress={onFinish}>
            Finisci
          </Key>
        </>
      }
    >
      <Say as="text">
        {F.plural(work, "serie fatta", "serie fatte")} in{" "}
        {F.plural(exercises.length - untouched.length, "esercizio", "esercizi")}
        {warm > 0 && <>, più {F.plural(warm, "di riscaldamento", "di riscaldamento")}</>}.
      </Say>
      {untouched.length > 0 && (
        <Group>
          <BlockHead icon={{ icon: "barbell" }} name="Senza serie" unit="saltati" />
          <LiveChips
            label="Senza serie, segnati come saltati"
            chips={untouched}
            lit={null}
            pick={onPick}
          />
        </Group>
      )}
      {under.length > 0 && (
        <Group>
          <BlockHead
            icon={{ icon: "target" }}
            name={W.week}
            unit={W.weekUnit}
            about="chart:week"
            more={add.more}
          />
          <BandRows rows={under.slice(0, add.shown).map((g) => weekRow(g))} />
        </Group>
      )}
      {(routine || saved) && (
        <Group holds="words">
          <Say as="text">
            Oggi esercizi o ordine diversi da «{routine?.name ?? saved}».
          </Say>
          {saved ? (
            <Say as="help" now="status">
              Salvati in «{saved}».
            </Say>
          ) : (
            <Key
              onPress={async () => {
                if (routine && (await onSaveRoutine())) setSaved(routine.name);
              }}
            >
              Salva nella routine
            </Key>
          )}
        </Group>
      )}
      <Say as="help">Potrai riprenderlo dopo, dalla sessione.</Say>
    </ScreenAsk>
  );
}
