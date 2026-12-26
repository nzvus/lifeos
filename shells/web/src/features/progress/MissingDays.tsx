"use client";
/**
 * «Mancano 15 giorni» in «Con quali dati»: a chip a day, the newest first, the last six; a «+N»,
 * the last chip of the row, brings the ones before them (PAT-40).
 */
import { ChipRow, Say, useNext } from "@lifeos/kit";
import type { QualityLine } from "./quality";

export function MissingDays({ text, days = [] }: Pick<QualityLine, "text" | "days">) {
  const { shown, more } = useNext(days.length, 6);
  return (
    <>
      <Say as="help" inline>
        {text}
      </Say>
      <ChipRow
        label={text}
        items={days
          .slice(-shown)
          .reverse()
          .map((d) => ({ key: d, label: d }))}
        more={more}
      />
    </>
  );
}
