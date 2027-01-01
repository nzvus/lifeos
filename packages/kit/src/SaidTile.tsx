"use client";
/**
 * The sentence of a sign in what its tap opened (PAT-115, W-267): one info tile, whole, as long as
 * that stands. Given data, never words nor a function: a `Box` drawn by the server hands it on, and
 * the sentence is made late (`row-says.ts`, W-237). Where a tap opens nothing its tile grows: `SignPart`.
 */
import { useInside } from "./inside-late";
import type { BoxSign, RowSign } from "./row-says";

export function SaidTile({ of }: { of: RowSign | BoxSign }) {
  const inside = useInside();
  if (!inside) return null;
  const said = inside.rowSaid(of);
  return said && <inside.InfoTile {...said} explain={{ open: true }} />;
}
