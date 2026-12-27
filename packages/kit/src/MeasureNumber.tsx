"use client";
/**
 * A measure's number edited where it is (PAT-13; his §197: «la modifica in place dei macro»), on
 * the one engine (`useValueEdit`, W-251): a long press, a right click or Enter turns it into a
 * field with its value, over the number itself — the tile never moves; Enter or leaving saves,
 * the new number shows at once, a refusal puts the old one back and says why; Esc puts it back.
 * The caller says «Salvato · Annulla» (PAT-21).
 *
 * `tap` (PAT-13 R6, Q-391 (B); his W-123: «se tocco troppo non mi fa modificare»): in a tile
 * whose tap picks nothing (`.k-editable`, a fact's tile) the tap opens the field as well.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { FitLine } from "./FitLine";
import { numberEditor, useValueEdit } from "./value-edit";
import { WORDS } from "./words";

export function MeasureNumber({
  value,
  shown,
  label,
  aria: named,
  save,
  open = false,
  digits,
  above,
  grouped,
  still = false,
  tap = false,
  className = "k-misnum",
  onOpen,
  onDone,
}: {
  value: number;
  /** The number as the cell shows it (`NumUnit`). */
  shown: ReactNode;
  /** Its name for a screen reader («Proteine»). */
  label: string;
  /** The whole of what a screen reader says, when «<label>: Modifica» is not it. */
  aria?: string;
  save: (value: number) => Promise<string | null>;
  /** Decimals the field starts with (a factor «0,75», a price «1,36»: 2); left as it opened, nothing is saved. */
  digits?: number;
  /** 0 is refused too (a line's weight). */
  above?: boolean;
  /** «1.000» is a thousand (`typedNumber`): a weight in grams. */
  grouped?: boolean | undefined;
  /** Already a field: the number to type first. */
  open?: boolean;
  /** Drawn open for a photo (the gallery): it never takes the focus, so the page stays put. */
  still?: boolean;
  /** A tap opens the field too (a tile that picks nothing); a hold always does. */
  tap?: boolean;
  /** A number with its place's own shape (a line's amount: its whole cell). */
  className?: string;
  onOpen?: () => void;
  onDone?: () => void;
}) {
  const aria = named ?? label + ": " + WORDS.verbs.edit;
  const edit = useValueEdit(numberEditor({ value, aria, save, digits, above, grouped }), {
    tap,
    open,
    still,
    onOpen,
    onDone,
    // the number alone: its button keeps its marks (a corner, a dashed line)
    of: typeof shown === "string" ? undefined : ":scope > *",
  });
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className={
          className + (tap ? " k-tap" : " k-hold") + (edit.holding ? " holding" : "")
        }
        aria-label={aria}
        {...edit.press()}
      >
        {shown}
      </button>
      {edit.field}
    </>
  );
}

/** A measure's number and its save, for a tile held to edit it. */
export type MeasureEditor = {
  value: number;
  label: string;
  /** «1.000» is a thousand (`typedNumber`): kcal, a micro counted in hundreds. */
  grouped?: boolean | undefined;
  save: (n: number) => Promise<string | null>;
} | null;

/** The engine's editor of a measure in a tile. */
export const measureEditor = (e: MeasureEditor) =>
  e && numberEditor({ ...e, aria: e.label + ": " + WORDS.verbs.edit });

/**
 * A measure's cell (his §172, §197): a button that picks it; editable, a long press makes its
 * number a field where it is (his §241 (e)); its second number, after the slash, held in turn.
 */
export function MeasureCell({
  className,
  field,
  style,
  aria,
  pressed,
  expanded,
  onClick,
  editor,
  no,
  glyph,
  num,
  verdict,
  under,
  tap,
  children,
}: {
  /** A tap types it: it has nothing to say yet (a number asked for). */
  tap?: boolean;
  className: string;
  /** The value it shows, for a preview's marks (`Preview`, Q-464 (P1)). */
  field?: string;
  style?: CSSProperties | undefined;
  aria: string;
  pressed?: boolean;
  expanded?: boolean | undefined;
  onClick?: () => void;
  editor: MeasureEditor;
  /** Not his to type (a sum): what a hold says (W-251). */
  no?: string | null | undefined;
  /** A second number after a slash (sugars under carbs, saturi under fat; W-40 zone 4). */
  under?: (NonNullable<MeasureEditor> & { shown: ReactNode }) | null;
  glyph: ReactNode;
  num: ReactNode;
  verdict: ReactNode;
  children: ReactNode;
}) {
  // which number the hold edits: the one under the finger
  const [second, setSecond] = useState(false);
  const edit = useValueEdit(measureEditor(second && under ? under : editor), {
    of: second ? ".k-under .k-num" : ".k-num",
    tap,
    no,
  });
  return (
    <EditTile
      {...{ edit, className, field, style, aria, pressed, expanded, onClick }}
      holds={!!editor}
      onPart={(at) => under && setSecond(!!at.closest(".k-under"))}
    >
      <FitLine className="k-line g1">
        {glyph}
        {num}
        {verdict}
      </FitLine>
      {children}
    </EditTile>
  );
}

/**
 * A measure's tile: a button that picks it and, held, types one of its numbers where it is
 * (a cell's, a ring's). `onPart` hears where the finger landed, so the part under it is typed.
 */
export function EditTile({
  edit,
  holds,
  className,
  field,
  style,
  aria,
  pressed,
  expanded,
  onClick,
  onPart,
  children,
}: {
  edit: ReturnType<typeof useValueEdit>;
  holds: boolean;
  className: string;
  field?: string | undefined;
  style?: CSSProperties | undefined;
  aria: string;
  pressed?: boolean | undefined;
  /** Its part is drawn under its row (`useGrown`). */
  expanded?: boolean | undefined;
  onClick?: (() => void) | undefined;
  onPart: (at: Element) => void;
  children: ReactNode;
}) {
  const press = edit.press(onClick);
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        {...press}
        onPointerDown={(e) => {
          if (!edit.editing) onPart(e.target as Element);
          press.onPointerDown?.(e);
        }}
        className={
          className +
          (holds ? " k-hold" : "") +
          (edit.holding ? " holding" : "") +
          (edit.editing ? " editable" : "")
        }
        aria-label={aria}
        {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
        {...(expanded !== undefined ? { "aria-expanded": expanded } : {})}
        style={style}
        data-f={field}
      >
        {children}
      </button>
      {edit.field}
    </>
  );
}
