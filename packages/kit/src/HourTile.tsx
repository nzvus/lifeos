"use client";
/**
 * The hour of a use on a thing's day (`Time`, W-219; VIS-22, PAT-13): what stands there is drawn,
 * never said: hatched while planned, full once done, half and half while it runs, a dashed place
 * where there is nothing, «+» and its hour where one can be put. Changeable, it is a key with the
 * corner of every value that is (`k-editable`): a tap opens its clock, and an hour moved there and
 * not saved has the edge of a tile being changed and the tick that saves it.
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";

export type HourState = "add" | "planned" | "done" | "running" | "none";

export function HourTile({
  state,
  label,
  open = false,
  changed = false,
  busy = false,
  onPress,
  children,
}: {
  state: HourState;
  /** What it says whole: its state and hour, or what a tap does. */
  label: string;
  /** Its clock is open. */
  open?: boolean;
  /** Another hour chosen, not saved: a tap saves it. */
  changed?: boolean;
  busy?: boolean;
  /** None: it is only read. */
  onPress?: () => void;
  children?: ReactNode;
}) {
  const cls = "k-timehour " + state + (changed ? " changed" : "");
  const says = (
    <>
      {(changed || state === "add") && (
        <Glyph of={{ ui: changed ? "done" : "add" }} size="xs" decorative />
      )}
      <span>{children}</span>
    </>
  );
  if (!onPress)
    return (
      <span className={cls} role="img" aria-label={label}>
        {says}
      </span>
    );
  return (
    <button
      type="button"
      className={"k-btn act " + cls + (state === "add" ? "" : " k-editable")}
      aria-label={label}
      aria-pressed={open || undefined}
      aria-busy={busy}
      onClick={onPress}
    >
      {says}
    </button>
  );
}
