"use client";
/**
 * BarcodeBand (PAT-30, PAT-13; his §226–§228): a band of the box for a barcode. The digits field
 * (tap it and type, Enter asks; it takes focus at once only where the caller says, a «+»), a
 * camera tile that opens a taller band with the picture the caller draws, a photo tile. While
 * it asks the field turns, found it is green, nothing found red, with one line under it saying
 * what came back and, when there is one, one action. The kit knows no type (PAT-81): the
 * lookup, the camera and the words come from the caller.
 */
import { useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";

export type BarcodeState = "idle" | "asking" | "found" | "missing" | "error";

export function BarcodeBand({
  state,
  message,
  action,
  close,
  onSubmit,
  camera,
  onPhoto,
  autoFocus = false,
  field = true,
  known,
  words,
}: {
  state: BarcodeState;
  /** What came back, under the field («Trovato: Fiocchi d'avena», «Non trovato»). */
  message?: string | null;
  /** One thing to do with what was found («Apri», «Aggiungi come marca»). */
  action?: { label: string; onClick: () => void } | null;
  /** Beside the action, a × that leaves all as it was (a barcode's preview, Q-464 (P1)). */
  close?: { label: string; onClick: () => void } | null;
  onSubmit: (digits: string) => void;
  /** The camera: open or not, its toggle, and the picture the caller draws when open. */
  camera?: { open: boolean; onToggle: () => void; view: ReactNode };
  onPhoto?: (file: File) => void;
  autoFocus?: boolean;
  /** Its own digits field and tiles; off where a row above already has them (the «+» row). */
  field?: boolean;
  /**
   * The code of what the box shows (the picked confezione's, FD-03; W-40 zone 7), in the field
   * from the start; typing replaces it.
   */
  known?: string | undefined;
  words: { field: string; camera: string; photo: string };
}) {
  const [digits, setDigits] = useState(known ?? "");
  return (
    <div className={"k-barband " + state} role="group" aria-label={words.field}>
      {field && (
        <div className="k-hrow k-kinrow k-barrow">
          <span className="k-bfield">
            <input
              className="k-bcode"
              value={digits}
              inputMode="numeric"
              enterKeyHint="search"
              autoComplete="off"
              placeholder={words.field}
              aria-label={words.field}
              aria-busy={state === "asking"}
              aria-invalid={state === "missing" || state === "error"}
              // only where the caller says (a «+»): opening any box must not raise the keyboard
              autoFocus={autoFocus}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && digits) onSubmit(digits);
              }}
            />
            {state === "asking" && <span className="k-bspin" aria-hidden="true" />}
          </span>
          {camera && (
            <button
              type="button"
              className="k-chip k-hchip k-bartile"
              aria-label={words.camera}
              aria-pressed={camera.open}
              onClick={camera.onToggle}
            >
              <Glyph of={{ ui: "scan" }} decorative />
            </button>
          )}
          {onPhoto && (
            <label className="k-chip k-hchip k-bartile" aria-label={words.photo}>
              <Glyph of={{ ui: "photo" }} decorative />
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPhoto(f);
                }}
              />
            </label>
          )}
        </div>
      )}
      {camera?.open && <div className="k-barcam">{camera.view}</div>}
      {!field && state === "asking" && (
        <div className="k-barmsg" role="status">
          <span className="k-bspin" aria-hidden="true" />
        </div>
      )}
      {(message || action) && (
        <div
          className="k-barmsg"
          role={state === "missing" || state === "error" ? "alert" : "status"}
        >
          {message && <span>{message}</span>}
          {action && (
            <button type="button" className="k-btn act" onClick={action.onClick}>
              {action.label}
            </button>
          )}
          {close && (
            <button
              type="button"
              className="k-btn act icon"
              aria-label={close.label}
              onClick={close.onClick}
            >
              <Glyph of={{ ui: "close" }} decorative />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
