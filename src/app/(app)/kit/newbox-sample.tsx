"use client";
/** A thing made in place in the gallery (his §226–§228, K2): a cibo with its barcode band. */
import { BarcodeBand, NewBox } from "@lifeos/kit";

const WORDS = { name: "Nome del cibo", close: "Chiudi", busy: "Sto creando" };

export function NewBoxSample() {
  return (
    <NewBox
      fam="food"
      of={{ fam: "food", kind: "ingredient" }}
      onMake={async () => "Hai già un cibo con questo nome."}
      onClose={() => {}}
      words={WORDS}
      focus={false}
    >
      <BarcodeBand
        state="idle"
        onSubmit={() => {}}
        camera={{ open: false, onToggle: () => {}, view: null }}
        onPhoto={() => {}}
        words={{ field: "Codice a barre", camera: "Fotocamera", photo: "Da una foto" }}
      />
    </NewBox>
  );
}
