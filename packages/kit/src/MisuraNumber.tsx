"use client";
/**
 * A misura's number edited where it is (PAT-13; his §197: «la modifica in place dei macro»): a
 * tap turns it into a field with its value; Enter or leaving saves through `save`, which answers
 * a refusal (kept in the field, marked) or null; Esc puts it back. The caller says «Salvato ·
 * Annulla» (PAT-21). Like the ingredients' amounts in `IngredientTable`.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { FitLine } from "./FitLine";
import { F } from "./format";
import { WORDS } from "./words";

export function MisuraNumber({
  value,
  shown,
  label,
  save,
}: {
  value: number;
  /** The number as the cell shows it (`NumUnit`). */
  shown: ReactNode;
  /** Its name for a screen reader («Proteine»). */
  label: string;
  save: (value: number) => Promise<string | null>;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aria = label + ": " + WORDS.verbs.edit;
  if (!editing)
    return (
      <button
        type="button"
        className="k-misnum"
        aria-label={aria}
        onClick={() => setEditing(true)}
      >
        {shown}
      </button>
    );
  const commit = async (raw: string) => {
    if (busy) return;
    const n = Number(raw.trim().replace(",", "."));
    if (raw.trim() === "" || !Number.isFinite(n) || n < 0) {
      setError(WORDS.form.number);
      return;
    }
    if (n === value) {
      setEditing(false);
      setError(null);
      return;
    }
    setBusy(true);
    const refused = await save(n);
    setBusy(false);
    setError(refused);
    if (!refused) setEditing(false);
  };
  return (
    <input
      className="k-misin"
      inputMode="decimal"
      defaultValue={F.input(value, 1)}
      autoFocus
      aria-label={aria}
      aria-invalid={!!error}
      {...(error ? { title: error } : {})}
      disabled={busy}
      onKeyDown={(e) => {
        if (e.key === "Enter") void commit(e.currentTarget.value);
        if (e.key === "Escape") {
          setEditing(false);
          setError(null);
        }
      }}
      onBlur={(e) => void commit(e.currentTarget.value)}
    />
  );
}

/**
 * A misura's cell (his §172, §197): a button that picks it; picked and editable, a group whose
 * glyph puts it back and whose number is edited where it is (a field cannot sit in a button).
 */
export function MisuraCell({
  className,
  style,
  aria,
  pressed,
  onClick,
  editor,
  glyph,
  num,
  verdict,
  children,
}: {
  className: string;
  style?: CSSProperties | undefined;
  aria: string;
  pressed?: boolean;
  onClick?: () => void;
  editor: {
    value: number;
    label: string;
    save: (n: number) => Promise<string | null>;
  } | null;
  glyph: ReactNode;
  num: ReactNode;
  verdict: ReactNode;
  children: ReactNode;
}) {
  if (!editor)
    return (
      <button
        type="button"
        className={className}
        style={style}
        aria-label={aria}
        {...(onClick ? { onClick } : {})}
        {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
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
    <div className={className + " editable"} style={style} role="group" aria-label={aria}>
      <FitLine className="k-line g1">
        <button
          type="button"
          className="k-mcellback"
          aria-label={aria}
          aria-pressed
          {...(onClick ? { onClick } : {})}
        >
          {glyph}
        </button>
        <MisuraNumber {...editor} shown={num} />
        {verdict}
      </FitLine>
      {children}
    </div>
  );
}
