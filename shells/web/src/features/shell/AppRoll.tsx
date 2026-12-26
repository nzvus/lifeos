"use client";
/**
 * The lines too long for their tile roll (`RollText`, W-114, W-117) from a script of its own, asked
 * for once the page is drawn (W-237): a line rests at its start for longer than that anyway, and
 * till then it ends with its «…».
 */
import { useLater } from "@/features/later";

const roll = () => import("@lifeos/kit/RollText").then((m) => m.RollText);

export function AppRoll() {
  const Roll = useLater(roll);
  return Roll ? <Roll /> : null;
}
