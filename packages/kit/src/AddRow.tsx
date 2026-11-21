"use client";
/**
 * AddRow (PAT-100, PAT-105; his §231): adding at the end of a list, drawn as the box's tiles. The
 * dashed «+» square (with its word while the list is empty); a tap opens the name field in the row
 * itself, with focus: Enter makes it, Esc (or leaving it empty) puts the «+» back; a refusal is
 * written under the row. Beside the field the caller's tiles (a camera), under the row the
 * caller's band (the barcode). Once made, the caller's list shows the thing's own box. The kit
 * knows no type (PAT-81): the words and the call come from the caller.
 */
import { useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";

/**
 * A name typed in a row of tiles (AddRow, VariantRow): Enter makes it; an empty name shuts the
 * field; a refusal stays under the row; `false` keeps the field open with no refusal.
 */
export function useNaming(onMake?: (name: string) => Promise<string | null | false>) {
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const make = async (name: string) => {
    if (busy) return;
    if (!name.trim() || !onMake) {
      setNaming(false);
      return;
    }
    setBusy(true);
    const refused = await onMake(name.trim());
    setBusy(false);
    setError(refused || null);
    if (refused === null) setNaming(false);
  };
  return { naming, setNaming, busy, error, setError, make };
}

export function AddRow({
  onMake,
  tiles,
  band,
  wide = false,
  words,
}: {
  /** Makes one with that name; answers a refusal to show, null when made, or false to stay open
   *  with no refusal (the caller's band took it: a barcode typed). */
  onMake: (name: string) => Promise<string | null | false>;
  /** Tiles beside the name field while it is open (a camera). */
  tiles?: ReactNode;
  /** A band under the row while it is open (the barcode's). */
  band?: ReactNode;
  /** The «+» says its word too (an empty list). */
  wide?: boolean;
  /** The «+»'s word, the name field's placeholder. */
  words: { add: string; name: string };
}) {
  const { naming, setNaming, busy, error, setError, make } = useNaming(onMake);
  return (
    <div className="k-stack g1 k-addrow">
      <div className="k-hrow" role="group" aria-label={words.add}>
        {naming ? (
          <>
            <input
              className="k-kinnew"
              aria-label={words.add}
              placeholder={words.name}
              aria-invalid={error !== null}
              enterKeyHint="done"
              autoComplete="off"
              // asked for by a tap: the name takes focus at once (his §226)
              autoFocus
              disabled={busy}
              onChange={() => setError(null)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void make(e.currentTarget.value);
                if (e.key === "Escape") {
                  setNaming(false);
                  setError(null);
                }
              }}
              onBlur={(e) => {
                if (!e.currentTarget.value.trim() && !band) setNaming(false);
              }}
            />
            {tiles}
          </>
        ) : (
          <button
            type="button"
            className={"k-chip k-hchip k-kinadd" + (wide ? " wide" : "")}
            aria-label={words.add}
            onClick={() => setNaming(true)}
          >
            <Glyph of={{ ui: "add" }} decorative />
            {wide && <span>{words.add}</span>}
          </button>
        )}
      </div>
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
      {naming && band}
    </div>
  );
}
