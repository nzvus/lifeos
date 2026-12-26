"use client";
/**
 * What moves a row or a line without a finger, from scripts of its own, asked for once the page is
 * drawn (W-237): the lines too long for their tile roll (`RollText`, W-114, W-117), which rest at
 * their start for longer than that anyway and till then end with their «…»; and the wheel of a
 * mouse moves a sideways row (`SidewaysWheel`, W-15).
 */
import { useLater } from "@/features/later";

const moves = () =>
  Promise.all([import("@lifeos/kit/RollText"), import("@lifeos/kit/SidewaysWheel")]);

export function AppRoll() {
  const m = useLater(moves);
  if (!m) return null;
  const [{ RollText }, { SidewaysWheel }] = m;
  return (
    <>
      <RollText />
      <SidewaysWheel />
    </>
  );
}
