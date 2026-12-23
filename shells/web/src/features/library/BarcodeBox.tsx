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
import { BareField, CameraView, FormError, Group, Key, Say, Section } from "@lifeos/kit";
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
    <Section
      holds="rows"
      label="Codice a barre"
      of={{ ui: "scan" }}
      title="Dal codice a barre"
    >
      {code && result === "found" && (
        <Say as="help" now="status">
          Trovato su Open Food Facts: i valori sono già scritti qui sotto, controllali con
          l’etichetta prima di salvare.
        </Say>
      )}
      {code && result === "found" && candidates.length > 0 && (
        <Group label="È una marca di un tuo ingrediente?">
          <Say as="name">È una marca di un tuo ingrediente?</Say>
          {candidates.map((c) => (
            <Key
              key={c.foodId}
              href={"/cibo/prodotto/nuovo?di=" + c.foodId + "&barcode=" + code}
            >
              Sì, di «{c.name}»
            </Key>
          ))}
          <Say as="help" inline>
            Altrimenti è un ingrediente nuovo: completa qui sotto.
          </Say>
        </Group>
      )}
      {code && result === "missing" && (
        <Say as="help" now="status">
          «{code}» non è su Open Food Facts: scrivi i valori dall’etichetta. Il codice
          resta salvato con l’ingrediente, così la prossima volta lo trova subito.
        </Say>
      )}
      {code && result === "error" && (
        <Say as="help" now="alert">
          Open Food Facts non risponde adesso, quindi non so se «{code}» c’è.{" "}
          <Key rank="quiet" onPress={() => router.refresh()}>
            Riprova
          </Key>
        </Say>
      )}
      <FormError text={shown ?? undefined} />
      {scanning ? (
        <Group>
          <CameraView
            ref={video}
            onFocusAt={focusAt}
            label="Inquadra il codice; tocca per mettere a fuoco"
          />
          <Say as="help" inline>
            Tieni il codice a una spanna, dritto; se è sfocato tocca l’immagine.
          </Say>
          <Group flow="wrap">
            {torch !== null && (
              <Key on={torch} onPress={cam.toggleTorch}>
                {torch ? "Spegni la luce" : "Accendi la luce"}
              </Key>
            )}
            <Key onPress={() => setScanning(false)}>Basta</Key>
          </Group>
        </Group>
      ) : (
        <Group>
          <Group flow="wrap">
            <Key
              onPress={() => {
                if (!navigator.mediaDevices?.getUserMedia) return setError(NO_CAMERA);
                setError(null);
                setScanning(true);
              }}
            >
              Scansiona
            </Key>
            <Key busy={reading} onFile={(f) => void fromPhoto(f)}>
              Da una foto
            </Key>
          </Group>
          {/* Not a <form>: this box sits above the food's form. */}
          <Group flow="line">
            <BareField
              beside
              digits
              value={typed}
              placeholder="oppure scrivi le cifre"
              label="Le cifre del codice a barre"
              onValue={(v) => setTyped(v.replace(/\D/g, ""))}
              onEnter={lookup}
            />
            <Key onPress={lookup}>Cerca</Key>
          </Group>
        </Group>
      )}
    </Section>
  );
}
