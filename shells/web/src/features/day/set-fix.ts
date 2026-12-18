"use client";
/**
 * A finished session on the day, drawn as the gym draws it (W-129 (23); his 6 Dec «modificare dei
 * valori di una sessione… quando l'ho finita… senza rifarla o cambiare i minutaggi», and «riutilizzare
 * gli stessi elementi grafici… identici»; PAT-13, ACT-13): the exercises's chips, the gym's card, and
 * a done bar tapped lit with the gym's own tiles under it — reps (a pair: sx · dx, TR-13), load,
 * RIR — each tap saved, its times kept; a tap again: back. The gym's own builders (`liveChips`,
 * `gymCard`, `restPlan`, `stepTiles`, `usePairSteps`, `rirStep`): one look for a session, live or done.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CubeData, LiveGround } from "@lifeos/kit";
import type { SetInput } from "@lifeos/core/training/set-input";
import type { SetPart } from "@/features/training/done-set";
import type { GymActions } from "@/features/training/gym-types";
import { stepTiles } from "@/features/training/gym-control";
import { asInput } from "@/features/training/gym-live";
import { footSteps, gymCard } from "@/features/training/GymK";
import { restPlan } from "@/features/training/gym-k";
import { groundChips, readGround } from "@/features/training/ground";
import { rirStep, usePairSteps } from "@/features/training/gym-tiles";
import { loadKeys } from "@/features/training/present";
import { training } from "@/i18n/training";

const W = training.gym;

/** The gym's own two: a set's numbers, one side of a pair (ACT-13, TR-13). */
export type SetActions = Pick<GymActions, "change" | "side">;

/** The lit set's numbers as he stepped them, before the page reads them back. */
type Typed = {
  key: string;
  reps?: number;
  dur?: number;
  kg?: number;
  rir?: number | null;
};

const round = (v: number) => Math.round(v * 100) / 100;

/** A session's ground on the day: the gym's chips and card; done (`actions`), a lit set's
 * tiles too; in corso or just begun, read only (Q-435 (a)). */
export function useSessionGround(c: {
  cube: CubeData | null | undefined;
  serie: Record<string, SetPart> | undefined;
  pauses: { warmupRestS: number; transitionS: number } | undefined;
  title: string;
  actions: SetActions | undefined;
  failed: (error: string) => void;
}): LiveGround | null {
  const router = useRouter();
  const saved = () => router.refresh();
  // the exercise shown (its chip lit) and its set lit, by its place among its set
  const [at, setAt] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [typed, setTyped] = useState<Typed>({ key: "" });
  const parts = (c.cube?.parts ?? []).map((p) => c.serie?.[p.key]);
  const part = parts[at];
  const d = lit !== null ? part?.sets[lit] : undefined;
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
    ? stepTiles({ timed, reps, dur, kg, perDb, ...loadKeys(part ?? { stepKg: 1 }), put })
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
  const cube = c.cube;
  if (!cube || !c.pauses || !c.serie) return null;
  // not his to change here (a session in corso is the gym's): the same pieces, read only
  if (!a)
    return readGround({ cube, serie: c.serie, pauses: c.pauses }, c.title, at, setAt);
  if (parts.length === 0 || parts.some((p) => !p)) return null;
  const all = parts as SetPart[];
  const x = all[Math.min(at, all.length - 1)]!;
  const shownRir = d && ("rir" in mine ? (mine.rir ?? null) : d.rir);
  const rir =
    fixed && d && !d.warmup
      ? [
          rirStep(
            fixed.e,
            { ...d, rir: shownRir ?? null },
            (_e, dd, input) => {
              setTyped({ ...mine, rir: input.rir === "" ? null : Number(input.rir) });
              return send(asInput(dd, { ...input }));
            },
            c.failed,
          ),
        ]
      : [];
  return {
    chips: groundChips(cube, all, at, (i) => {
      setAt(i);
      setLit(null);
    }),
    card: gymCard({
      cube,
      at,
      x,
      exercises: all,
      title: c.title,
      lit: lit ?? -1,
      rest: restPlan({ done: x.sets }, x.restS, c.pauses, undefined),
      // a done bar lights, tapped again it goes back; one to do is not his to change here
      onPick: (i) => setLit(lit === i || !x.sets[i] ? null : i),
    }),
    ...(fixed
      ? {
          steps: {
            label: W.row,
            hue: cube.parts[at]?.hue,
            steps: footSteps(paired, [], rir),
          },
        }
      : {}),
  };
}
