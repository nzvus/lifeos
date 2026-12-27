"use client";
/**
 * «Finisci…» (gym mode): what the session holds before it ends, every fact a tile (VIS-111) — what
 * was done, the scheda when today differs from it, the exercises with no set (skipped at the end),
 * the week. The session ends only from here; «Continua» goes back.
 */
import { useState } from "react";
import {
  BandRows,
  BlockHead,
  F,
  FactRow,
  Group,
  Key,
  LiveChips,
  ScreenAsk,
  useNext,
  type CubeData,
  type GlyphOf,
} from "@lifeos/kit";
import { EXERCISE_FIELDS, training } from "@/i18n/training";
import type { GymExercise } from "./Gym";
import { liveChips, weekRow } from "./gym-k";
import { workDone } from "./gym-parts";

const W = training.gym;

/** An exercise's own drawing, as the Elenco's (`Library`). */
const EXERCISE: GlyphOf = { fam: "train", kind: "exercise" };
const fact = (key: string, label: string, n: number, glyph: GlyphOf) => ({
  key,
  label,
  shown: F.n(n),
  drawn: { glyph, fam: "train" },
});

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
  const [saving, setSaving] = useState(false);
  const name = routine?.name ?? saved;
  const work = exercises.reduce((n, e) => n + workDone(e), 0);
  const warm = exercises.reduce((n, e) => n + e.done.filter((d) => d.warmup).length, 0);
  // the gym's own chips, left out as they will be; their names, not their symbols: they are read
  const untouched = liveChips(cube, exercises)
    .filter((_, i) => exercises[i]?.done.length === 0)
    .map(({ symbol: _symbol, ...c }) => ({ ...c, off: true }));
  const under = week.filter((g) => g.sets < g.band[0]);
  // two rows, then «+N»: it opens under them and the sheet grows upwards (W-207 (2), VIS-110)
  const add = useNext(under.length, 2, 10, true);
  return (
    <ScreenAsk
      label="Finire l’allenamento"
      back="Torna all’allenamento"
      title={W.finishAsk}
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
      <Group>
        <FactRow
          label={W.session}
          facts={[
            fact("sets", W.sets, work, { icon: "stack-2" }),
            fact("exercises", W.exercises, exercises.length - untouched.length, EXERCISE),
            ...(warm > 0 ? [fact("warmups", W.warmups, warm, { icon: "flame" })] : []),
          ]}
        />
        {/* nothing done: nothing of today to write into it */}
        {name && untouched.length < exercises.length && (
          <BlockHead
            icon={{ fam: "train" }}
            name={name}
            more={
              <Key
                rank="act"
                label={(saved ? W.savedInto : W.saveInto)(name)}
                busy={saving}
                off={saved !== null}
                onPress={async () => {
                  setSaving(true);
                  if (await onSaveRoutine()) setSaved(name);
                  setSaving(false);
                }}
              >
                {saved ? W.savedShort : W.saveShort}
              </Key>
            }
          />
        )}
        {untouched.length > 0 && (
          <>
            <BlockHead icon={EXERCISE} name={W.leftOut} unit={String(untouched.length)} />
            <LiveChips label={W.leftOut} chips={untouched} lit={null} pick={onPick} />
          </>
        )}
        {under.length > 0 && (
          <>
            <BlockHead
              icon={{ icon: "target" }}
              name={EXERCISE_FIELDS.muscleGroups}
              unit={W.weekBand(under[0]!.band)}
              about="chart:week"
              more={add.more}
            />
            <BandRows rows={under.slice(0, add.shown).map((g) => weekRow(g))} />
          </>
        )}
      </Group>
    </ScreenAsk>
  );
}
