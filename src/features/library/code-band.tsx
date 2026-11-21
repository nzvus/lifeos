"use client";
/**
 * The barcode band in a cibo's box (his §226–§228; kit `BarcodeBand`): a code typed, read by the
 * camera or from a photo is asked — one of his cibi opens in the Elenco; one Open Food Facts
 * knows can become a marca of this cibo, or the new cibo itself (K2); nothing found turns the field red. Undo of a marca
 * added: its own box («Elimina»).
 */
import { useEffect, useState } from "react";
import { BarcodeBand, type BarcodeState } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { readPhoto, useBarcodeCamera } from "./barcode-camera";

const W = food.brands.code;

export type BarcodeAnswer =
  | { status: "mine"; foodId: string; name: string }
  | { status: "found"; name: string; brand: string }
  | { status: "missing" }
  | { status: "error" }
  | { status: "bad" };

export function CodeBand({
  foodId,
  lookup,
  make,
  autoFocus = false,
  startCamera = false,
  code,
  field = true,
}: {
  /** The cibo whose box holds the band; none in a new one (K2). */
  foodId?: string;
  lookup: (code: string) => Promise<BarcodeAnswer>;
  /** What a product Open Food Facts found becomes: a marca of this cibo, or the new cibo. */
  make: { label: string; run: (code: string) => Promise<{ ok: boolean; say: string }> };
  autoFocus?: boolean;
  /** Opens with the camera on (the «+» row's camera tile, K2). */
  startCamera?: boolean;
  /** A code typed elsewhere (the «+» row's name field), asked at once. */
  code?: string;
  /** Its own digits field and tiles; off under the «+» row, which has them. */
  field?: boolean;
}) {
  const [state, setState] = useState<BarcodeState>("idle");
  const [answer, setAnswer] = useState<{ code: string; a: BarcodeAnswer } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [camera, setCamera] = useState(startCamera);
  const ask = async (code: string) => {
    setCamera(false);
    setNote(null);
    setState("asking");
    const a = await lookup(code);
    setAnswer({ code, a });
    setState(
      a.status === "mine" || a.status === "found"
        ? "found"
        : a.status === "error"
          ? "error"
          : "missing",
    );
  };
  const cam = useBarcodeCamera(camera, (c) => void ask(c));
  // a code typed in the «+» row is asked once, as if typed here
  useEffect(() => {
    if (code) void ask(code);
    // only when the code changes
  }, [code]);
  const a = answer?.a;
  const message =
    note ??
    cam.error ??
    (!a
      ? null
      : a.status === "mine"
        ? W.mine(a.name)
        : a.status === "found"
          ? W.found(a.brand ? a.name + " · " + a.brand : a.name)
          : a.status === "bad"
            ? W.bad
            : a.status === "error"
              ? W.error
              : W.missing);
  const action =
    a?.status === "mine" && a.foodId !== foodId
      ? {
          label: W.open,
          onClick: () =>
            window.location.assign(
              "/cibo/elenco?vista=cibi&cerca=" + encodeURIComponent(a.name),
            ),
        }
      : a?.status === "found" && answer
        ? {
            label: make.label,
            onClick: () =>
              void make.run(answer.code).then((r) => {
                setNote(r.say);
                if (r.ok) setAnswer(null);
              }),
          }
        : null;
  return (
    <BarcodeBand
      state={state}
      message={message}
      action={action}
      onSubmit={(d) => void ask(d)}
      autoFocus={autoFocus}
      field={field}
      camera={{
        open: camera,
        onToggle: () => setCamera((c) => !c),
        view: (
          <video
            ref={cam.video}
            muted
            playsInline
            onPointerDown={cam.focusAt}
            aria-label={W.aim}
          />
        ),
      }}
      onPhoto={(f) =>
        void readPhoto(f)
          .then((c) => (c ? ask(c) : (setState("missing"), setNote(W.photoNone))))
          .catch(() => (setState("missing"), setNote(W.photoNone)))
      }
      words={{ field: W.field, camera: W.camera, photo: W.photo }}
    />
  );
}
