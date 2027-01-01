"use client";
/**
 * VariantRow (PAT-103, ADR-0055; his §197): a thing's variants he picks — a food's brands — as one
 * sideways row of tiles in the box. «+» first,
 * as small as a chip; then a tile per variant, its name and a short value (€/kg), the one on in
 * its colour; a tap on another redraws the box with it. «+» opens a name field in the row
 * itself: Enter (or leaving it, its box or the page) makes the new one, Esc puts the «+» back; a
 * refusal is written under the row. A tile with more to say grows where it stands (W-273 (3), the
 * user's way A): the tap picks it and opens one thin line under it (`VariantPart`) with its name or
 * its weight, its price and its bin; a hold is the same door, a name's field open at once.
 * The kit knows no type (PAT-81): words and callbacks come from the caller.
 *
 * Small, touched it opens (W-214, Q-646 (a)): a tile with `values` says its name cut short, those
 * values, its score and its strip; the one on, its whole name and `more` too. The tap is the
 * pick, so the one chosen is the one open; the row slides to keep it under the finger
 * (`row-slide.ts`). `VariantChip` is the one chip: a line's brands (`ChoiceList` `row`) and a
 * session's exercises (`LiveChips`, `place`) are drawn by it too.
 */
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { F } from "./format";
import { useGrown } from "./grown";
import { useHold } from "./hold";
import { useNaming } from "./ListHead";
import { Glyph } from "./Glyph";
import { resolveGlyph, type GlyphOf } from "./glyph";
import { ICONS } from "./icons.generated";
import { useRowSlide } from "./row-slide";
import { rowBefore } from "./shut-outside";
import { useWaits } from "./waits";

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
  /** Its name, typed in its grown part: a refusal to show, or null (his §311). */
  onRename?: (name: string) => Promise<string | null>;
  /**
   * Its own colour (his 30 Nov and 1 Dec: a colour per brand, a shade of it per confezione):
   * its stripe, and its fill when on. A CSS colour from the caller (PAT-81).
   */
  tint?: string;
  /** Its price, typed in its grown part (his Q-52 (a), Q-437 (a)); `none`: said with none yet. */
  edit?: {
    value: number;
    label: string;
    /** Decimals its field opens with (a price: 2). */
    digits?: number;
    none: string;
    save: (n: number) => Promise<string | null>;
  };
  /** Its barcode (a confezione's, FD-03): the box's band shows it when this one is picked. */
  code?: string;
  /** Its bin, in its grown part (his W-163): the caller deletes or archives it, with «Annulla». */
  onRemove?: () => void;
  /** Its weight, typed in its grown part in place of a name (a confezione's grams, Q-463 (M1)). */
  size?: { value: number; label: string; save: (n: number) => Promise<string | null> };
  /** Drawn grown for a photo (the gallery). */
  open?: boolean;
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

/** A tile's text typed anew: drawn while the caller still says the old one; null when refused. */
export type Saved = { key: string; at: "label" | "meta"; from: string; now: string };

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
      {(v.meta ?? v.edit) && <span className="k-kinmeta">{v.meta ?? v.edit?.none}</span>}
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

/** Whether a tile has more to say or to change: it grows (W-273). */
const grows = (v: VariantTile) => !!(v.onRename || v.onRemove || v.size || v.edit);

/**
 * One variant's tile: a tap picks it; where it has more to say the tile grows in place, and a hold
 * is the same door (`useGrown`, W-273 (3)): the caller says how. Grown, it says icon and name.
 */
export function VariantChip({
  v,
  on,
  onPick,
  lone = false,
  place,
  icon,
  told,
  grow,
}: {
  v: VariantTile;
  on: boolean;
  onPick: () => void;
  /** Its symbol is no other's in the row (`loneSymbols`): small, it stands for the name. */
  lone?: boolean;
  /** A place with its own chip's shape and hold (a live session's row): its class, its handlers. */
  place?: { className: string; handlers: object };
  /** What it is, on the grown tile; `shut`: on the shut one too (a pack, that has no name). */
  icon?: { of: GlyphOf; shut?: boolean };
  /** It has a sign to say when it is touched: whether that is said now (PAT-115). */
  told?: boolean | undefined;
  grow?:
    | { on: boolean; tile: object; hold?: (() => void) | undefined; name?: string }
    | undefined;
}) {
  const hold = useHold(grow?.hold);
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
      type="button"
      className={
        "k-chip k-hchip k-kin k-variant" +
        (opens(v) ? " opens" : "") +
        (on ? " on" : "") +
        (v.planned ? " planned" : "") +
        (grow?.hold ? " k-hold" : "") +
        (grow?.on ? " k-grown" : "")
      }
      aria-pressed={on}
      {...(grow || told !== undefined ? { "aria-expanded": grow?.on || !!told } : {})}
      {...named}
      {...(v.tint ? { style: { "--kin": v.tint } as CSSProperties } : {})}
      {...grow?.tile}
      {...hold}
      onClick={onPick}
    >
      {icon?.shut && <Glyph of={icon.of} size="xs" decorative />}
      <Face v={v} on={on} lone={lone} />
      {/* over its own face, which keeps the tile's width: nothing beside it moves */}
      {grow?.on && (
        <span className="k-grownname" aria-hidden="true">
          {icon && <Glyph of={icon.of} size="s" decorative />}
          {grow.name !== "" && <span className="k-kinname">{grow.name ?? v.label}</span>}
        </span>
      )}
    </button>
  );
}

const ICON = {
  brands: { ui: "brands" },
  packs: { ui: "packs" },
  meals: { kind: "meal", fam: "food" },
} as const satisfies Record<string, GlyphOf>;

export function VariantRow({
  items,
  on,
  onPick,
  onAdd,
  words,
  kind = "brands",
  still = false,
}: {
  items: readonly VariantTile[];
  on: string | undefined;
  /** The tile tapped; the one on: its pick is taken off. */
  onPick: (key: string) => void;
  /** Makes one with that name; answers a refusal to show, or null. */
  onAdd?: (name: string) => Promise<string | null>;
  /**
   * The row's name, its «+», the name field's placeholder; `rename` names a tile's own field; `all`,
   * what is seen with none picked: the key that takes the pick off, where that shows something else.
   */
  words: { row: string; add: string; name: string; rename?: string; all?: string };
  /**
   * What the row holds, its «+»'s icon: a brand a tag, a confezione the box (W-40 zone 2), a
   * meal's ways the meal's own.
   */
  kind?: "brands" | "packs" | "meals";
  /** Only shown: nothing picks nor grows. */
  still?: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  const slide = useRowSlide(row, on, !items.some(opens));
  const lone = loneSymbols(items);
  const { naming, setNaming, busy, error, setError, make: save } = useNaming(onAdd);
  // the new one's name, made once: a page left or a box taken off says no blur (PAT-13)
  const typing = useWaits<string>((name) => void save(name));
  const named = (name: string) => {
    typing.drop();
    void save(name);
  };
  const grown = useGrown(items.find((v) => v.open)?.key);
  // held, a tile whose one value is its name has its field open at once (law 3)
  const [held, setHeld] = useState<string | null>(null);
  const open = items.find((v) => v.key === grown.key);
  // the pick just taken off by its key: what is seen now is said, till a tap elsewhere (PAT-115)
  const [told, setTold] = useState(false);
  // a tile not written yet, touched: its dashed edge is said, where it is only shown too
  const [fresh, setFresh] = useState<string | null>(null);
  const New = grown.inside && items.find((v) => v.planned && v.key === fresh);
  const Sign = told && on === undefined && !open && grown.inside?.InfoTile;
  const Part = grown.inside?.VariantPart;
  // typed in the part and not yet the caller's: the shut tile says it at once (PAT-13)
  const [saved, setSaved] = useState<Saved | null>(null);
  const seen = (v: VariantTile): VariantTile =>
    saved && v.key === saved.key && v[saved.at] === saved.from
      ? { ...v, [saved.at]: saved.now }
      : v;
  const icon = { of: ICON[kind], ...(kind === "packs" ? { shut: true } : {}) };
  const press = (v: VariantTile, byHold: boolean) => {
    if (!byHold) setFresh((was) => (v.planned && was !== v.key ? v.key : null));
    if (still) return;
    setTold(false);
    // a finger's hold takes no focus: what is being typed is saved before its field goes
    if (document.activeElement?.matches("input.k-misin"))
      (document.activeElement as HTMLElement).blur();
    if (v.key !== on) onPick(v.key);
    if (!grows(v)) return;
    setHeld(byHold && !v.size && !v.edit && v.onRename ? v.key : null);
    if (!byHold || grown.key !== v.key) grown.toggle(v.key);
  };
  return (
    <div className="k-stack g1 k-kinrows">
      <div
        ref={row}
        className={"k-hrow k-kinrow variants" + (open && Part ? " grown" : "")}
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
              onChange={(e) => typing.keep(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") named(e.currentTarget.value);
                if (e.key === "Escape") {
                  typing.drop();
                  setNaming(false);
                  setError(null);
                }
              }}
              onBlur={(e) => named(e.currentTarget.value)}
            />
          ) : (
            <button
              type="button"
              className={"k-chip k-hchip k-kinadd" + (items.length === 0 ? " wide" : "")}
              aria-label={words.add}
              onClick={() => setNaming(true)}
            >
              <Glyph of={{ ui: "add" }} decorative />
              <Glyph of={ICON[kind]} decorative />
              {/* a dish's: its two icons alone say it */}
              {items.length === 0 && kind !== "meals" && <span>{words.add}</span>}
            </button>
          ))}
        {items.map((v) => (
          <VariantChip
            key={"v:" + v.key}
            v={seen(v)}
            on={v.key === on}
            lone={lone.has(v.key)}
            icon={icon}
            // with nothing to grow a tap on the one that is on takes its pick off
            onPick={() => press(v, false)}
            told={v.planned && fresh === v.key}
            grow={
              still || !grows(v)
                ? undefined
                : {
                    on: open?.key === v.key && !!Part,
                    tile: grown.tile(v.key),
                    hold: () => press(v, true),
                    // its weight is in the part, never said twice
                    ...(kind === "packs" ? { name: "" } : {}),
                  }
            }
          />
        ))}
      </div>
      {open && Part && (
        <Part
          key={open.key}
          grown={grown}
          v={open}
          rename={words.rename ?? words.name}
          typing={held === open.key}
          onSaved={setSaved}
          all={
            words.all && open.key === on
              ? {
                  label: words.all,
                  // the mean's sign only where a mean is what is shown
                  of:
                    kind === "packs"
                      ? ICON.brands
                      : items.length > 1
                        ? { ui: "mean" }
                        : { fam: "food" },
                  run: () => {
                    onPick(open.key);
                    setTold(true);
                  },
                }
              : undefined
          }
        />
      )}
      {New && grown.inside && (
        <grown.inside.InfoTile
          {...grown.inside.rowSaid({ sign: "new", of: kind, name: New.label })}
          explain={{ open: true }}
          shut={{ run: () => setFresh(null), keep: () => row.current }}
        />
      )}
      {Sign && grown.inside && (
        <Sign
          {...grown.inside.pickOffSaid(
            kind,
            items.map((v) => ({ name: v.label, shown: v.values?.[0] })),
          )}
          explain={{}}
          shut={{ run: () => setTold(false), keep: rowBefore() }}
        />
      )}
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
