"use client";
/**
 * NewBox (PAT-30, PAT-13; his §226–§228, K2): a thing made in place. «+» on a list puts this box
 * at its top, open, in the type's colour: its title is a name field with focus (Enter makes it,
 * Esc or «×» shuts it), its bands under it (a barcode, a search) are the caller's. A refusal is
 * written under the name. Once made, the caller shows the real box. The kit knows no type
 * (PAT-81): the drawing, the words and the call come from the caller.
 */
import { useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export function NewBox({
  fam,
  of,
  onMake,
  onClose,
  children,
  words,
  focus = true,
}: {
  /** The type's family, for its colour (VIS-04). */
  fam: string;
  /** The type's drawing in the head (VIS-30). */
  of: GlyphOf;
  /** Makes it with that name; answers a refusal to show, or null. */
  onMake: (name: string) => Promise<string | null>;
  onClose: () => void;
  /** Its bands under the name, open at once (a barcode, the first search). */
  children?: ReactNode;
  words: { name: string; close: string; busy: string };
  /** The name takes focus at once (off only in the gallery, whose page must not scroll). */
  focus?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const make = async (name: string) => {
    if (busy || !name.trim()) return;
    setBusy(true);
    const refused = await onMake(name.trim());
    setBusy(false);
    setError(refused);
  };
  return (
    <div className={"k-shape fam-" + fam}>
      <div className={"k-box " + fam + " is-open k-newbox"} aria-busy={busy}>
        <div className="k-hrow k-newhead">
          <Glyph of={of} decorative />
          <input
            className="k-newname"
            aria-label={words.name}
            placeholder={words.name}
            aria-invalid={error !== null}
            enterKeyHint="done"
            autoComplete="off"
            // the box was asked for: its name takes focus at once (his §226)
            autoFocus={focus}
            disabled={busy}
            onChange={() => setError(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void make(e.currentTarget.value);
              if (e.key === "Escape") onClose();
            }}
          />
          {busy ? (
            <span className="k-bspin" role="status" aria-label={words.busy} />
          ) : (
            <button
              type="button"
              className="k-icon-btn"
              aria-label={words.close}
              onClick={onClose}
            >
              <Glyph of={{ ui: "close" }} decorative />
            </button>
          )}
        </div>
        {error && (
          <p className="k-kinerr" role="alert">
            {error}
          </p>
        )}
        {children && <div className="k-stack g2 k-newbands">{children}</div>}
      </div>
    </div>
  );
}
