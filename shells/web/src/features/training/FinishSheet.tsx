"use client";
/**
 * «Finisci…» (gym mode): what the session holds before it ends — the sets
 * done, the exercises with no set (skipped at the end). The session ends
 * only from here; «Continua» goes back.
 */
import { useState } from "react";
import { F, Key, Say, Sheet, SheetInline, Group } from "@lifeos/kit";
import type { GymExercise } from "./Gym";
import { workDone } from "./gym-parts";

export function FinishSheet({
  exercises,
  toAdd,
  routine,
  onSaveRoutine,
  minutes,
  busy,
  onBack,
  onFinish,
}: {
  exercises: GymExercise[];
  /** Muscles under their weekly sets, with an exercise of the person's for each. */
  toAdd: string[];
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
  const untouched = exercises.filter((e) => e.done.length === 0);
  return (
    // drawn where it stands, inside the running screen: no portal
    <SheetInline value>
      <Sheet
        open
        title="Finire l’allenamento?"
        {...(minutes !== null ? { meta: F.num(minutes, "min") } : {})}
        onClose={onBack}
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
          {warm > 0 && (
            <>, più {F.plural(warm, "di riscaldamento", "di riscaldamento")}</>
          )}
          .
        </Say>
        {untouched.length > 0 && (
          <Say as="text">
            Senza serie, segnati come saltati: {untouched.map((e) => e.name).join(", ")}.
          </Say>
        )}
        {toAdd.length > 0 && (
          <Group holds="words">
            <Say as="text">Sotto le 10 serie a settimana:</Say>
            <Say as="help" list={toAdd} />
            <Say as="help">
              Se hai tempo, aggiungilo ora da «Poi», o mettilo nella routine.
            </Say>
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
      </Sheet>
    </SheetInline>
  );
}
