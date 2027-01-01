"use client";
/**
 * «Unisci»'s two steps (PAT-18), for `MergeInPlace` (a box, Q-381 (a)) and `MergeSheet` (the object
 * page, obsolete, PRD-55): first which one, then what moves and the confirm. One state, two looks.
 */
import { useState } from "react";
import { WORDS } from "./words";

export type MergeSteps<T> = {
  /** What moves when `other` goes into the one kept, one sentence each. */
  preview: (other: T) => Promise<readonly string[]>;
  /** Merges; answers an error to show, or null. */
  onConfirm: (other: T) => Promise<string | null>;
  /** Shut: «×», or merged. */
  onClose: () => void;
  /** Start on the second step (the gallery's photo). */
  initial?: { other: T; lines: readonly string[] };
};

export function useMergeSteps<T>({
  preview,
  onConfirm,
  onClose,
  initial,
}: MergeSteps<T>) {
  const [other, setOther] = useState<T | null>(initial?.other ?? null);
  const [lines, setLines] = useState<readonly string[] | null>(initial?.lines ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Back to the first step: another one. */
  const back = () => {
    setOther(null);
    setLines(null);
    setError(null);
  };
  const close = () => {
    back();
    onClose();
  };
  const pick = async (o: T) => {
    setOther(o);
    setLines(null);
    setError(null);
    setLines(await preview(o));
  };
  const confirm = async () => {
    if (other === null) return;
    setBusy(true);
    const refused = await onConfirm(other).catch(() => WORDS.form.unanswered);
    setBusy(false);
    if (refused) setError(refused);
    else close();
  };
  return { other, lines, busy, error, back, close, pick, confirm };
}
