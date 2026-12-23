"use client";
/**
 * VariantRow (PAT-103, ADR-0055; his §197): a thing's variants he picks — a food's brands — as one
 * sideways row of tiles in the box. «+» first,
 * as small as a chip; then a tile per variant, its name and a short value (€/kg), the one on in
 * its colour; a tap on another redraws the box with it. «+» opens a name field in the row
 * itself: Enter (or leaving it) makes the new one, Esc puts the «+» back; a refusal is written
 * under the row. A tile held (his §311: «si deve poter cambiare qualsiasi tile che apporta un
 * dato», «come per i titoli», PAT-13) is a field with its name where it was: Enter or leaving
 * renames it through `onRename`, Esc puts it back; a tap still picks. Held, a tile that can go
 * has its bin beside its field, the two in one frame of its colour (Q-463 (M1), Q-461 (A); his
 * W-163 «Non si possono eliminare singole marche o singole porzioni»): a brand's name and its
 * bin; a confezione's grams typed in its place, its price as it is, its bin. The kit knows no
 * type (PAT-81): words and callbacks come from the caller.
 *
 * Small, touched it opens (W-214, Q-646 (a)): a tile with `values` says its name cut short, those
 * values, its score and its strip; the one on, its whole name and `more` too. The tap is the
 * pick, so the one chosen is the one open; the row slides to keep it under the finger
 * (`row-slide.ts`). `VariantChip` is the one chip: a line's brands (`ChoiceList` `row`) and a
 * session's exercises (`LiveChips`, `place`) are drawn by it too.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useAway } from "./away";
import { useFieldSave } from "./field-save";
import { F } from "./format";
import { holdDown, useHold } from "./hold";
import { useNaming } from "./ListHead";
import { Glyph } from "./Glyph";
import { resolveGlyph, type GlyphOf } from "./glyph";
import { ICONS } from "./icons.generated";
import { MeasureNumber } from "./MeasureNumber";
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
   * Held, its bin stands beside its field (Q-463 (M1)): the caller deletes or archives it and
   * says so, with its «Annulla».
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

/**
 * A held tile's field and its bin as one thing (Q-461 (A) «Cornice»): one frame in the tile's
 * colour, never narrower than the tile was (PAT-13 R1).
 */
function Held({
  tint,
  was,
  still,
  onAway,
  children,
}: {
  tint: string | undefined;
  /** The chip's own width, px: a narrower frame would pull back a row scrolled to its end. */
  was: number;
  still: boolean;
  /** A tap elsewhere shuts the frame, unless its field is being typed in (leaving it saves). */
  onAway: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLSpanElement>(null);
  // Only shown (Q-583 (a)): while the finger of the hold that opened it is still down, nothing in
  // the frame can take the focus. Just before its own long press a phone puts the focus on what
  // is under the finger — here the name's field, and the keyboard rose (his S22, fourth try, 3 of
  // 4); or the bin, and the frame then counted as typed in.
  const [pressed, setPressed] = useState(() => !still && holdDown());
  useEffect(() => {
    if (!pressed) return;
    const lifted = () => setPressed(false);
    document.addEventListener("pointerup", lifted, true);
    document.addEventListener("pointercancel", lifted, true);
    return () => {
      document.removeEventListener("pointerup", lifted, true);
      document.removeEventListener("pointercancel", lifted, true);
    };
  }, [pressed]);
  useAway(
    box,
    still
      ? undefined
      : () => {
          const at = document.activeElement;
          if (!(at instanceof HTMLInputElement && box.current?.contains(at))) onAway();
        },
  );
  return (
    <span
      ref={box}
      className="k-held"
      role="group"
      inert={pressed}
      {...(tint || was
        ? {
            style: {
              ...(tint ? { "--kin": tint } : {}),
              ...(was ? { "--was": was + "px" } : {}),
            } as CSSProperties,
          }
        : {})}
    >
      {children}
    </span>
  );
}

/** The bin of a held tile: the field keeps the focus under the finger (leaving it would save). */
function Bin({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      className="k-chip k-hchip k-binkey"
      aria-label={WORDS.verbs.delete + " " + label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onRemove}
    >
      <Glyph of={{ ui: "delete" }} decorative />
    </button>
  );
}

/** A held tile's own number typed where its name was (a confezione's grams). */
function SizeField({
  size,
  close,
}: {
  size: NonNullable<VariantTile["size"]>;
  close: () => void;
}) {
  const opened = F.input(size.value, 0);
  const field = useFieldSave({
    value: size.value,
    opened,
    parse: (raw) => {
      const n = Number(raw.trim().replace(",", "."));
      return Number.isFinite(n) && n > 0 ? { ok: n } : { refused: WORDS.form.number };
    },
    save: size.save,
    close,
  });
  return (
    <input
      className="k-kinnew k-variantname"
      type="text"
      inputMode="decimal"
      defaultValue={opened}
      aria-label={size.label}
      onFocus={(e) => e.currentTarget.select()}
      {...field}
      // its frame holds its price and its bin too: nothing takes the focus (Q-583 (a))
      autoFocus={false}
    />
  );
}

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

/** One variant's tile: a tap picks it, a hold renames it (`HoldHead`'s way, his §241 (e)). */
export function VariantChip({
  v,
  on,
  onPick,
  renameLabel,
  lone = false,
  place,
}: {
  v: VariantTile;
  on: boolean;
  onPick: () => void;
  renameLabel?: string;
  /** Its symbol is no other's in the row (`loneSymbols`): small, it stands for the name. */
  lone?: boolean;
  /** A place with its own chip's shape and hold (a live session's row): its class, its handlers. */
  place?: { className: string; handlers: object };
}) {
  const still = !!v.held;
  const [editing, setEditing] = useState(still);
  // a tile with its number's own tile is held for its size or its bin; the others for any of theirs
  const holds = v.edit?.own ? v.size || v.onRemove : v.onRename || v.edit || v.onRemove;
  const chip = useRef<HTMLButtonElement>(null);
  const [was, setWas] = useState(0);
  const { holding, handlers } = useHold(
    holds
      ? () => {
          setWas(chip.current?.offsetWidth ?? 0);
          setEditing(true);
        }
      : undefined,
  );
  const tint = v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {};
  // its price tapped while it is held: the frame shuts and the price's own field opens
  const [pricing, setPricing] = useState(false);
  const bin = v.onRemove && (
    <Bin
      label={v.label}
      onRemove={() => {
        setEditing(false);
        v.onRemove!();
      }}
    />
  );
  const field = useFieldSave({
    value: v.label,
    // an empty name puts the old one back
    parse: (raw) => ({ ok: raw.trim() || v.label }),
    save: v.onRename ?? (() => Promise.resolve(null)),
    close: () => setEditing(false),
  });
  if (v.edit?.own && editing)
    return (
      <Held tint={v.tint} was={was} still={still} onAway={() => setEditing(false)}>
        {v.size ? (
          <SizeField size={v.size} close={() => setEditing(false)} />
        ) : (
          <button
            type="button"
            className="k-chip k-hchip k-kin k-variant paired"
            onClick={() => setEditing(false)}
          >
            <span className="k-kinname">{v.label}</span>
          </button>
        )}
        <button
          type="button"
          className={"k-chip k-hchip k-kin k-variantprice k-editable" + (on ? " on" : "")}
          aria-label={v.edit.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setEditing(false);
            setPricing(true);
          }}
        >
          {v.meta ?? v.edit.own.none}
        </button>
        {bin}
      </Held>
    );
  if (v.edit?.own)
    return (
      <>
        <button
          ref={chip}
          type="button"
          className={
            "k-chip k-hchip k-kin k-variant paired" +
            (on ? " on" : "") +
            (holds ? " k-hold" : "") +
            (holding ? " holding" : "")
          }
          aria-pressed={on}
          onClick={onPick}
          {...tint}
          {...handlers}
        >
          <span className="k-kinname">{v.label}</span>
        </button>
        <span
          className={"k-chip k-hchip k-kin k-variantprice k-editable" + (on ? " on" : "")}
          {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
        >
          <MeasureNumber
            value={v.edit.value}
            label={v.edit.label}
            save={v.edit.save}
            {...(v.edit.digits !== undefined ? { digits: v.edit.digits } : {})}
            shown={v.meta ?? v.edit.own.none}
            tap
            {...(pricing ? { open: true, onDone: () => setPricing(false) } : {})}
          />
        </span>
      </>
    );
  if (editing && v.edit)
    return (
      <MeasureNumber {...v.edit} shown={null} open onDone={() => setEditing(false)} />
    );
  if (editing) {
    const name = v.onRename ? (
      <input
        className="k-kinnew k-variantname"
        type="text"
        defaultValue={v.label}
        aria-label={renameLabel ?? v.label}
        {...(was && !bin ? { style: { "--was": was + "px" } as CSSProperties } : {})}
        onFocus={(e) => e.currentTarget.select()}
        {...field}
        // alone it is typed at once; with its bin beside it, only shown (Q-583 (a))
        autoFocus={!still && !bin}
      />
    ) : (
      <button
        type="button"
        className="k-chip k-hchip k-kin k-variant"
        onClick={() => setEditing(false)}
      >
        <span className="k-kinname">{v.label}</span>
      </button>
    );
    return bin ? (
      <Held tint={v.tint} was={was} still={still} onAway={() => setEditing(false)}>
        {name}
        {bin}
      </Held>
    ) : (
      name
    );
  }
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
    <button
      ref={chip}
      type="button"
      className={
        "k-chip k-hchip k-kin k-variant" +
        (opens(v) ? " opens" : "") +
        (on ? " on" : "") +
        (v.planned ? " planned" : "") +
        (holds ? " k-hold" : "") +
        (holding ? " holding" : "")
      }
      aria-pressed={on}
      {...named}
      onClick={onPick}
      {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
      {...handlers}
    >
      <Face v={v} on={on} lone={lone} />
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
  return (
    <div className="k-stack g1 k-kinrows">
      <div
        ref={row}
        className="k-hrow k-kinrow variants"
        role="group"
        aria-label={words.row}
        onClickCapture={slide}
      >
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
              <Glyph
                of={kind === "meals" ? { kind: "meal", fam: "food" } : { ui: kind }}
                decorative
              />
              {items.length === 0 && <span>{words.add}</span>}
            </button>
          ))}
        {items.map((v) => (
          <VariantChip
            key={"v:" + v.key}
            v={v}
            on={v.key === on}
            lone={lone.has(v.key)}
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
