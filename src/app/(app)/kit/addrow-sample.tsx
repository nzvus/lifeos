"use client";
/** Adding at the end of a list in the gallery (his §231, PAT-100): the «+» tile, and its word
 *  when the list is empty. A tap opens the name field in the row. */
import { AddRow } from "@lifeos/kit";

const WORDS = { add: "Nuovo cibo", name: "Nome, o codice a barre" };

export function AddRowSample() {
  return (
    <div className="k-stack g2">
      <AddRow onMake={async () => null} words={WORDS} />
      <AddRow onMake={async () => null} words={WORDS} wide />
    </div>
  );
}
