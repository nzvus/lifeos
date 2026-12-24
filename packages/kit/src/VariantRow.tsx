"use client";
/**
 * VariantRow (PAT-103, ADR-0055; his §197): a thing's variants he picks — a food's brands — as one
 * sideways row of tiles in the box. «+» first,
 * as small as a chip; then a tile per variant, its name and a short value (€/kg), the one on in
 * its colour; a tap on another redraws the box with it. «+» opens a name field in the row
 * itself: Enter (or leaving it) makes the new one, Esc puts the «+» back; a refusal is written
 * under the row. A tile held (his §311: «si deve poter cambiare qualsiasi tile che apporta un
 * dato», «come per i titoli», PAT-13) is a field with its name where it was: Enter or leaving
 * renames it through `onRename`, Esc puts it back; a tap still picks. The field lies over the name
 * itself, no tile of the row moves (`useValueEdit`, W-251): a brand's name, a confezione's grams;
 * its price is a tile of its own. While it is typed the row's «+» is its bin (his W-163 «Non si
 * possono eliminare singole marche o singole porzioni»), in the same box, brought where he looks.
 * The kit knows no type (PAT-81): words and callbacks come from the caller.
 *
 * Small, touched it opens (W-214, Q-646 (a)): a tile with `values` says its name cut short, those
 * values, its score and its strip; the one on, its whole name and `more` too. The tap is the
 * pick, so the one chosen is the one open; the row slides to keep it under the finger
 * (`row-slide.ts`). `VariantChip` is the one chip: a line's brands (`ChoiceList` `row`) and a
 * session's exercises (`LiveChips`, `place`) are drawn by it too.
 */
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useAway } from "./away";
import { F } from "./format";
import { useHold } from "./hold";
import { useNaming } from "./ListHead";
import { Glyph } from "./Glyph";
import { resolveGlyph, type GlyphOf } from "./glyph";
import { ICONS } from "./icons.generated";
import { MeasureNumber } from "./MeasureNumber";
import { nameEditor, numberEditor, useValueEdit, type ValueEditor } from "./value-edit";
import { useRowSlide } from "./row-slide";
import { WORDS } from "./words";

/** What a chip that opens when touched says (W-214, Q-646 (a)). */
export type VariantFace = {
  /** Always seen: its kcal. */
  values?: readonly string[];
  /** Only on the one on: its price. */
  more?: readonly string[];
  /** Its score, in its band's colour. */
  voto?: number;
  /** The shut row's own strip at its foot (`energyStrip`): width in %, colour. */
  strip?: readonly { w: number; c: string }[];
};

export type VariantTile = VariantFace & {
  key: string;
  label: string;
  meta?: string;
  /**
   * Its drawing with its tool's mark: small it stands for the name, where no other chip of the
   * row has the same (`loneSymbols`); on, the name.
   */
  symbol?: GlyphOf;
  /** Under its name or its symbol (a session's sets). */
  marks?: ReactNode;
  /** A long press renames it: a refusal to show, or null (his §311). */
  onRename?: (name: string) => Promise<string | null>;
  /**
   * Its own colour (his 30 Nov and 1 Dec: a colour per brand, a shade of it per confezione):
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
  /**
   * Held, the row's «+» is its bin while it is typed (W-251): the caller deletes or archives it
   * and says so, with its «Annulla».
   */
  onRemove?: () => void;
  /**
   * Held, a tile with its own number's tile (`edit.own`) has this number typed in place of its
   * name (a confezione's grams, Q-463 (M1)).
   */
  size?: { value: number; label: string; save: (n: number) => Promise<string | null> };
  /** Drawn held for a photo (the gallery): it never takes the focus, so the page stays put. */
  held?: boolean;
  /** Not written yet (a barcode's preview, Q-464 (P1)): the «previsto» shape, VIS-22. */
  planned?: true;
};

type TileOwn =
  | "key"
  | "label"
  | "meta"
  | "onRename"
  | "onRemove"
  | "tint"
  | "planned"
  | keyof VariantFace;
/** A thing's own tile out of a larger variant (a box's brand): only what the row draws. */
export const variantTile = (x: Pick<VariantTile, TileOwn>): VariantTile => ({
  key: x.key,
  label: x.label,
  ...(x.values ? { values: x.values } : {}),
  ...(x.more ? { more: x.more } : {}),
  ...(x.voto !== undefined ? { voto: x.voto } : {}),
  ...(x.strip ? { strip: x.strip } : {}),
  ...(x.meta ? { meta: x.meta } : {}),
  ...(x.onRename ? { onRename: x.onRename } : {}),
  ...(x.onRemove ? { onRemove: x.onRemove } : {}),
  ...(x.tint ? { tint: x.tint } : {}),
  ...(x.planned ? { planned: x.planned } : {}),
});

/** Whether a tile opens when it is the one on: it has something to show small or open. */
const opens = (v: VariantTile) =>
  !!(v.values || v.more || v.strip || v.symbol) || v.voto !== undefined;

/** The tiles whose symbol, with its tool's mark, is no other's in the row: by key. */
export function loneSymbols(
  items: readonly Pick<VariantTile, "key" | "symbol">[],
): ReadonlySet<string> {
  const drawn = items.map((v) => {
    const r = v.symbol ? resolveGlyph(ICONS, v.symbol) : null;
    return r?.d ? r.d + "|" + (r.mark?.d ?? "") : null;
  });
  return new Set(
    items.flatMap((v, i) =>
      drawn[i] && drawn.indexOf(drawn[i]) === drawn.lastIndexOf(drawn[i]) ? [v.key] : [],
    ),
  );
}

/** What a tile shows: its name (or its symbol, small), its values, its score, strip and marks. */
function Face({
  v,
  on,
  lone,
  name = "k-kinname",
}: {
  v: VariantTile;
  on: boolean;
  lone: boolean;
  /** Its name's class: a place with its own chip's type has its own. */
  name?: string;
}) {
  return (
    <>
      {!on && lone && v.symbol ? (
        <Glyph of={v.symbol} size="m" decorative />
      ) : (
        // drawn anew when it opens or shuts: a line that rolled starts again from its first letter
        <span key={on ? "on" : "small"} className={name}>
          {v.label}
        </span>
      )}
      {v.meta && <span className="k-kinmeta">{v.meta}</span>}
      {[...(v.values ?? []), ...(on ? (v.more ?? []) : [])].map((x, i) => (
        <span key={i} className="k-kinmeta">
          {x}
        </span>
      ))}
      {v.voto !== undefined && (
        <b className="k-vn" style={{ color: F.judge(v.voto).tone }}>
          {v.voto}
        </b>
      )}
      {v.strip && v.strip.length > 0 && (
        <span className="k-ribbon" aria-hidden="true">
          {v.strip.map((s, i) => (
            <span key={i} style={{ width: s.w + "%", background: s.c }} />
          ))}
        </span>
      )}
      {v.marks}
    </>
  );
}

/** What a held tile types where its name is: a confezione's grams, a name, a number of its own. */
function heldEditor(v: VariantTile, renameLabel: string | undefined) {
  if (v.size)
    return numberEditor({
      value: v.size.value,
      aria: v.size.label,
      save: v.size.save,
      digits: 0,
      above: true,
    });
  if (v.edit && !v.edit.own)
    return numberEditor({ ...v.edit, aria: v.edit.label + ": " + WORDS.verbs.edit });
  return v.onRename
    ? nameEditor({ value: v.label, aria: renameLabel ?? v.label, save: v.onRename })
    : null;
}

/**
 * One variant's tile: a tap picks it, a hold types over its name (`HoldHead`'s way, his §241 (e)).
 * `onHeld` tells the row it is being typed, so its «+» is this tile's bin.
 */
export function VariantChip({
  v,
  on,
  onPick,
  renameLabel,
  lone = false,
  place,
  onHeld,
}: {
  v: VariantTile;
  on: boolean;
  onPick: () => void;
  renameLabel?: string;
  /** Its symbol is no other's in the row (`loneSymbols`): small, it stands for the name. */
  lone?: boolean;
  /** A place with its own chip's shape and hold (a live session's row): its class, its handlers. */
  place?: { className: string; handlers: object };
  onHeld?: (held: boolean) => void;
}) {
  const still = !!v.held;
  // a tile that can only go is held for its bin: nothing of it is typed
  const editor: ValueEditor<string> | ValueEditor<number> | null = place
    ? null
    : heldEditor(v, renameLabel);
  const edit = useValueEdit(editor as ValueEditor<string | number> | null, {
    of: v.edit && !v.edit.own ? ".k-kinmeta" : ".k-kinname",
    open: still,
    still,
    onOpen: () => onHeld?.(true),
    onDone: () => onHeld?.(false),
  });
  // nothing of it typed (a pack with no grams): the hold is for its bin alone
  const binOnly = !editor && !place && !!v.onRemove;
  const toBin = useHold(binOnly ? () => onHeld?.(true) : undefined);
  const holds = !!editor || binOnly;
  const tint = v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {};
  const held =
    (holds ? " k-hold" : "") + (edit.holding || toBin.holding ? " holding" : "");
  if (v.edit?.own)
    return (
      <>
        <button
          ref={edit.host}
          type="button"
          className={"k-chip k-hchip k-kin k-variant paired" + (on ? " on" : "") + held}
          aria-pressed={on}
          {...tint}
          {...toBin.handlers}
          {...edit.press(onPick)}
        >
          <span className="k-kinname">{v.label}</span>
        </button>
        <span
          className={"k-chip k-hchip k-kin k-variantprice k-editable" + (on ? " on" : "")}
          {...tint}
        >
          <MeasureNumber
            value={v.edit.value}
            label={v.edit.label}
            save={v.edit.save}
            {...(v.edit.digits !== undefined ? { digits: v.edit.digits } : {})}
            shown={v.meta ?? v.edit.own.none}
            tap
          />
        </span>
        {edit.field}
      </>
    );
  // the name its symbol stands for stays the button's own
  const named = lone && v.symbol && !on ? { "aria-label": v.label } : {};
  if (place)
    return (
      <button
        type="button"
        className={place.className}
        aria-pressed={on}
        {...named}
        {...place.handlers}
        onClick={onPick}
      >
        <Face v={v} on={on} lone={lone} name="n" />
      </button>
    );
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className={
          "k-chip k-hchip k-kin k-variant" +
          (opens(v) ? " opens" : "") +
          (on ? " on" : "") +
          (v.planned ? " planned" : "") +
          held
        }
        aria-pressed={on}
        {...named}
        {...tint}
        {...toBin.handlers}
        {...edit.press(onPick)}
      >
        <Face v={v} on={on} lone={lone} />
      </button>
      {edit.field}
    </>
  );
}

/** The least a bin is drawn, its icon and a finger's edge. */
const BIN_PX = 34;

/**
 * The bin brought in sight in a row scrolled sideways: beside the tile being typed, on the side
 * with more room, as narrow as that room; where the tile fills the row, over its far end (what
 * stood there is not seen while it is typed). Only a drawing: its place in the row stays, so no
 * tile moves.
 */
function showBin(row: HTMLElement, bin: HTMLElement) {
  const r = row.getBoundingClientRect();
  const b = bin.getBoundingClientRect();
  const t = row.querySelector("[data-under]")?.closest(".k-variant");
  const tile = t?.getBoundingClientRect();
  if (b.left >= r.left - 1 || !tile) return;
  const before = tile.left - r.left - 4;
  const after = r.right - tile.right - 4;
  const w = Math.min(b.width, Math.max(BIN_PX, before, after));
  const x = before >= Math.min(b.width, after) && before >= BIN_PX ? r.left : r.right - w;
  bin.style.transform = `translateX(${x - b.left}px)`;
  if (w >= b.width) return;
  bin.style.clipPath = `inset(0 ${b.width - w}px 0 0 round var(--r-control))`;
  bin.style.width = b.width + "px";
  bin.style.justifyContent = "flex-start";
  bin.style.paddingLeft = (w - 16) / 2 + "px";
}

export function VariantRow({
  items,
  on,
  onPick,
  onAdd,
  words,
  kind = "brands",
  find,
  wordless = false,
}: {
  /**
   * Its «+» looks among things that are there before it makes one (2026-12-24-recipe-rough, R2):
   * tapped, `node` opens in place under the row, no name asked in it.
   */
  find?: { open: boolean; onToggle: () => void; node?: ReactNode };
  /** The row empty, its wide «+» is its two icons alone. */
  wordless?: boolean;
  items: readonly VariantTile[];
  on: string | undefined;
  onPick: (key: string) => void;
  /** Makes one with that name; answers a refusal to show, or null. */
  onAdd?: (name: string) => Promise<string | null>;
  /** The row's name, its «+», the name field's placeholder; `rename` names a held tile's field. */
  words: { row: string; add: string; name: string; rename?: string };
  /**
   * What the row holds, its «+»'s icon: a brand a tag, a confezione the box (W-40 zone 2), a
   * meal's ways the meal's own.
   */
  kind?: "brands" | "packs" | "meals";
}) {
  const row = useRef<HTMLDivElement>(null);
  const slide = useRowSlide(row, on, !items.some(opens));
  const lone = loneSymbols(items);
  const { naming, setNaming, busy, error, setError, make: save } = useNaming(onAdd);
  // the tile being typed: the row's «+» is its bin meanwhile, in the same box
  const [held, setHeld] = useState(() => items.find((v) => v.held)?.key);
  const going = items.find((v) => v.key === held && v.onRemove);
  // held for its bin alone, a tap anywhere else puts the «+» back
  useAway(
    row,
    going && !heldEditor(going, words.rename) ? () => setHeld(undefined) : undefined,
  );
  const first = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const r = row.current;
    const b = first.current;
    if (!r || !b || !going) return;
    showBin(r, b);
    return () => b.removeAttribute("style");
  }, [!!going]);
  return (
    <div className="k-stack g1 k-kinrows">
      <div
        ref={row}
        className="k-hrow k-kinrow variants"
        role="group"
        aria-label={words.row}
        onClickCapture={slide}
      >
        {(onAdd || find) &&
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
          ) : going ? (
            <button
              ref={first}
              type="button"
              className="k-chip k-hchip k-kinadd k-binkey"
              aria-label={WORDS.verbs.delete + " " + going.label}
              // the field keeps the focus under the finger: leaving it would save
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setHeld(undefined);
                going.onRemove!();
              }}
            >
              <Glyph of={{ ui: "delete" }} decorative />
              {/* the «+»'s own width kept */}
              <Glyph
                of={kind === "meals" ? { kind: "meal", fam: "food" } : { ui: kind }}
                decorative
              />
            </button>
          ) : (
            <button
              type="button"
              className={"k-chip k-hchip k-kinadd" + (items.length === 0 ? " wide" : "")}
              aria-label={words.add}
              {...(find ? { "aria-expanded": find.open } : {})}
              onClick={() => (find ? find.onToggle() : setNaming(true))}
            >
              <Glyph of={{ ui: "add" }} decorative />
              <Glyph
                of={kind === "meals" ? { kind: "meal", fam: "food" } : { ui: kind }}
                decorative
              />
              {items.length === 0 && !wordless && <span>{words.add}</span>}
            </button>
          ))}
        {items.map((v) => (
          <VariantChip
            key={"v:" + v.key}
            v={v}
            on={v.key === on}
            lone={lone.has(v.key)}
            onPick={() => {
              setHeld(undefined);
              onPick(v.key);
            }}
            renameLabel={words.rename ?? words.name}
            onHeld={(h) => setHeld((k) => (h ? v.key : k === v.key ? undefined : k))}
          />
        ))}
      </div>
      {find?.open && find.node}
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
