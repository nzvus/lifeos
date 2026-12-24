/**
 * heat.ts — a zone's or a score's colour and mark, the same wherever one is drawn (VIS-20, VIS-21,
 * PRD-53). Pure.
 */
import { MET, PART } from "./format";
import type { HeatLevel } from "./nutrient-rows";

export const HEAT_COLOR: Record<HeatLevel, string> = {
  good: "var(--heat-good)",
  fair: "var(--heat-fair)",
  bad: "var(--heat-bad)",
  danger: "var(--heat-danger)",
};

/** The `k-st` mark of a level: filled, half, ring. */
export const HEAT_MARK: Record<HeatLevel, string> = {
  good: "met",
  fair: "part",
  bad: "no",
  danger: "no",
};

/** A score's colour, of 100 (`F.level`'s bounds). */
export const scoreColor = (v: number): string =>
  v >= MET ? HEAT_COLOR.good : v >= PART ? HEAT_COLOR.fair : HEAT_COLOR.bad;
