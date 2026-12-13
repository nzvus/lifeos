"use client";
/**
 * A misura's number edited where it is (PAT-13; his §197: «la modifica in place dei macro»): a
 * long press (his §241 (e), `useHold`; the keyboard: Enter or the menu key) turns it into a field
 * with its value — a tap is the tile's own (it picks); Enter or leaving saves through `save`, which answers
 * a refusal (kept in the field, marked) or null; Esc puts it back. The caller says «Salvato ·
 * Annulla» (PAT-21). Like the ingredients' amounts in `IngredientTable`.
 *
 * `tap` (PAT-13 R6, Q-391 (B); his W-123: «se tocco troppo non mi fa modificare»): in a tile
 * whose tap picks nothing (`.k-editable`, a fact's tile) the tap itself opens the field, and a
 * hold is the caller's (`onHold`: its «cos'è», W-124).
 */
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FitLine } from "./FitLine";
import { useFieldSave } from "./field-save";
import { useHold } from "./hold";
import { F } from "./format";
import { WORDS } from "./words";

export function MeasureNumber({
  value,
  shown,
  label,
  save,
  open = false,
  digits = 1,
  still = false,
  tap = false,
  onHold,
  onDone,
}: {
  value: number;
  /** The number as the cell shows it (`NumUnit`). */
  shown: ReactNode;
  /** Its name for a screen reader («Proteine»). */
  label: string;
  save: (value: number) => Promise<string | null>;
  /** Decimals the field starts with (a factor «0,75», a price «1,36»: 2); left as it opened, nothing is saved. */
  digits?: number;
  /** Already a field (its cell was held, `MisuraCell`); `onDone` when it shuts. */
  open?: boolean;
  /** Drawn open for a photo (the gallery): it never takes the focus, so the page stays put. */
  still?: boolean;
  /** A tap opens the field (a tile that picks nothing); else a hold does. */
  tap?: boolean;
  /** With `tap`: what a hold does (the tile's «cos'è»). */
  onHold?: () => void;
  onDone?: () => void;
}) {
  const [editing, setEditingRaw] = useState(open);
  // the number's own box, measured as it turns into a field: the field takes exactly it, so the
  // tile never changes size (his W-92: «non dovrebbe mai accadere»)
  const shownBox = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const setEditing = (on: boolean) => {
    const r = shownBox.current?.getBoundingClientRect();
    if (on && r) setBox({ w: r.width, h: r.height });
    setEditingRaw(on);
    if (!on) onDone?.();
  };
  const { holding, handlers } = useHold(tap ? onHold : () => setEditing(true));
  const opened = Number.isFinite(value) ? F.input(value, digits) : "";
  const field = useFieldSave({
    value,
    opened,
    parse: (raw) => {
      const n = Number(raw.trim().replace(",", "."));
      return raw.trim() === "" || !Number.isFinite(n) || n < 0
        ? { refused: WORDS.form.number }
        : { ok: n };
    },
    save,
    close: () => setEditing(false),
  });
  const aria = label + ": " + WORDS.verbs.edit;
  if (!editing)
    return (
      <button
        ref={shownBox}
        type="button"
        className={
          "k-misnum" +
          (tap ? " k-tap" : "") +
          (!tap || onHold ? " k-hold" : "") +
          (holding ? " holding" : "")
        }
        aria-label={aria}
        {...handlers}
        // held: a finger's tap is not an edit (it would be a pick); the keyboard's Enter is (detail 0)
        onClick={(e) => (tap || e.detail === 0) && setEditing(true)}
      >
        {shown}
      </button>
    );
  return (
    <input
      className={"k-misin" + (box ? " fit" : "")}
      {...(box
        ? { style: { "--mw": box.w + "px", "--mh": box.h + "px" } as CSSProperties }
        : {})}
      inputMode="decimal"
      defaultValue={opened}
      aria-label={aria}
      {...field}
      autoFocus={!still}
    />
  );
}

/**
 * A misura's tile as a button (a cell, a macro's ring, W-46 Q-213 (a)): a tap is the caller's
 * (it picks); with an editor, a long press turns its number into a field (`editing`), the tile
 * then a group, since a field cannot sit in a button.
 */
export function useMeasureHold(editor: { value: number } | null) {
  const [editing, setEditing] = useState(false);
  const { holding, handlers } = useHold(editor ? () => setEditing(true) : undefined);
  const button = (
    className: string,
    aria: string,
    pressed?: boolean,
    onClick?: () => void,
  ) => ({
    type: "button" as const,
    className: className + (editor ? " k-hold" + (holding ? " holding" : "") : ""),
    "aria-label": aria,
    ...handlers,
    ...(onClick ? { onClick } : {}),
    ...(pressed !== undefined ? { "aria-pressed": pressed } : {}),
  });
  return { editing: !!editor && editing, done: () => setEditing(false), button };
}

/**
 * A misura's cell (his §172, §197): a button that picks it; editable, a long press makes its
 * number a field where it is (his §241 (e)), the cell then a group (a field cannot sit in a button).
 */
export function MeasureCell({
  className,
  field,
  style,
  aria,
  pressed,
  onClick,
  editor,
  glyph,
  num,
  verdict,
  under,
  children,
}: {
  className: string;
  /** The value it shows, for a preview's marks (`Preview`, Q-464 (P1)). */
  field?: string;
  style?: CSSProperties | undefined;
  aria: string;
  pressed?: boolean;
  onClick?: () => void;
  editor: {
    value: number;
    label: string;
    save: (n: number) => Promise<string | null>;
  } | null;
  /**
   * A second number after a slash (zuccheri under carboidrati, saturi under grassi; W-40 zone 4):
   * held, the cell opens its own number as a field and this one as a number held in turn.
   */
  under?: {
    value: number;
    shown: ReactNode;
    label: string;
    save: (n: number) => Promise<string | null>;
  } | null;
  glyph: ReactNode;
  num: ReactNode;
  verdict: ReactNode;
  children: ReactNode;
}) {
  const hold = useMeasureHold(editor);
  if (!editor || !hold.editing)
    return (
      <button
        {...hold.button(className, aria, pressed, onClick)}
        style={style}
        data-f={field}
      >
        <FitLine className="k-line g1">
          {glyph}
          {num}
          {verdict}
        </FitLine>
        {children}
      </button>
    );
  return (
    <div
      className={className + " editable"}
      style={style}
      role="group"
      aria-label={aria}
      data-f={field}
    >
      <FitLine className="k-line g1">
        {glyph}
        <MeasureNumber {...editor} shown={num} open onDone={hold.done} />
        {under && (
          <span className="k-meta k-nowrap">
            /{" "}
            <MeasureNumber
              value={under.value}
              shown={under.shown}
              label={under.label}
              save={under.save}
            />
          </span>
        )}
        {verdict}
      </FitLine>
      {children}
    </div>
  );
}
