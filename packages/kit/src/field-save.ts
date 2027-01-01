/**
 * What a field typed in place does with its keys and its focus (PAT-13): Enter or leaving saves,
 * Esc puts it back; the same value, or the text it opened with, just shuts. It never waits: the
 * field shuts and the new value shows at once, a refusal puts the old one back (W-251). One for
 * every value (`useValueEdit`) and an entry's note.
 */
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { holdOf } from "./hold";
import { waits } from "./waits";

/**
 * What leaving a field does with its text: nothing when it is the text it opened with (`opened`:
 * a number's field may open rounded, «1,4» for 1,36 € — untouched, it must never write 1,40) or
 * the stored value; a refusal in words; else the value to save. `again`: that value is not known
 * stored, so the same one is saved too.
 */
export function fieldCommit<T>(
  raw: string,
  value: T,
  parse: (raw: string) => { ok: T } | { refused: string },
  opened?: string,
  again = false,
): { same: true } | { refused: string } | { save: T } {
  if (!again && opened !== undefined && raw.trim() === opened) return { same: true };
  const p = parse(raw);
  if ("refused" in p) return p;
  return !again && p.ok === value ? { same: true } : { save: p.ok };
}

export function useFieldSave<T>({
  value,
  parse,
  save,
  refuse,
  close,
  opened,
  again,
}: {
  value: T;
  /** The text the field opened with, when it may not say the whole value (a rounded number). */
  opened?: string;
  /** The value is not known stored (`fieldCommit`). */
  again?: boolean | undefined;
  /** The typed text as a value, or a refusal in words. */
  parse: (raw: string) => { ok: T } | { refused: string };
  /** Shuts the field and saves; the new value shows at once (`useValueEdit`). `raw`: as typed. */
  save: (value: T, raw: string) => void;
  /** What is typed is no value: shuts the field, the old one back, and says why. */
  refuse: (why: string) => void;
  close: () => void;
}) {
  /** The hold that opened it (0: none, it was tapped open or drawn open). */
  const [mine] = useState(holdOf);
  const back = useRef(0);
  // Enter shuts the field, and a field taken off the page may still tell it lost the focus
  const over = useRef(false);
  // what is typed, saved too when the page itself is left: a reload and «back» say no blur. Not when
  // only the field is taken off, the address the same: a bin does that, and must not rename what it
  // deletes
  const last = useRef<(raw: string) => void>(() => {});
  const [typing] = useState(() => waits<string>((raw) => last.current(raw)));
  useEffect(() => {
    const at = window.location.href;
    return () => (window.location.href === at ? typing.drop() : typing.flush());
  }, [typing]);
  const end = (act: () => void) => {
    if (over.current) return;
    over.current = true;
    typing.drop();
    act();
  };
  const commit = (raw: string) =>
    end(() => {
      const p = fieldCommit(raw, value, parse, opened, again);
      if ("refused" in p) refuse(p.refused);
      else if ("same" in p) close();
      else save(p.save, raw);
    });
  last.current = commit;
  return {
    onInput: (e: FormEvent<HTMLInputElement>) => typing.keep(e.currentTarget.value),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commit(e.currentTarget.value);
      }
      if (e.key === "Escape") end(close);
      // its keys are its own: never the entry's «Canc» or the row's Esc around it
      e.stopPropagation();
    },
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      // the hold that opened it still has its finger down: the focus was taken, not left (`hold.ts`)
      // — only for that hold's own field: another piece's hold leaves this one as a tap would
      if (mine && holdOf() === mine) {
        const el = e.currentTarget;
        cancelAnimationFrame(back.current);
        back.current = requestAnimationFrame(
          () => el.isConnected && el.focus({ preventScroll: true }),
        );
        return;
      }
      commit(e.currentTarget.value);
    },
  };
}
