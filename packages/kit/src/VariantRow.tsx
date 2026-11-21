"use client";
/**
 * VariantRow (PAT-103, ADR-0055; his §197): a thing's variants he picks — a cibo's marche — as one
 * sideways row of tiles in the box, in place of the kin rows (a cibo has no parents). «+» first,
 * as small as a chip; then a tile per variant, its name and a short value (€/kg), the one on in
 * its colour; a tap on another redraws the box with it. «+» opens a name field in the row
 * itself: Enter (or leaving it) makes the new one, Esc puts the «+» back; a refusal is written
 * under the row. The kit knows no type (PAT-81): words and callbacks come from the caller.
 */
import { useState } from "react";
import { Glyph } from "./Glyph";

export type VariantTile = { key: string; label: string; meta?: string };

export function VariantRow({
  items,
  on,
  onPick,
  onAdd,
  words,
}: {
  items: readonly VariantTile[];
  on: string | undefined;
  onPick: (key: string) => void;
  /** Makes one with that name; answers a refusal to show, or null. */
  onAdd?: (name: string) => Promise<string | null>;
  /** The row's name, its «+», the name field's placeholder. */
  words: { row: string; add: string; name: string };
}) {
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (name: string) => {
    if (busy) return;
    if (!name.trim() || !onAdd) {
      setNaming(false);
      return;
    }
    setBusy(true);
    const refused = await onAdd(name.trim());
    setBusy(false);
    setError(refused);
    if (!refused) setNaming(false);
  };
  return (
    <div className="k-stack g1 k-kinrows">
      <div className="k-hrow k-kinrow variants" role="group" aria-label={words.row}>
        {onAdd &&
          (naming ? (
            <input
              className="k-kinnew"
              aria-label={words.add}
              placeholder={words.name}
              autoFocus
              disabled={busy}
              onKeyDown={(e) => {
                if (e.key === "Enter") void save(e.currentTarget.value);
                if (e.key === "Escape") {
                  setNaming(false);
                  setError(null);
                }
              }}
              onBlur={(e) => void save(e.currentTarget.value)}
            />
          ) : (
            <button
              type="button"
              className={"k-chip k-hchip k-kinadd" + (items.length === 0 ? " wide" : "")}
              aria-label={words.add}
              onClick={() => setNaming(true)}
            >
              <Glyph of={{ ui: "add" }} decorative />
              <Glyph of={{ ui: "brands" }} decorative />
              {items.length === 0 && <span>{words.add}</span>}
            </button>
          ))}
        {items.map((v) => (
          <button
            key={v.key}
            type="button"
            className={"k-chip k-hchip k-kin k-variant" + (v.key === on ? " on" : "")}
            aria-pressed={v.key === on}
            onClick={() => onPick(v.key)}
          >
            <span className="k-kinname">{v.label}</span>
            {v.meta && <span className="k-kinmeta">{v.meta}</span>}
          </button>
        ))}
      </div>
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
