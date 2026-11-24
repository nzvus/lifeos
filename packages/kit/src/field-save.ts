/**
 * A field typed in place (PAT-13): Enter or leaving saves through `save`, which answers a refusal
 * (kept in the field, marked) or null; Esc puts it back; the same value just shuts. One for a
 * misura's number (`MisuraNumber`) and a box's title (`HoldHead`, his §241 (e)).
 */
import { useState, type FocusEvent, type KeyboardEvent } from "react";

export function useFieldSave<T>({
  value,
  parse,
  save,
  close,
}: {
  value: T;
  /** The typed text as a value, or a refusal in words. */
  parse: (raw: string) => { ok: T } | { refused: string };
  save: (value: T) => Promise<string | null>;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shut = () => {
    setError(null);
    close();
  };
  const commit = async (raw: string) => {
    if (busy) return;
    const p = parse(raw);
    if ("refused" in p) return setError(p.refused);
    if (p.ok === value) return shut();
    setBusy(true);
    const refused = await save(p.ok);
    setBusy(false);
    setError(refused);
    if (!refused) close();
  };
  return {
    "aria-invalid": !!error,
    ...(error ? { title: error } : {}),
    disabled: busy,
    autoFocus: true,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") void commit(e.currentTarget.value);
      if (e.key === "Escape") shut();
    },
    onBlur: (e: FocusEvent<HTMLInputElement>) => void commit(e.currentTarget.value),
  };
}
