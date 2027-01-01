"use client";
/**
 * ListHead (VIS-110, PAT-100, PAT-105; his §231–§233): a list's actions at its head, never at its
 * end — one row of the box's tiles: the search first (what is there is found before it is made
 * twice), then the dashed «+» square, then the caller's tiles (a camera). «+» makes what the
 * search holds; with nothing typed it turns the field into the name to type (Enter makes it,
 * Esc goes back to searching). A refusal is written under the row, the caller's band (a barcode, a
 * first pick) under it. A type not yet made in place gives `addHref`: the same «+» tile, a link
 * to where it is made (one head for every list, his W-21). The kit knows no type (PAT-81): the
 * words and the calls are the caller's.
 */
import { useRef, useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import { WORDS } from "./words";

/**
 * A name made from a row of tiles (ListHead, VariantRow): an empty name shuts the field; a
 * refusal stays under the row; `false` keeps it open with no refusal (the caller's band took it).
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
    const refused = await onMake(name.trim()).catch(() => WORDS.form.unanswered);
    setBusy(false);
    setError(refused || null);
    if (refused === null) setNaming(false);
  };
  return { naming, setNaming, busy, error, setError, make };
}

export function ListHead({
  query,
  onQuery,
  onMake,
  addHref,
  tiles,
  band,
  words,
}: {
  /** The search, held by the caller (it filters the list). */
  query: string;
  onQuery: (q: string) => void;
  /** Makes one with that name; a refusal to show, null when made, false to stay open. */
  onMake?: (name: string) => Promise<string | null | false>;
  /** Where one is made, when not in place: «+» is then a link, the field only searches. */
  addHref?: string;
  /** Tiles after the «+» (a camera). */
  tiles?: ReactNode;
  /** A band under the row (the barcode's answer, a first pick). */
  band?: ReactNode;
  /** The search's placeholder, the «+»'s word, the placeholder once «+» asks for a name. */
  words: { search: string; add: string; name: string };
}) {
  const { naming, setNaming, busy, error, setError, make } = useNaming(onMake);
  const field = useRef<HTMLInputElement>(null);
  return (
    <div className="k-stack g1 k-listhead">
      <div className="k-hrow" role="group" aria-label={words.add}>
        <input
          ref={field}
          className="k-kinnew"
          type="search"
          value={query}
          placeholder={naming ? words.name : words.search}
          aria-label={naming ? words.name : words.search}
          aria-invalid={error !== null}
          enterKeyHint={naming ? "done" : "search"}
          autoComplete="off"
          disabled={busy}
          onChange={(e) => {
            setError(null);
            onQuery(e.target.value);
          }}
          onKeyDown={(e) => {
            if (naming && e.key === "Enter") void make(query);
            if (naming && e.key === "Escape") {
              setNaming(false);
              setError(null);
            }
          }}
        />
        {addHref !== undefined ? (
          <a className="k-chip k-hchip k-kinadd" href={addHref} aria-label={words.add}>
            <Glyph of={{ ui: "add" }} decorative />
          </a>
        ) : (
          <button
            type="button"
            className={"k-chip k-hchip k-kinadd" + (naming ? " on" : "")}
            aria-label={words.add}
            aria-pressed={naming}
            disabled={busy}
            onClick={() => {
              if (query.trim()) void make(query);
              else {
                setNaming(true);
                field.current?.focus();
              }
            }}
          >
            {busy ? (
              <span className="k-bspin" aria-hidden="true" />
            ) : (
              <Glyph of={{ ui: "add" }} decorative />
            )}
          </button>
        )}
        {tiles}
      </div>
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
      {band}
    </div>
  );
}
