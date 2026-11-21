"use client";
/** The barcode band in the gallery (his §226): waiting, found, and nothing found. */
import { BarcodeBand, type BarcodeState } from "@lifeos/kit";

const WORDS = { field: "Codice a barre", camera: "Fotocamera", photo: "Da una foto" };

export function BarcodeSample() {
  const one = (state: BarcodeState, message: string | null, action?: string) => (
    <div className="k-box bands is-open fam-food">
      <div className="k-zones">
        <BarcodeBand
          state={state}
          message={message}
          action={action ? { label: action, onClick: () => {} } : null}
          onSubmit={() => {}}
          camera={{ open: false, onToggle: () => {}, view: null }}
          onPhoto={() => {}}
          words={WORDS}
        />
      </div>
    </div>
  );
  return (
    <div className="k-stack g2">
      {one("asking", null)}
      {one(
        "found",
        "Su Open Food Facts: «Fiocchi d'avena · Quaker»",
        "Aggiungi come marca",
      )}
      {one("missing", "Non trovato")}
    </div>
  );
}
