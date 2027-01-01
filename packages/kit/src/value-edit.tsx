"use client";
/**
 * The one engine of a value edited where it stands (PAT-13; the user's W-251, 23 Dec: «dovrebbero
 * essere in place e non spostare la cosa da modificare… il motore di modifica non l'abbiamo
 * uniformato»). A piece gives its value, how its text is read and saved, and which of its texts
 * is the value; the engine gives back what a press does and the field.
 *
 * - **Nothing moves, by construction**: the piece stays drawn as it is, its value's text only made
 *   invisible; the field lies over it, out of the flow, in the text's own box, type and place. A
 *   longer text scrolls inside it.
 * - **The new value at once**: leaving or Enter shuts the field and writes the new value where the
 *   old one was, until the caller's value changes; a refusal puts the old one back and says why
 *   in the app's toast, which a phone shows too (a `title` never did). No answer does the same, and
 *   the field opened again has what was typed, to be sent again (W-279).
 * - **The gestures**: a hold (finger, mouse, right click) or Enter edits; a tap is the piece's
 *   own, or the edit too where a tap has nothing to say (`tap`).
 */
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useFieldSave } from "./field-save";
import { useHold } from "./hold";
import { markPress, tileOf, unmark } from "./press-mark";
import { F } from "./format";
import { useSaveToast } from "./Toast";
import { typedNumber } from "./typed-number";
import { WORDS } from "./words";
import { placeField, writeSaid } from "./value-place";

/** What a piece says of its value: how it is typed, read and saved. */
export type ValueEditor<T> = {
  value: T;
  /** The text the field opens with. */
  text: string;
  /** The typed text as a value, or a refusal in words. */
  parse: (raw: string) => { ok: T } | { refused: string };
  /** Saved: null, or a refusal in words. */
  save: (value: T) => Promise<string | null>;
  /** The value as its place writes it («1.250»), the unit kept from what is there. */
  said: (value: T) => string;
  /** The field's name for a screen reader. */
  aria: string;
  mode: "decimal" | "numeric" | "text";
  /** Not known stored: the same value left as it is saves again, where it only shuts else. */
  again?: boolean | undefined;
};

/** A number typed in place: a decimal comma, never under 0; `above` refuses 0 too (a weight). */
export function numberEditor(e: {
  value: number;
  aria: string;
  save: (value: number) => Promise<string | null>;
  digits?: number | undefined;
  above?: boolean | undefined;
  /** «1.000» is a thousand here; so it is in a whole number (`digits` 0). */
  grouped?: boolean | undefined;
}): ValueEditor<number> {
  const digits = e.digits ?? 1;
  return {
    value: e.value,
    text: Number.isFinite(e.value) ? F.input(e.value, digits) : "",
    parse: (raw) => {
      const n = typedNumber(raw, e.grouped ?? digits === 0);
      return n === null || n < 0 || (e.above && n === 0)
        ? { refused: WORDS.form.number }
        : { ok: n };
    },
    save: e.save,
    said: (n) =>
      n.toLocaleString("it-IT", { maximumFractionDigits: digits, useGrouping: "always" }),
    aria: e.aria,
    mode: "decimal",
  };
}

/** A name typed in place: an empty one puts the old one back. */
export function nameEditor(e: {
  value: string;
  aria: string;
  save: (value: string) => Promise<string | null>;
}): ValueEditor<string> {
  return {
    value: e.value,
    text: e.value,
    parse: (raw) => ({ ok: raw.trim() || e.value }),
    save: e.save,
    said: (name) => name,
    aria: e.aria,
    mode: "text",
  };
}

/** What he types for a time: «8:30», «8.30», «830», «8» → «08:30», «08:00»; null: no time. Pure. */
export function typedTime(raw: string): string | null {
  const m = /^(\d{1,2})(?:[:., ]?(\d{2}))?$/.exec(raw.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return m[1]!.padStart(2, "0") + ":" + (m[2] ?? "00");
}

/** A time of the day typed in place, «HH:MM». */
export function timeEditor(e: {
  value: string;
  aria: string;
  save: (value: string) => Promise<string | null>;
}): ValueEditor<string> {
  return {
    ...nameEditor(e),
    parse: (raw) => {
      const t = typedTime(raw);
      return t ? { ok: t } : { refused: WORDS.form.time };
    },
    mode: "numeric",
  };
}

type State<T> =
  | { at: "rest" }
  | { at: "open" }
  /** Saved but not yet the caller's: `now` is drawn, `from` is the caller's until it changes. */
  | { at: "saving"; now: T; from: T; n: number };

/** Once the save has answered, how long the new value waits for the caller's (a box read again). */
const SETTLE_MS = 4000;

export function useValueEdit<T>(
  editor: ValueEditor<T> | null,
  o: {
    /** Which text of the piece is the value (a selector in it); none: the whole piece. */
    of?: string | undefined;
    /** A tap edits too: the piece has nothing else to do or to say. */
    tap?: boolean | undefined;
    /** Drawn open (the number to type first). */
    open?: boolean | undefined;
    /** Drawn open for a photo: it never takes the focus. */
    still?: boolean | undefined;
    /** The text there is another value's (a ring's limit over its macro): no new value written. */
    quiet?: boolean | undefined;
    /** Nothing to type here (a sum, a value seen after a prep): what a hold says instead. */
    no?: string | null | undefined;
    onOpen?: (() => void) | undefined;
    onDone?: (() => void) | undefined;
  } = {},
) {
  const host = useRef<HTMLElement | null>(null);
  // never set back to null: a caller's inline ref is taken off and put on again at each draw, and
  // the field inside it, placed before its parent's ref is back, would find no piece
  const setHost = useCallback((el: HTMLElement | null) => {
    if (el) host.current = el;
  }, []);
  const [state, setState] = useState<State<T>>(
    o.open && editor ? { at: "open" } : { at: "rest" },
  );
  const { say, toast } = useSaveToast();
  const seq = useRef(0);
  // typed over this value, and no answer came
  const lost = useRef<{ raw: string; over: T } | null>(null);
  // the caller's value has changed: what it draws is the truth
  if (state.at === "saving" && editor && !Object.is(editor.value, state.from))
    setState({ at: "rest" });
  const done = useRef(o.onDone);
  done.current = o.onDone;
  const begin = () => {
    if (!editor) return;
    seq.current += 1;
    setState({ at: "open" });
    o.onOpen?.();
  };
  const handlers = useHold(editor ? begin : o.no ? () => say(o.no!) : undefined);
  const close = () => {
    lost.current = null;
    setState({ at: "rest" });
    done.current?.();
  };
  const commit = (value: T, raw: string) => {
    const n = ++seq.current;
    const over = editor!.value;
    lost.current = null;
    if (o.quiet) setState({ at: "rest" });
    else setState({ at: "saving", now: value, from: over, n });
    done.current?.();
    const end = () =>
      setState((s) => (s.at === "saving" && s.n === n ? { at: "rest" } : s));
    void editor!
      .save(value)
      .catch(() => WORDS.form.unanswered)
      .then((refused) => {
        if (!refused) return void setTimeout(end, SETTLE_MS);
        end();
        if (refused === WORDS.form.unanswered && seq.current === n)
          lost.current = { raw, over };
        say(refused);
      });
  };
  /** What a press does, spread on the piece's button: its own tap, the hold, Enter. */
  const press = (onTap?: () => void) => ({
    ...handlers,
    onClick: () => {
      if (state.at === "open") return;
      if (o.tap && editor) begin();
      else onTap?.();
    },
    ...(editor
      ? {
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key !== "Enter" || e.target !== e.currentTarget) return;
            e.preventDefault();
            begin();
          },
          // typing: a press on the piece's own ground never takes the focus from its field
          ...(state.at === "open"
            ? { onMouseDown: (e: MouseEvent) => e.preventDefault() }
            : {}),
        }
      : {}),
  });
  const field: ReactNode = (
    <>
      {editor && state.at === "open" && (
        <EditField
          editor={editor}
          typed={
            lost.current && Object.is(lost.current.over, editor.value)
              ? lost.current.raw
              : undefined
          }
          host={host}
          of={o.of}
          still={!!o.still}
          close={close}
          commit={commit}
          refuse={(why) => {
            close();
            say(why);
          }}
        />
      )}
      {editor && state.at === "saving" && (
        <Said host={host} of={o.of} text={editor.said(state.now)} />
      )}
      {toast}
    </>
  );
  return {
    host: setHost,
    editing: state.at === "open",
    press,
    field,
    begin,
    say,
  };
}

/** The text's element in its piece. */
const textOf = (host: HTMLElement | null, of: string | undefined) =>
  of ? (host?.querySelector<HTMLElement>(of) ?? null) : host;

/** The field, over the value's own text; it takes the focus without moving the page. */
function EditField<T>({
  editor,
  typed,
  host,
  of,
  still,
  close,
  commit,
  refuse,
}: {
  editor: ValueEditor<T>;
  /** What was typed the last time, when no answer came: it opens with it. */
  typed: string | undefined;
  host: { current: HTMLElement | null };
  of: string | undefined;
  still: boolean;
  close: () => void;
  commit: (value: T, raw: string) => void;
  refuse: (why: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // the value it opened on: a late answer to another save never changes what is being typed
  const [first] = useState(
    typed === undefined ? editor : { ...editor, text: typed, again: true },
  );
  const field = useFieldSave({
    value: first.value,
    opened: first.text,
    again: first.again,
    parse: first.parse,
    save: commit,
    refuse,
    close,
  });
  usePlaced(ref, host, of);
  // the tile it is typed in is marked while it is (W-262)
  useLayoutEffect(() => {
    if (!host.current) return;
    const tile = tileOf(host.current);
    markPress(tile, "open");
    return () => unmark(tile);
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (still || !el) return;
    el.focus({ preventScroll: true });
    // a name is typed anew or mended; a number has only its cursor, at the end (his §174)
    if (first.mode !== "decimal") el.select();
    else el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <input
      ref={ref}
      className="k-misin"
      type="text"
      inputMode={first.mode}
      autoComplete="off"
      enterKeyHint="done"
      defaultValue={first.text}
      aria-label={first.aria}
      {...field}
    />
  );
}

/** The new value where the old one is still drawn, until the caller's comes. */
function Said({
  host,
  of,
  text,
}: {
  host: { current: HTMLElement | null };
  of: string | undefined;
  text: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const t = textOf(host.current, of);
    if (ref.current && t) writeSaid(ref.current, t, text);
  }, [text, host, of]);
  usePlaced(ref, host, of);
  return <span ref={ref} className="k-missaid" />;
}

/** Keeps a field over its text while it is there: at each draw, and when anything scrolls. */
function usePlaced(
  ref: { current: HTMLElement | null },
  host: { current: HTMLElement | null },
  of: string | undefined,
) {
  const at = useRef<HTMLElement | null>(null);
  const put = () => {
    const t = textOf(host.current, of);
    if (at.current !== t) at.current?.removeAttribute("data-under");
    at.current = t;
    if (!t || !ref.current) return;
    t.setAttribute("data-under", "");
    placeField(ref.current, t, host.current!);
  };
  useLayoutEffect(put);
  useLayoutEffect(() => {
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => {
      window.removeEventListener("scroll", put, true);
      window.removeEventListener("resize", put);
      at.current?.removeAttribute("data-under");
    };
  }, []);
}
