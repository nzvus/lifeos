"use client";
/**
 * VariantRow (PAT-103, ADR-0055; his §197): a thing's variants he picks — a cibo's marche — as one
 * sideways row of tiles in the box, in place of the kin rows (a cibo has no parents). «+» first,
 * as small as a chip; then a tile per variant, its name and a short value (€/kg), the one on in
 * its colour; a tap on another redraws the box with it. «+» opens a name field in the row
 * itself: Enter (or leaving it) makes the new one, Esc puts the «+» back; a refusal is written
 * under the row. A tile held (his §311: «si deve poter cambiare qualsiasi tile che apporta un
 * dato», «come per i titoli», PAT-13) is a field with its name where it was: Enter or leaving
 * renames it through `onRename`, Esc puts it back; a tap still picks. The kit knows no type
 * (PAT-81): words and callbacks come from the caller.
 */
import { useState, type CSSProperties } from "react";
import { useFieldSave } from "./field-save";
import { useHold } from "./hold";
import { useNaming } from "./ListHead";
import { Glyph } from "./Glyph";
import { MisuraNumber } from "./MisuraNumber";

export type VariantTile = {
  key: string;
  label: string;
  meta?: string;
  /** A long press renames it: a refusal to show, or null (his §311). */
  onRename?: (name: string) => Promise<string | null>;
  /**
   * Its own colour (his 30 Nov and 1 Dec: a colour per marca, a shade of it per confezione):
   * its stripe, and its fill when on. A CSS colour from the caller (PAT-81).
   */
  tint?: string;
  /**
   * Held, a number of its own is typed in place of a rename (a confezione's price, his Q-52 (a);
   * W-40: its tile left the facts row for this chip).
   */
  edit?: {
    value: number;
    label: string;
    /** Decimals its field opens with (a price: 2). */
    digits?: number;
    save: (n: number) => Promise<string | null>;
    /**
     * The number is its own tile beside the name, with the corner of a fact he can change: a
     * tap on it opens its field, the name's tap still picks (Q-437 (a), PAT-13 R4; his W-149
     * (5)). `none`: what the tile says with no number yet. Without it the tile is held.
     */
    own?: { none: string };
  };
  /** Its barcode (a confezione's, FD-03): the box's band shows it when this one is picked. */
  code?: string;
};

/** One variant's tile: a tap picks it, a hold renames it (`HoldHead`'s way, his §241 (e)). */
export function VariantChip({
  v,
  on,
  onPick,
  renameLabel,
}: {
  v: VariantTile;
  on: boolean;
  onPick: () => void;
  renameLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { holding, handlers } = useHold(
    v.onRename || v.edit ? () => setEditing(true) : undefined,
  );
  const field = useFieldSave({
    value: v.label,
    // an empty name puts the old one back
    parse: (raw) => ({ ok: raw.trim() || v.label }),
    save: v.onRename ?? (() => Promise.resolve(null)),
    close: () => setEditing(false),
  });
  if (v.edit?.own)
    return (
      <>
        <button
          type="button"
          className={"k-chip k-hchip k-kin k-variant paired" + (on ? " on" : "")}
          aria-pressed={on}
          onClick={onPick}
          {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
        >
          <span className="k-kinname">{v.label}</span>
        </button>
        <span
          className={"k-chip k-hchip k-kin k-variantprice k-editable" + (on ? " on" : "")}
          {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
        >
          <MisuraNumber
            value={v.edit.value}
            label={v.edit.label}
            save={v.edit.save}
            {...(v.edit.digits !== undefined ? { digits: v.edit.digits } : {})}
            shown={v.meta ?? v.edit.own.none}
            tap
          />
        </span>
      </>
    );
  if (editing && v.edit)
    return (
      <MisuraNumber {...v.edit} shown={null} open onDone={() => setEditing(false)} />
    );
  if (editing)
    return (
      <input
        className="k-kinnew k-variantname"
        type="text"
        defaultValue={v.label}
        aria-label={renameLabel ?? v.label}
        onFocus={(e) => e.currentTarget.select()}
        {...field}
      />
    );
  return (
    <button
      type="button"
      className={
        "k-chip k-hchip k-kin k-variant" +
        (on ? " on" : "") +
        (v.onRename || v.edit ? " k-hold" : "") +
        (holding ? " holding" : "")
      }
      aria-pressed={on}
      onClick={onPick}
      {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
      {...handlers}
    >
      <span className="k-kinname">{v.label}</span>
      {v.meta && <span className="k-kinmeta">{v.meta}</span>}
    </button>
  );
}

export function VariantRow({
  items,
  on,
  onPick,
  onAdd,
  words,
  kind = "brands",
}: {
  items: readonly VariantTile[];
  on: string | undefined;
  onPick: (key: string) => void;
  /** Makes one with that name; answers a refusal to show, or null. */
  onAdd?: (name: string) => Promise<string | null>;
  /** The row's name, its «+», the name field's placeholder; `rename` names a held tile's field. */
  words: { row: string; add: string; name: string; rename?: string };
  /** What the row holds, its «+»'s icon: a marca a tag, a confezione the box (W-40 zone 2). */
  kind?: "brands" | "packs";
}) {
  const { naming, setNaming, busy, error, setError, make: save } = useNaming(onAdd);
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
              <Glyph of={{ ui: kind }} decorative />
              {items.length === 0 && <span>{words.add}</span>}
            </button>
          ))}
        {items.map((v) => (
          <VariantChip
            key={"v:" + v.key}
            v={v}
            on={v.key === on}
            onPick={() => onPick(v.key)}
            renameLabel={words.rename ?? words.name}
          />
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
