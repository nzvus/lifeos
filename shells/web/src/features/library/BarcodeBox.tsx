"use client";
/**
 * A new food from its barcode (the boards Food and Library: «Scansiona»;
 * ported from v1's BarcodeBox): the camera reads it, a photo of it is read,
 * or the digits are typed; the page then fills the form from Open Food
 * Facts and says whether the code was found, is not there, or could not be
 * asked (FOOD-43). The browser's own BarcodeDetector where it reads
 * EAN/UPC, else the `barcode-detector` ponyfill (ZXing in WebAssembly) so
 * Firefox and iPhones read too; HD video (a barcode at arm's length needs
 * it); a code counts after two equal reads that pass the check digit
 * (core/food/barcode).
 * Focus (considerations.txt «codice a barre che mette a fuoco»): the camera
 * is asked for continuous focus where it has it, a tap on the picture
 * focuses there, a slight zoom where the lens allows, and the torch.
 */
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Glyph } from "@lifeos/kit";
import { isValidGtin } from "@lifeos/core/food/barcode";
import { NO_CAMERA, readPhoto, useBarcodeCamera } from "./barcode-camera";

export function BarcodeBox({
  code,
  result,
  candidates = [],
}: {
  /** Foods this product is likely a brand of («È una marca di un tuo ingrediente?», ADR-0060). */
  candidates?: readonly { foodId: string; name: string }[];
  code: string | null;
  /** Open Food Facts' answer for `code`: found, not there, or not reached. */
  result: "found" | "missing" | "error" | null;
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [typed, setTyped] = useState("");
  const [scanning, setScanning] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (c: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("barcode", c);
    router.push(`${path}?${q.toString()}`);
  };
  const lookup = () => {
    if (isValidGtin(typed)) go(typed);
    else setError("Il codice non torna: controlla le cifre (8, 12 o 13).");
  };
  // A photo of the code (from the gallery or the camera app): read once.
  const fromPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setReading(true);
    try {
      const c = await readPhoto(file);
      if (c) go(c);
      else setError("Nella foto non leggo un codice: avvicinalo e che sia a fuoco.");
    } catch {
      setError("Non riesco a leggere la foto: prova con un’altra o scrivi le cifre.");
    } finally {
      setReading(false);
    }
  };
  const cam = useBarcodeCamera(scanning, go);
  const { video, focusAt, torch } = cam;
  const shown = error ?? cam.error;

  return (
    <section className="k-section g2" aria-label="Codice a barre">
      <h2>
        <span className="k-hicon">
          <Glyph of={{ ui: "scan" }} size="m" />
        </span>
        Dal codice a barre
      </h2>
      {code && result === "found" && (
        <p className="k-help" role="status">
          Trovato su Open Food Facts: i valori sono già scritti qui sotto, controllali con
          l’etichetta prima di salvare.
        </p>
      )}
      {code && result === "found" && candidates.length > 0 && (
        <div className="k-stack g2" aria-label="È una marca di un tuo ingrediente?">
          <span className="k-label">È una marca di un tuo ingrediente?</span>
          {candidates.map((c) => (
            <a
              key={c.foodId}
              className="k-btn secondary"
              href={"/cibo/prodotto/nuovo?di=" + c.foodId + "&barcode=" + code}
            >
              Sì, di «{c.name}»
            </a>
          ))}
          <span className="k-help">
            Altrimenti è un ingrediente nuovo: completa qui sotto.
          </span>
        </div>
      )}
      {code && result === "missing" && (
        <p className="k-help" role="status">
          «{code}» non è su Open Food Facts: scrivi i valori dall’etichetta. Il codice
          resta salvato con l’ingrediente, così la prossima volta lo trova subito.
        </p>
      )}
      {code && result === "error" && (
        <p className="k-help" role="alert">
          Open Food Facts non risponde adesso, quindi non so se «{code}» c’è.{" "}
          <button type="button" className="k-btn link" onClick={() => router.refresh()}>
            Riprova
          </button>
        </p>
      )}
      {shown && (
        <p className="k-help" role="alert">
          {shown}
        </p>
      )}
      {scanning ? (
        <div className="k-stack g2">
          <video
            ref={video}
            muted
            playsInline
            onPointerDown={focusAt}
            aria-label="Inquadra il codice; tocca per mettere a fuoco"
            style={{ width: "100%", borderRadius: 12 }}
          />
          <span className="k-help">
            Tieni il codice a una spanna, dritto; se è sfocato tocca l’immagine.
          </span>
          <div className="k-line g2 wrap">
            {torch !== null && (
              <button
                type="button"
                className="k-btn secondary"
                aria-pressed={torch}
                onClick={cam.toggleTorch}
              >
                {torch ? "Spegni la luce" : "Accendi la luce"}
              </button>
            )}
            <button
              type="button"
              className="k-btn secondary"
              onClick={() => setScanning(false)}
            >
              Basta
            </button>
          </div>
        </div>
      ) : (
        <div className="k-stack g2">
          <div className="k-line g2 wrap">
            <button
              type="button"
              className="k-btn secondary"
              onClick={() => {
                if (!navigator.mediaDevices?.getUserMedia) return setError(NO_CAMERA);
                setError(null);
                setScanning(true);
              }}
            >
              Scansiona
            </button>
            <label className="k-btn secondary" aria-busy={reading}>
              Da una foto
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => void fromPhoto(e.target.files?.[0])}
              />
            </label>
          </div>
          {/* Not a <form>: this box sits above the food's form. */}
          <div className="k-line g2">
            <input
              className="k-text"
              style={{ flex: 1, minWidth: 0 }}
              value={typed}
              inputMode="numeric"
              autoComplete="off"
              placeholder="oppure scrivi le cifre"
              aria-label="Le cifre del codice a barre"
              onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                lookup();
              }}
            />
            <button type="button" className="k-btn secondary" onClick={lookup}>
              Cerca
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
