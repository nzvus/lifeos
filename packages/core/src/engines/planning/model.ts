/**
 * E3 Planning — a block and when it happens (concepts §5). The day models built on one another
 * (`extends`, rebase) are gone (domains/plan.md «What is gone», x04).
 */
import type { DayMin } from "./time";

/** When a block happens. Offsets are minutes; "after" takes a negative offset for "before". */
export type When =
  | { type: "at"; min: DayMin }
  | { type: "after"; anchor: string; offsetMin: number }
  | { type: "afterWake"; offsetMin: number }
  | { type: "beforeBed"; offsetMin: number }
  /** No time: the default time (E3), else unknown. */
  | { type: "unset" };

export type Block = {
  id: string;
  kind: string;
  item?: string | undefined;
  when: When;
  durationMin?: number | undefined;
};
