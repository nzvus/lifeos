"use client";
/**
 * Toast (PAT-74, PAT-21): one at a time above the NavBar, 5 s, its only action «Annulla»; drawn on
 * <body> (`ToastSlot`, W-130).
 * `useToast()` gives a page `say(text, undo?)` and the `toast` element to render once. Gone, its
 * undo is still Ctrl+Z's (`keys.ts`, W-258); one not done says why, and is offered again when it
 * did not reach the server.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useUndos } from "./keys";
import { useLeave } from "./leave";
import { TOAST_MS, TOAST_START, toastReducer, type ToastData } from "./toast";
import { readyToast, ToastSlot } from "./ToastSlot";
import { WORDS } from "./words";

/**
 * A toast with keys of the caller's («Annulla», and another way out beside it): the page holds it
 * and takes it away. One that ends by itself is `useToast`'s, drawn by this too. Plain buttons:
 * every page can say something, and `Key` would go with it to each.
 */
export function KeyToast({
  stamp,
  text,
  keys,
  leaving,
}: {
  /** Another one: drawn over the last. */
  stamp: unknown;
  text: string;
  keys: readonly { label: string; onPress: () => void }[];
  leaving?: boolean;
}) {
  return (
    <ToastSlot stamp={stamp}>
      <div className={"k-toastbar" + (leaving ? " is-leaving" : "")}>
        <div className="k-toast" role="status">
          <span>{text}</span>
          {keys.map((k) => (
            <button
              key={k.label}
              type="button"
              className="k-btn link"
              onClick={k.onPress}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
    </ToastSlot>
  );
}

export function Toast({
  toast,
  onUndo,
  onExpire,
}: {
  toast: ToastData | null;
  onUndo: (n: number) => void;
  onExpire: (n: number) => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => onExpire(toast.n), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast, onExpire]);
  // the last toast stays while its way out plays (VIS-90; 0 under reduced motion)
  const [last, setLast] = useState(toast);
  if (toast && toast !== last) setLast(toast);
  const { shown, leaving } = useLeave(!!toast);
  const t = toast ?? (shown ? last : null);
  if (!t) return null;
  return (
    <KeyToast
      stamp={t.n}
      text={t.text}
      keys={t.undoable ? [{ label: WORDS.undo, onPress: () => onUndo(t.n) }] : []}
      leaving={leaving}
    />
  );
}

/** Who says what `sayPage` is told: the page's one `PageSaid`. */
let page: ((text: string, undo?: () => unknown) => void) | null = null;

/**
 * A word that must outlive the piece that says it: a clock shut by the tap that left its field, a
 * question answered and gone, with its «Annulla».
 */
export const sayPage = (text: string, undo?: () => unknown) => page?.(text, undo);

/** Its toast, once a page: mounted by the shell, like `Keys`. */
export function PageSaid() {
  const { say, toast } = useToast();
  // the page is drawn: here before the first toast
  useEffect(() => void readyToast(), []);
  useEffect(() => {
    page = say;
    return () => void (page = null);
  }, [say]);
  return toast;
}

/** `useToast` of a piece that saves: gone before its save answered (its box shut), the page says why. */
export function useSaveToast() {
  const { say: here, toast } = useToast();
  const gone = useRef(false);
  // a layout effect: its end comes before the day saves what was typed in a box drawn anew
  useLayoutEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);
  const say = useCallback((why: string) => (gone.current ? sayPage : here)(why), [here]);
  return { say, toast };
}

/** A page's toast: `say` shows one (replacing the last); its undo works at most once. */
export function useToast() {
  const [state, dispatch] = useReducer(toastReducer, TOAST_START);
  const undos = useRef(new Map<number, () => unknown>());
  const seq = useRef(1);
  const keep = useUndos();
  const say = useCallback((text: string, undo?: () => unknown) => {
    let n = 0;
    const show = (words: string, kept: (() => unknown) | undefined) => {
      n = seq.current++;
      if (kept) undos.current.set(n, kept);
      dispatch({ type: "show", n, text: words, undoable: !!kept });
    };
    const kept = keep(
      undo &&
        (() => {
          dispatch({ type: "undo", n });
          return undo();
        }),
      show,
    );
    show(text, kept);
  }, []);
  const onExpire = useCallback((n: number) => {
    undos.current.delete(n);
    dispatch({ type: "expire", n });
  }, []);
  const onUndo = useCallback((n: number) => {
    const run = undos.current.get(n);
    undos.current.delete(n);
    void run?.();
  }, []);
  const toast = <Toast toast={state.current} onUndo={onUndo} onExpire={onExpire} />;
  return { say, toast };
}
