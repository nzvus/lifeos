"use client";
/**
 * The barcode band in the gallery (his §226): waiting, found, nothing found — and its preview
 * (`Preview`, PAT-13, Q-464 (P1)): the new brand hatched, a value that would change yellowed.
 */
import {
  BarcodeBand,
  FactRow,
  Preview,
  VariantRow,
  type BarcodeState,
} from "@lifeos/kit";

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
      <div className="k-box bands is-open fam-food">
        <div className="k-zones">
          <Preview marks={{ nova: "new", edible: "keep" }} onToggle={() => {}}>
            <VariantRow
              items={[
                { key: "l", label: "Lidl" },
                { key: "f", label: "Ferrero", planned: true },
              ]}
              on="f"
              onPick={() => {}}
              words={{ row: "Marche", add: "+", name: "Nome" }}
            />
            <FactRow
              label="Valori"
              facts={[
                { key: "nova", label: "NOVA", shown: "4" },
                { key: "edible", label: "Parte edibile", shown: "—" },
              ]}
            />
            <BarcodeBand
              state="found"
              message="Nutella · Ferrero"
              action={{ label: "Conferma", onClick: () => {} }}
              close={{ label: "Lascia com'era", onClick: () => {} }}
              onSubmit={() => {}}
              known="3017620422003"
              words={WORDS}
            />
          </Preview>
        </div>
      </div>
    </div>
  );
}
