"use client";
/**
 * PackRow (FD-01, OBJ-24, Q-134 (a), his W-23 «confezioni»): a marca's confezioni as one sideways
 * row, one tile each — never three loose tiles per pack. A tile, like the box's fact tiles (his
 * §218): small above, its barcode (or the row's word when it has none); under it its size · its
 * price · its €/kg. Size and price are edited where they are (PAT-13, held: `MisuraNumber`); a
 * pack with no size asks «? g» (FD-01: never a word in place of the size); €/kg is computed,
 * never typed. The small line held shows the actions of every thing in place (PAT-19, PAT-20:
 * archivia · elimina), a tap on one runs it; held again they go. «+» first, at the head (VIS-110),
 * a size typed in place makes one (ACT-31; the kit's add tile, PAT-109, replaces it in round 2).
 * The kit knows no type (PAT-81): words and callbacks come from the caller.
 */
import { useState } from "react";
import { Glyph } from "./Glyph";
import { MisuraNumber } from "./MisuraNumber";
import { useHold } from "./hold";

export type PackTile = {
  key: string;
  /** Its barcode as printed, if it has one. */
  code?: string;
  /** Its size: the number (null: not known) and the unit («g», «ml»). */
  size: number | null;
  unit: string;
  /** As shown («750 g»). */
  sizeShown: string;
  /** Its price as shown («5,00 €») and its number in €; none: «—». */
  price?: { value: number; shown: string };
  /** Its €/kg as shown, computed by the caller from size and price. */
  perKg?: string;
  saveSize?: (n: number) => Promise<string | null>;
  savePrice?: (n: number) => Promise<string | null>;
  /** Its actions held (archivia · elimina): the words and what each does. */
  actions?: readonly { key: string; label: string; run: () => void; danger?: boolean }[];
  /** Its actions drawn shown (the gallery's held state). */
  acting?: boolean;
};

function Pack({ p, words }: { p: PackTile; words: PackWords }) {
  const [acting, setActing] = useState(!!p.acting);
  const { holding, handlers } = useHold(
    p.actions?.length ? () => setActing((a) => !a) : undefined,
  );
  const size =
    p.size === null ? (
      <span className="k-factv ask">{"? " + p.unit}</span>
    ) : (
      <span className="k-factv">{p.sizeShown}</span>
    );
  const price = <span className="k-factv">{p.price?.shown ?? "—"}</span>;
  return (
    <div
      className={"k-pack" + (acting ? " acting" : "")}
      role="group"
      aria-label={p.sizeShown}
    >
      <button
        type="button"
        className={
          "k-packcode" +
          (p.actions?.length ? " k-hold" : "") +
          (holding ? " holding" : "")
        }
        aria-label={(p.code ?? words.pack) + (p.actions?.length ? ", " + words.held : "")}
        aria-expanded={p.actions?.length ? acting : undefined}
        {...handlers}
        onClick={(e) => e.detail === 0 && p.actions?.length && setActing((a) => !a)}
      >
        {p.code ?? words.pack}
      </button>
      <span className="k-packvals">
        {p.saveSize ? (
          <MisuraNumber
            value={p.size ?? 0}
            shown={size}
            label={words.size}
            save={p.saveSize}
          />
        ) : (
          size
        )}
        {p.savePrice && p.size !== null ? (
          <MisuraNumber
            value={p.price?.value ?? 0}
            shown={price}
            label={words.price}
            save={p.savePrice}
          />
        ) : (
          price
        )}
        {p.perKg && <span className="k-kinmeta">{p.perKg}</span>}
      </span>
      {acting && (
        <span className="k-packacts">
          {p.actions!.map((a) => (
            <button
              key={a.key}
              type="button"
              className={"k-chip" + (a.danger ? " danger" : "")}
              onClick={() => {
                setActing(false);
                a.run();
              }}
            >
              {a.label}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}

export type PackWords = {
  /** The row's name; also a pack's line when it has no barcode («Confezione»). */
  row: string;
  pack: string;
  add: string;
  size: string;
  price: string;
  /** Said after a held line («tieni premuto per archiviare o eliminare»). */
  held: string;
};

export function PackRow({
  items,
  onAdd,
  unit,
  words,
}: {
  items: readonly PackTile[];
  /** A size typed in the «+» makes one; a refusal to show, or null. */
  onAdd?: (size: number) => Promise<string | null>;
  /** The marca's unit, for the «+»'s field. */
  unit: string;
  words: PackWords;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="k-hrow k-kinrow k-packs" role="group" aria-label={words.row}>
      {onAdd &&
        (adding ? (
          <span className="k-pack">
            <span className="k-factlabel">{words.add}</span>
            <MisuraNumber
              value={0}
              shown={<span className="k-factv">{"? " + unit}</span>}
              label={words.size}
              open
              save={onAdd}
              onDone={() => setAdding(false)}
            />
          </span>
        ) : (
          <button
            type="button"
            className="k-chip k-hchip k-kinadd"
            aria-label={words.add}
            onClick={() => setAdding(true)}
          >
            <Glyph of={{ ui: "add" }} decorative />
          </button>
        ))}
      {items.map((p) => (
        <Pack key={p.key} p={p} words={words} />
      ))}
    </div>
  );
}
