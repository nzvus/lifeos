"use client";
/**
 * The rail at a row's left (VIS-60): its time, its icon. A tap is the caller's (the clock, the
 * rail's mode); held, the time is typed where it stands. Compact, the time is written sideways:
 * no field fits it, the hold opens what the tap opens.
 */
import type { BoxEntry } from "./Box";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useHold } from "./hold";
import { timeEditor, useValueEdit } from "./value-edit";

export function Rail({
  e,
  of,
  mode,
  onTime,
  onTimeSave,
  onRail,
}: {
  e: BoxEntry;
  of: GlyphOf;
  mode: "compact" | "times";
  onTime: (() => void) | undefined;
  onTimeSave: ((time: string) => Promise<string | null>) | undefined;
  onRail: (() => void) | undefined;
}) {
  const word = onTime
    ? "cambiare l'ora"
    : mode === "times"
      ? "compattare"
      : "mostrare gli orari";
  const typed = mode === "times" && onTimeSave && e.time;
  const edit = useValueEdit(
    typed
      ? timeEditor({ value: e.time!, aria: e.title + ": ora", save: onTimeSave })
      : null,
    { of: ".t" },
  );
  const clock = useHold(typed ? undefined : onTime);
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className="k-rail"
        aria-label={
          (e.time ?? "") +
          " " +
          e.title +
          (e.planned ? ", previsto" : "") +
          ": tocca per " +
          word
        }
        {...clock.handlers}
        {...edit.press(onTime ?? onRail)}
      >
        <span className="bar" />
        <span className={e.time === "—" ? "t no" : "t"}>{e.time}</span>
        <span className="ico">
          <Glyph of={of} size="s" />
        </span>
      </button>
      {edit.field}
    </>
  );
}
