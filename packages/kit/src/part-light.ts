"use client";
/**
 * The part lit in a whole (VIS-104 «highlight», his §139 and A4): a touched or edited ingredient
 * of a meal lights its pieces in every bar of its box — the misure and the voto's criteria — and
 * the rest dims. The box holds it; its pieces read it.
 */
import { createContext, useContext } from "react";

export type PartLight = { lit: string | null; set: (key: string | null) => void };

export const PartLightContext = createContext<PartLight | null>(null);

export const usePartLight = () => useContext(PartLightContext);
