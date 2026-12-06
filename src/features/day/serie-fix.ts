"use client";
/**
 * A finished sessione's serie changed on the day (W-129 (23), his 6 Dec «modificare dei valori di
 * una sessione… quando l'ho finita… senza rifarla o cambiare i minutaggi»; PAT-13, ACT-13): a done
 * bar tapped on the cube's zoom lights that serie, and the gym's own tiles come under the cube —
 * reps (a pair: sx · dx, TR-13), load, RIR — each tap saved, its times kept. A tap again: back.
 * The same builders as the gym's lit serie (`stepTiles`, `usePairSteps`, `rirStep`): one rule for
 * a serie, live or done.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CubeData, CubeSteps } from "@lifeos/kit";
import type { SetInput } from "@/core/training/set-input";
import type { SeriePart } from "@/features/training/done-set";
import type { GymActions } from "@/features/training/gym-types";
import { stepTiles } from "@/features/training/gym-control";
import { asInput } from "@/features/training/gym-live";
import { footSteps } from "@/features/training/GymK";
import { rirStep, usePairSteps } from "@/features/training/gym-tiles";
import { training } from "@/i18n/training";

const W = training.gym;

/** The gym's own two: a serie's numbers, one side of a pair (ACT-13, TR-13). */
export type SerieActions = Pick<GymActions, "change" | "side">;

type Lit = { part: string; index: number };
/** The lit serie's numbers as he stepped them, before the page reads them back. */
type Typed = {
  key: string;
  reps?: number;
  dur?: number;
  kg?: number;
  rir?: number | null;
};

const round = (v: number) => Math.round(v * 100) / 100;

/** The cube's hands for a sessione he can change: a tap on a done bar, its ring, its tiles. */
export function useSerieFix(c: {
  cube: CubeData | null | undefined;
  serie: Record<string, SeriePart> | undefined;
  actions: SerieActions | undefined;
  failed: (error: string) => void;
}): { onSet?: (part: string, index: number) => void; mark?: Lit; steps?: CubeSteps } {
  const router = useRouter();
  const saved = () => router.refresh();
  const [lit, setLit] = useState<Lit | null>(null);
  const [typed, setTyped] = useState<Typed>({ key: "" });
  const part = lit ? c.serie?.[lit.part] : undefined;
  const d = lit ? part?.sets[lit.index] : undefined;
  const key = part && d ? part.entryId + ":" + d.position : "";
  const mine: Typed = typed.key === key ? typed : { key };
  const fixed = part && d ? { e: { entryId: part.entryId }, d } : null;
  const a = c.actions;
  const send = (input: SetInput) => {
    if (!a || !part || !d) return Promise.resolve(W.notSaved);
    return a.change(part.entryId, d.position, input).then((err) => {
      if (err) c.failed(err);
      else saved();
      return err;
    });
  };
  const perDb = d?.loadEntry === "per_dumbbell";
  const timed = !!d && d.durationS !== null && d.reps === null;
  const reps = mine.reps ?? d?.reps ?? null;
  const dur = mine.dur ?? d?.durationS ?? null;
  const kg = mine.kg ?? (d?.loadKg != null ? Number(d.loadKg) / (perDb ? 2 : 1) : null);
  // − / +: both numbers sent at each tap, so a tap never overwrites the one before it (ACT-13)
  const put = (k: "reps" | "dur" | "kg", v: number) => {
    const t: Typed = { ...mine, [k]: round(v) };
    setTyped(t);
    if (!d) return;
    const s = (n: number | undefined) => (n === undefined ? undefined : String(n));
    const sent = { reps: s(t.reps), loadKg: s(t.kg), durationS: s(t.dur) };
    void send(
      asInput(
        d,
        Object.fromEntries(Object.entries(sent).filter(([, n]) => n !== undefined)),
      ),
    );
  };
  const base = d
    ? stepTiles({ timed, reps, dur, kg, perDb, stepKg: part?.stepKg ?? 1, put })
    : [];
  // a pair: its count as two tiles, sx · dx, each side saved by itself (TR-13)
  const paired = usePairSteps({
    steps: base,
    fixed,
    save: (id, pos, side, n) =>
      a
        ? a.side(id, pos, side, n).then((ok) => (ok && saved(), ok))
        : Promise.resolve(false),
    failed: () => c.failed(W.notSaved),
  });
  if (!a || !c.serie || !c.cube) return {};
  const onSet = (p: string, i: number) => {
    const same = lit?.part === p && lit.index === i;
    // a serie to do (a dashed column) is not his to change here: only what was done
    setLit(same || !c.serie?.[p]?.sets[i] ? null : { part: p, index: i });
  };
  if (!lit || !fixed || !d) return { onSet };
  const shownRir = "rir" in mine ? (mine.rir ?? null) : d.rir;
  const rir = d.warmup
    ? []
    : [
        rirStep(
          fixed.e,
          { ...d, rir: shownRir },
          (_e, dd, input) => {
            setTyped({ ...mine, rir: input.rir === "" ? null : Number(input.rir) });
            return send(asInput(dd, { ...input }));
          },
          c.failed,
        ),
      ];
  return {
    onSet,
    mark: lit,
    steps: {
      label: W.row,
      hue: c.cube.parts.find((p) => p.key === lit.part)?.hue,
      steps: footSteps(paired, [], rir),
    },
  };
}
