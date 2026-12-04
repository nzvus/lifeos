"use client";
/**
 * The part lit in a whole (VIS-104 «highlight», his §139 and A4): a touched or edited ingredient
 * of a meal lights its pieces in every bar of its box — the misure and the voto's criteria — and
 * the rest dims. The box holds it; its pieces read it.
 */
import { createContext, useContext } from "react";

/**
 * The stati of the part lit, as factors per micro (Q-334 A): what its stati keep of each (a share,
 * all its stati together), his own marked; the box's micro columns show them beside each amount.
 */
export type LitFactors = {
  /** The part they are of. */
  of: string;
  by: Readonly<Record<string, { kept: number; own?: boolean; band?: string }>>;
  /**
   * The whole box is the part (a cibo's own box, Q-336 (a)): its columns scaled by the factors,
   * the head says this.
   */
  self?: string;
  /**
   * What the stato moves on 100 g (resistant starch: carbs → fibre, kcal; stato §16), and the
   * share of the starch it moves, in words: the box's macros drawn after it (Q-337 (a)).
   */
  moves?: readonly { field: "carbs" | "fibre" | "kcal"; by: number }[];
  movesNote?: string;
  /** That share, % of the starch: his own marked, held to type on the cibo (Q-338 (a)). */
  share?: { kept: number; own?: boolean; save?: (pct: number) => Promise<string | null> };
  /** A cibo's own factor typed, % kept of a micro (only on the cibo, W-93); a refusal or null. */
  save?: (micro: string, kept: number) => Promise<string | null>;
};

export type PartLight = {
  lit: string | null;
  set: (key: string | null) => void;
  factors?: LitFactors | null;
  setFactors?: (f: LitFactors | null) => void;
};

export const PartLightContext = createContext<PartLight | null>(null);

/** The box's € tile on (Q-237 (a)): its parts lit by their share of the price, not one part. */
export const PRICE_LIT = ":price";

export const usePartLight = () => useContext(PartLightContext);
