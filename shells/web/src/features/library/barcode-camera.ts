"use client";
/**
 * The camera and the photo that read a barcode (moved from `BarcodeBox`, his §226): the
 * browser's own BarcodeDetector where it reads EAN/UPC, else the `barcode-detector` ponyfill
 * (ZXing in WebAssembly) so Firefox and iPhones read too; HD video; a code counts after two
 * equal reads that pass the check digit (core/food/barcode). Focus (considerations.txt «codice a
 * barre che mette a fuoco»): continuous where the camera has it, a tap on the picture focuses
 * there, a slight zoom where the lens allows, and the torch.
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { confirmReads, isValidGtin } from "@lifeos/core/food/barcode";

type Detector = {
  detect: (src: HTMLVideoElement | ImageBitmap) => Promise<{ rawValue: string }[]>;
};
type DetectorCtor = {
  new (o: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
};
/** What the camera may offer beyond the standard (Chrome on Android has these). */
type Caps = MediaTrackCapabilities & {
  focusMode?: string[];
  torch?: boolean;
  zoom?: { min: number; max: number };
  pointsOfInterest?: unknown;
};
type Extra = MediaTrackConstraintSet & {
  focusMode?: string;
  torch?: boolean;
  zoom?: number;
  pointsOfInterest?: { x: number; y: number }[];
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];
export const NO_CAMERA =
  "La fotocamera non è disponibile: scrivi le cifre o usa una foto.";

async function makeDetector(): Promise<Detector> {
  const native = (window as unknown as { BarcodeDetector?: DetectorCtor })
    .BarcodeDetector;
  if (native) {
    const supported = await native.getSupportedFormats?.().catch((): string[] => []);
    if (supported?.includes("ean_13")) return new native({ formats: FORMATS });
  }
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: FORMATS as never }) as unknown as Detector;
}

/** Asks the camera for one advanced setting; a camera without it simply ignores the ask. */
async function ask(track: MediaStreamTrack | null, c: Extra): Promise<void> {
  try {
    await track?.applyConstraints({ advanced: [c] });
  } catch {
    /* not supported here */
  }
}

/** A photo of the code (from the gallery or the camera app), read once: its code, or null. */
export async function readPhoto(file: File): Promise<string | null> {
  const detector = await makeDetector();
  const hits = await detector.detect(await createImageBitmap(file));
  return hits.map((h) => h.rawValue).find(isValidGtin) ?? null;
}

/**
 * While `on`, the back camera reads codes into `onCode` (once, then it stops); the video to
 * draw, a tap on it to focus there, the torch where the camera has one, and its failure.
 */
export function useBarcodeCamera(on: boolean, onCode: (code: string) => void) {
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const focusAt = (e: PointerEvent<HTMLVideoElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    void ask(track.current, {
      pointsOfInterest: [{ x, y }],
      focusMode: "single-shot",
    }).then(() => ask(track.current, { focusMode: "continuous" }));
  };
  const toggleTorch = () => {
    void ask(track.current, { torch: !torch });
    setTorch(!torch);
  };
  useEffect(() => {
    if (!on) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(NO_CAMERA);
      return;
    }
    setError(null);
    let stream: MediaStream | null = null;
    let stop = false;
    const twice = confirmReads();
    (async () => {
      try {
        const detector = await makeDetector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        const t = stream.getVideoTracks()[0] ?? null;
        track.current = t;
        const caps = (t?.getCapabilities?.() ?? {}) as Caps;
        if (caps.focusMode?.includes("continuous"))
          await ask(t, { focusMode: "continuous" });
        // A little zoom keeps the phone far enough for the lens to focus.
        if (caps.zoom && caps.zoom.max >= 1.5)
          await ask(t, { zoom: Math.min(2, caps.zoom.max) });
        setTorch(caps.torch ? false : null);
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const hits = await detector.detect(video.current);
          const c = hits.map((h) => twice(h.rawValue)).find(Boolean);
          if (c) {
            stop = true;
            onCode(c);
            break;
          }
          await new Promise((r) => setTimeout(r, 150));
        }
      } catch {
        setError(NO_CAMERA);
      }
    })();
    return () => {
      stop = true;
      track.current = null;
      setTorch(null);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // `onCode` is stable enough for the life of one scan: the effect runs per opening.
  }, [on]);
  return { video, focusAt, torch, toggleTorch, error };
}
