"use client";
/** What can be done to a thing in its Box, one row of keys (PAT-101); its note typed in the row. */
import { useRef, useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import { StepTile, type StepAction } from "./Stepper";
import { useFieldSave } from "./field-save";
import { useSaveToast } from "./Toast";
import { WORDS } from "./words";

/**
 * One of the box's actions (PAT-101): a verb (a button or a link), a value he steps (porzioni),
 * or a danger verb, drawn as an icon at the row's end («Elimina» = the trash; `label` its aria).
 */
export type PlanAction = { key: string; label: string } & (
  | {
      onClick: () => void;
      aria?: string;
      danger?: "delete";
      /** It waits (a tap being saved): in place, dimmed, not tappable — never gone (PAT-15). */
      disabled?: boolean;
      /** A mode he switches (the bar's «Ingredienti» · «Nutrienti»): a chip, on or off. */
      pressed?: boolean;
      /**
       * A verb drawn as its icon in its own colour, with the row's other icons (§172: «Unisci»);
       * «done» the tick that marks it done, on when `pressed` (an intake's, §273).
       */
      // «log» the meal saved's «Registra» (PAT-60); «refresh» an archived «Ripristina» (Q-465)
      // «library» the day's «Nell'Elenco», the bar's own icon of that place (W-207)
      // «ingredient» a cooked dish made one (Q-693 (a))
      // «close» leaves what is drawn and not done yet
      icon?: "merge" | "done" | "log" | "refresh" | "library" | "close" | "ingredient";
      /** What it opens in place, under the row, while on (PAT-100, rule 05: no pop-up; Q-381 (a)). */
      opened?: ReactNode;
      /** It acts on the step open in the row above (a drink's 🗑, Q-511 (a)): a tap keeps it open. */
      keepsStep?: boolean;
    }
  | {
      href: string;
      /**
       * A link drawn as an icon, at the row's end with the trash (his §145, §167; `label` its
       * aria): «link» its page (last), «why» how it is judged (?), «log» it put in the day.
       */
      icon?: "link" | "why" | "log";
    }
  | NoteAction
  | StepAction
);

/**
 * His own words on the thing (an entry's note; PAT-13 R9, Q-392 (a); his W-134: «una piccola tile
 * con icona vicino punto interrogativo e cestino… se la tocchi si estende in una tile in cui
 * scrivi in place»): a key beside «?» and the bin, faint while empty, showing its words once
 * written (cut by its width); tapped, the actions row itself is the field, the row's own height
 * — nothing moves, no word appears (R1, R2). `label` its name for a screen reader.
 */
export type NoteAction = {
  note: { text: string; save: (text: string) => Promise<string | null> };
};

/** The actions row (PAT-101): sideways, never wrapping; the danger verbs last, as icons. */
export function ActionRow({ actions }: { actions: PlanAction[] }) {
  if (actions.length === 0) return null;
  const danger = (a: PlanAction) => "danger" in a && !!a.danger;
  const icon = (a: PlanAction) => "icon" in a && !!a.icon;
  const page = (a: PlanAction) => "icon" in a && a.icon === "link";
  const noted = (a: PlanAction) => "note" in a;
  // the words first; then the icons — «registra», «?», the note, the trash — and the page last (§167)
  const ordered = [
    ...actions.filter((a) => !danger(a) && !icon(a) && !noted(a)),
    ...actions.filter((a) => icon(a) && !page(a)),
    ...actions.filter(noted),
    ...actions.filter(danger),
    ...actions.filter(page),
  ];
  const opened = actions.find((a) => "opened" in a && a.opened);
  const stepOpened = "step" in (opened ?? {});
  const [noting, setNoting] = useState(false);
  const note = actions.find((a) => "note" in a);
  // the note just written shows at once, until the caller's comes; not stored, the old one is back
  const { say, toast } = useSaveToast();
  const [wrote, setWrote] = useState<{ text: string; from: string } | null>(null);
  const there = note && "note" in note ? note.note.text : "";
  if (wrote && there !== wrote.from) setWrote(null);
  const words = wrote?.text ?? there;
  // no answer came: what was typed is in the field when it is opened again, as a value's (PAT-13)
  const [lost, setLost] = useState<{ text: string; from: string } | null>(null);
  const last = useRef<object | null>(null);
  // the same row, so nothing above or below it is drawn anew (R1)
  const typing = noting && note && "note" in note ? note : null;
  return (
    <>
      <div
        className={"k-hrow k-actrow" + (typing ? " noting" : "")}
        role="group"
        aria-label={WORDS.actions}
      >
        {typing && (
          <NoteField
            label={typing.label}
            text={words}
            typed={lost?.from === there ? lost.text : undefined}
            close={() => {
              setNoting(false);
              setLost(null);
            }}
            save={(text) => {
              const now = { text, from: there };
              setNoting(false);
              setLost(null);
              setWrote(now);
              last.current = now;
              void typing.note
                .save(text)
                .catch(() => WORDS.form.unanswered)
                .then((refused) => {
                  if (!refused) return;
                  say(refused);
                  // another was written since: that one is shown, and kept
                  if (last.current !== now) return;
                  setWrote(null);
                  if (refused === WORDS.form.unanswered) setLost(now);
                });
            }}
          />
        )}
        {(typing ? [] : ordered).map((a) =>
          "step" in a ? (
            <StepTile key={a.key} a={a} />
          ) : "note" in a ? (
            <button
              key={a.key}
              type="button"
              className={"k-btn act icon note" + (words ? " written" : "")}
              aria-label={a.label + (words ? ": " + words : "")}
              onClick={() => setNoting(true)}
            >
              <Glyph of={{ ui: "note" }} decorative />
              {words && <span className="k-notewords">{words}</span>}
            </button>
          ) : "href" in a && a.icon ? (
            <a
              key={a.key}
              className={"k-btn act icon " + a.icon}
              href={a.href}
              aria-label={a.label}
            >
              <Glyph of={{ ui: a.icon }} decorative />
            </a>
          ) : "href" in a ? (
            <a key={a.key} className="k-btn act" href={a.href}>
              {a.label}
            </a>
          ) : "onClick" in a && a.icon ? (
            <button
              key={a.key}
              type="button"
              className={"k-btn act icon " + a.icon + (a.pressed ? " on" : "")}
              aria-label={a.aria ?? a.label}
              {...(a.pressed === undefined ? {} : { "aria-pressed": a.pressed })}
              title={a.label}
              onClick={a.onClick}
            >
              <Glyph
                of={
                  a.icon === "library"
                    ? { place: "libreria" }
                    : a.icon === "ingredient"
                      ? { fam: "food", kind: "ingredient" }
                      : { ui: a.icon }
                }
                decorative
              />
            </button>
          ) : a.danger ? (
            <button
              key={a.key}
              type="button"
              className="k-btn act icon danger"
              {...(a.keepsStep ? { "data-keeps-step": "" } : {})}
              aria-label={a.aria ?? a.label}
              title={a.label}
              onClick={a.onClick}
            >
              <Glyph of={{ ui: a.danger }} decorative />
            </button>
          ) : (
            <button
              key={a.key}
              type="button"
              className={a.pressed === undefined ? "k-btn act" : "k-chip"}
              {...(a.pressed === undefined ? {} : { "aria-pressed": a.pressed })}
              {...(a.aria ? { "aria-label": a.aria } : {})}
              disabled={a.disabled}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ),
        )}
      </div>
      {!typing &&
        opened &&
        "opened" in opened &&
        (stepOpened ? <div data-keeps-step>{opened.opened}</div> : opened.opened)}
      {toast}
    </>
  );
}

/** The actions row as the note's field (R9): its icon, the words typed; leaving or Enter saves. */
function NoteField({
  label,
  text,
  typed,
  save,
  close,
}: {
  label: string;
  text: string;
  /** What was typed the last time, when no answer came: it opens with it. */
  typed: string | undefined;
  save: (text: string) => void;
  close: () => void;
}) {
  const field = useFieldSave({
    value: text,
    again: typed !== undefined,
    parse: (raw) => ({ ok: raw.trim() }),
    save,
    refuse: close,
    close,
  });
  return (
    <label className="k-notefield">
      <Glyph of={{ ui: "note" }} decorative />
      <input
        className="k-noteinput"
        type="text"
        defaultValue={typed ?? text}
        aria-label={label}
        enterKeyHint="done"
        autoFocus
        {...field}
      />
    </label>
  );
}
