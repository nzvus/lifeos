"use client";
/**
 * A finished session on the day, drawn as the gym draws it (W-129 (23); his 6 Dec «modificare dei
 * valori di una sessione… quando l'ho finita… senza rifarla o cambiare i minutaggi», and «riutilizzare
 * gli stessi elementi grafici… identici»; PAT-13, ACT-13): the exercises's chips, the gym's card, and
 * a done bar tapped lit with the gym's own tiles under it — reps (a pair: sx · dx, TR-13), load,
 * RIR — each tap saved, its times kept; a tap again: back. The gym's own builders (`liveChips`,
 * `gymCard`, `restPlan`, `stepTiles`, `usePairSteps`, `rirStep`): one look for a session, live or done.
 * A script of its own (W-237): only `session-ground.ts` asks for it, after the page is drawn.
 */
import { memo, useLayoutEffect, useState } from "react";
import type { CubeData, LiveGround } from "@lifeos/kit";
import type { SetPart } from "@/features/training/done-set";
import type { GymActions } from "@/features/training/gym-types";
import { stepTiles } from "@/features/training/gym-control";
import { changed, doneKey } from "@/features/training/gym-live";
import { footSteps, gymCard } from "@/features/training/GymK";
import { restPlan } from "@/features/training/gym-k";
import { ordered } from "@/features/training/gym-order";
import { groundChips, readGround } from "@/features/training/ground";
import { rirStep, sentAgain, usePairSteps } from "@/features/training/gym-tiles";
import { loadKeys } from "@/features/training/present";
import { useShown } from "@/features/training/use-shown";
import { repeat } from "@/i18n/repeat";
import { training } from "@/i18n/training";
import { useAgain } from "./again";

const W = training.gym;

/** The gym's own two: a set's numbers, one side of a pair (ACT-13, TR-13). */
export type SetActions = Pick<GymActions, "change" | "side">;

type Num = "reps" | "dur" | "kg" | "rir";

const round = (v: number) => Math.round(v * 100) / 100;

export type Session = {
  cube: CubeData | null | undefined;
  serie: Record<string, SetPart> | undefined;
  pauses: { warmupRestS: number; transitionS: number } | undefined;
  title: string;
  actions: SetActions | undefined;
  failed: (error: string) => void;
};

/** A session's ground on the day: the gym's chips and card; done (`actions`), a lit set's
 * tiles too; in corso or just begun, read only (Q-435 (a)). */
export function useSessionGround(c: Session): LiveGround | null {
  const saved = useAgain();
  // the exercise shown (its chip lit) and its set lit, by its place among its set
  const [at, setAt] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  // the numbers as he stepped them, before the page reads them back; no answer came: they stay
  const [by, show, , unsure] = useShown<number | null>(repeat.unanswered);
  const parts = (c.cube?.parts ?? []).map((p) => c.serie?.[p.key]);
  const part = parts[at];
  const d = lit !== null ? part?.sets[lit] : undefined;
  const keyOf = (k: Num) => (part && d ? doneKey(part.entryId, d) + ":" + k : "");
  const fixed = part && d ? { e: { entryId: part.entryId }, d } : null;
  // each with its place in the phone's order, so one that lands late never goes over a newer number
  const a = c.actions && ordered(c.actions);
  /** One number of the set sent, alone, so a tap never overwrites the one before it (ACT-13);
   * refused, it goes back; its why is said. */
  const send = async (k: Num, v: number | null) => {
    if (!a || !part || !d) return;
    const change = () => a.change(part.entryId, d.position, changed(d, { [k]: v }), d.id);
    if (await show(keyOf(k), v, change, (why) => c.failed(why))) saved();
  };
  const perDb = d?.loadEntry === "per_dumbbell";
  const timed = !!d && d.durationS !== null && d.reps === null;
  const reps = by[keyOf("reps")] ?? d?.reps ?? null;
  const dur = by[keyOf("dur")] ?? d?.durationS ?? null;
  const kg =
    by[keyOf("kg")] ?? (d?.loadKg != null ? Number(d.loadKg) / (perDb ? 2 : 1) : null);
  const put = (k: Num, v: number) => void send(k, round(v));
  const base = d
    ? stepTiles({
        timed,
        reps,
        dur,
        kg,
        perDb,
        ...loadKeys(part ?? { stepKg: 1 }),
        put,
      }).map((t) => sentAgain(t, unsure(keyOf(t.key as Num))))
    : [];
  // a pair: its count as two tiles, sx · dx, each side saved by itself (TR-13)
  const paired = usePairSteps({
    steps: base,
    fixed,
    save: (id, pos, side, n, set) =>
      a
        ? a.side(id, pos, side, n, set).then((ok) => (ok && saved(), ok))
        : Promise.resolve(false),
    failed: c.failed,
    lost: repeat.unanswered,
  });
  const cube = c.cube;
  if (!cube || !c.pauses || !c.serie) return null;
  // not his to change here (a session in corso is the gym's): the same pieces, read only
  if (!a)
    return readGround({ cube, serie: c.serie, pauses: c.pauses }, c.title, at, setAt);
  if (parts.length === 0 || parts.some((p) => !p)) return null;
  const all = parts as SetPart[];
  const x = all[Math.min(at, all.length - 1)]!;
  const rirKey = keyOf("rir");
  const shownRir = d && (rirKey in by ? by[rirKey] : d.rir);
  const rir =
    fixed && d && !d.warmup
      ? [
          sentAgain(
            rirStep(
              fixed.e,
              { ...d, rir: shownRir ?? null },
              async (_e, _d, input) => {
                await send("rir", input.rir ? Number(input.rir) : null);
                return null; // told by `send`
              },
              c.failed,
            ),
            unsure(rirKey),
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

/** The ground kept beside its row and told to it before each painting; drawn again only when the
 * session or a tap changes it, never because it told. Draws nothing. */
export const SessionGround = memo(function SessionGround({
  tell,
  ...session
}: Session & { tell: (ground: LiveGround | null) => void }) {
  const ground = useSessionGround(session);
  useLayoutEffect(() => tell(ground));
  return null;
});
