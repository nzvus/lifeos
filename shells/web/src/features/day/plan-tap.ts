/**
 * features/day/plan-tap.ts — a planned row's ring tapped (`block-items`, PL-40): a blocco of a
 * kind is logged in place by the one verb (`logPick` with its blocco, W-42, Q-178 (a)) — the toast says it with
 * «Annulla», its box opens on the rail; any other row opens its own flow (the gym, the object) by
 * `go`, the app's move (`useGo`, DT-62).
 */
import { add as W } from "@/i18n/add";
import { repeat as REPEAT } from "@/i18n/repeat";
import type { usePending } from "@/features/add/pending";
import type { PlanRow } from "./block-items";
import { undoOf, type Picked } from "@/features/add/things-view";

/** What the day passes for it (`DayActions`). */
export type PlanLog = {
  /** The add's pick; with a blocco, its kind logged with its defaults (W-42). */
  pick?: (
    key: string,
    day: string,
    minute: number | null,
    block?: string,
  ) => Promise<Picked>;
};

export function tapPlanned(
  r: Pick<PlanRow, "block" | "href" | "title" | "minute">,
  day: string,
  acts: PlanLog & { revert: (token: string) => Promise<boolean> },
  say: (t: { text: string; undo?: () => Promise<unknown> }) => void,
  pending: ReturnType<typeof usePending>,
  go: (to: string) => void,
): void {
  // a coming day's row of a repeat (PL-44): written and ticked on its day
  if (r.block?.repeats) return say({ text: REPEAT.ahead(r.title) });
  if (!r.block || !acts.pick) {
    if (r.href) go(r.href);
    return;
  }
  const { id, kind } = r.block;
  void acts.pick("kind:" + kind, day, r.minute < 1439 ? r.minute : null, id).then(
    (p) => {
      if (!("id" in p)) return say({ text: W.inPlace.failed });
      pending?.open(p.id);
      const undo = undoOf(acts.revert, p);
      say({ text: r.title + " · " + W.inPlace.logged, ...(undo ? { undo } : {}) });
    },
    () => say({ text: W.inPlace.failed }),
  );
}
