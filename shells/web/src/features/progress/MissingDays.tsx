"use client";
/**
 * «Mancano 15 giorni: …» in «Con quali dati»: the last six days, and a «+N» that puts the ones
 * before them in the same line (PAT-40).
 */
import { Say, useNext } from "@lifeos/kit";
import type { QualityLine } from "./quality";

export function MissingDays({ text, days = [] }: Pick<QualityLine, "text" | "days">) {
  const { shown, more } = useNext(days.length, 6);
  return (
    <>
      <Say as="help" inline>
        {text + days.slice(-shown).join(", ")}
      </Say>
      {more}
    </>
  );
}
