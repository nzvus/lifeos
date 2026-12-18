/**
 * A field typed in place (PAT-13): Enter or leaving saves through `save`, which answers a refusal
 * (kept in the field, marked) or null; Esc puts it back; the same value, or the text it opened with, just shuts. One for a
 * measure's number (`MeasureNumber`) and a box's title (`HoldHead`, his §241 (e)).
 */
import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { holdOf } from "./hold";

/**
 * What leaving a field does with its text: nothing when it is the text it opened with (`opened`:
 * a number's field may open rounded, «1,4» for 1,36 € — untouched, it must never write 1,40) or
 * the stored value; a refusal in words; else the value to save.
 */
export function fieldCommit<T>(
  raw: string,
  value: T,
  parse: (raw: string) => { ok: T } | { refused: string },
  opened?: string,
): { same: true } | { refused: string } | { save: T } {
  if (opened !== undefined && raw.trim() === opened) return { same: true };
  const p = parse(raw);
  if ("refused" in p) return p;
  return p.ok === value ? { same: true } : { save: p.ok };
}

export function useFieldSave<T>({
  value,
  parse,
  save,
  close,
  opened,
}: {
  value: T;
  /** The text the field opened with, when it may not say the whole value (a rounded number). */
  opened?: string;
  /** The typed text as a value, or a refusal in words. */
  parse: (raw: string) => { ok: T } | { refused: string };
  save: (value: T) => Promise<string | null>;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The hold that opened it (0: none, it was tapped open or drawn open). */
  const [mine] = useState(holdOf);
  const back = useRef(0);
  const shut = () => {
    setError(null);
    close();
  };
  const commit = async (raw: string) => {
    if (busy) return;
    const p = fieldCommit(raw, value, parse, opened);
    if ("refused" in p) return setError(p.refused);
    if ("same" in p) return shut();
    setBusy(true);
    const refused = await save(p.save);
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
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      // the hold that opened it still has its finger down: the focus was taken, not left (`hold.ts`)
      // — only for that hold's own field: another piece's hold leaves this one as a tap would
      if (mine && holdOf() === mine) {
        const el = e.currentTarget;
        cancelAnimationFrame(back.current);
        back.current = requestAnimationFrame(() => el.isConnected && el.focus());
        return;
      }
      void commit(e.currentTarget.value);
    },
  };
}
