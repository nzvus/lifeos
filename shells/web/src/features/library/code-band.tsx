"use client";
/**
 * The barcode band in a food's box (his §226–§228; kit `BarcodeBand`): a code typed, read by the
 * camera or from a photo is asked — one of his foods opens in the Library; one Open Food Facts
 * knows can become a brand of this food, or the new food itself (K2); nothing found turns the field red. Undo of a brand
 * added: its own box («Elimina»).
 */
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { BarcodeBand, TOAST_MS, useGoNew, WORDS, type BarcodeState } from "@lifeos/kit";
import { food } from "@/i18n/food";
import type { FoodView, LibraryRow } from "./library";
import { readPhoto, useBarcodeCamera } from "./barcode-camera";

const W = food.brands.code;

export type BarcodeAnswer =
  | { status: "mine"; foodId: string; name: string }
  | { status: "found"; name: string; brand: string }
  | { status: "missing" }
  | { status: "error" }
  | { status: "bad" };

/** What a code would make of a food's box (Q-464 (P1)): its row and its box, nothing written. */
export type CodeOffer =
  { row: LibraryRow; view: FoodView; key: string; taken: boolean } | { say: string };

type CodeBandProps = {
  /** The food whose box holds the band; none in a new one (K2). */
  foodId?: string;
  lookup: (code: string) => Promise<BarcodeAnswer>;
  /** What a product Open Food Facts found becomes: a brand of this food, or the new food. */
  make: {
    label: string;
    run: (code: string) => Promise<{ ok: boolean; say: string }>;
    /**
     * The box shows itself as the code would leave it before `run` writes (Q-464 (P1)): `start`
     * on a product found, `leave` on the band's × (all left as it was); `label` is then «Conferma».
     */
    preview?: { start: (code: string) => void; leave: () => void };
  };
  autoFocus?: boolean;
  /** Opens with the camera on (the «+» row's camera tile, K2). */
  startCamera?: boolean;
  /** A code typed elsewhere (the «+» row's name field), asked at once. */
  code?: string;
  /** Its own digits field and tiles; off under the «+» row, which has them. */
  field?: boolean;
};

/**
 * The band's state — what was asked, what came back, the camera — and the kit piece's props
 * from it (PAT-108: a box takes them as its barcode band). `reset`: the band left the screen
 * (its box shut): the camera off, what came back forgotten, a late answer dropped.
 */
export function useCodeBand({
  foodId,
  lookup,
  make,
  autoFocus = false,
  startCamera = false,
  code,
  field = true,
}: CodeBandProps): { band: ComponentProps<typeof BarcodeBand>; reset: () => void } {
  const go = useGoNew();
  const [state, setState] = useState<BarcodeState>("idle");
  const [answer, setAnswer] = useState<{ code: string; a: BarcodeAnswer } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [camera, setCamera] = useState(startCamera);
  // each reset starts a new life: an answer of the one before is not shown
  const life = useRef(0);
  const reset = useCallback(() => {
    life.current += 1;
    setCamera(false);
    setState("idle");
    setAnswer(null);
    setNote(null);
  }, []);
  // each code asked is a turn: a note of the turn before does not clear this one's
  const asked = useRef(0);
  const ask = async (code: string) => {
    const mine = life.current;
    asked.current += 1;
    setCamera(false);
    setNote(null);
    setState("asking");
    const a = await lookup(code);
    if (mine !== life.current) return;
    setAnswer({ code, a });
    if (a.status === "found") make.preview?.start(code);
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
          ? // in a preview the box says the rest: the product's name alone (Q-464, at 320)
            (make.preview ? (x: string) => x : W.found)(
              a.brand ? a.name + " · " + a.brand : a.name,
            )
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
            go("/cibo/elenco?vista=cibi&cerca=" + encodeURIComponent(a.name)),
        }
      : a?.status === "found" && answer
        ? {
            label: make.label,
            onClick: () => {
              const mine = life.current;
              const turn = asked.current;
              const lost = () => ({ ok: false, say: WORDS.form.unanswered });
              void make
                .run(answer.code)
                .catch(lost)
                .then((r) => {
                  if (mine !== life.current) return;
                  setNote(r.say);
                  if (!r.ok) return;
                  setAnswer(null);
                  // «Marca aggiunta» is said like a toast and goes by itself, the field back to
                  // rest (his W-149 (3): «rimane marca aggiunta e non riesco a chiuderla»)
                  setTimeout(() => {
                    // another code asked meanwhile has its own answer on the band
                    if (mine !== life.current || turn !== asked.current) return;
                    setNote(null);
                    setState("idle");
                  }, TOAST_MS);
                });
            },
          }
        : null;
  const band: ComponentProps<typeof BarcodeBand> = {
    state,
    message,
    action,
    // the preview's × (Q-464 (P1)): nothing was written, the box and the band as before
    close:
      make.preview && a?.status === "found"
        ? {
            label: W.leave,
            onClick: () => {
              make.preview!.leave();
              setAnswer(null);
              setState("idle");
            },
          }
        : null,
    onSubmit: (d) => void ask(d),
    autoFocus,
    field,
    camera: {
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
    },
    onPhoto: (f) =>
      void readPhoto(f)
        .then((c) => (c ? ask(c) : (setState("missing"), setNote(W.photoNone))))
        .catch(() => (setState("missing"), setNote(W.photoNone))),
    words: { field: W.field, camera: W.camera, photo: W.photo },
  };
  return { band, reset };
}

/** The band on its own, where no box holds it (the «+» row's, K2). */
export function CodeBand(p: CodeBandProps) {
  return <BarcodeBand {...useCodeBand(p).band} />;
}
