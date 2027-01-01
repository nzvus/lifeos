"use client";
/**
 * The hour of a use on a thing's day (`Time`, W-219; VIS-22, PAT-13): what stands there is drawn,
 * never said: hatched while planned, full once done, half and half while it runs, a dashed place
 * where there is nothing, «+» and its hour where one can be put; with a part of the day and no hour,
 * its sun, as on «Ripeti». Changeable, it is a key with the corner of every value that is
 * (`k-editable`): a tap opens its clock, and an hour moved there and not saved has the edge of a
 * tile being changed and the tick that saves it. Planned or running, a tap says it too (PAT-115): under
 * its open clock, or, only read, in what it grows into.
 */
import type { ComponentProps, ReactNode } from "react";
import { PartSun } from "./DayPart";
import { Glyph } from "./Glyph";
import { useGrown } from "./grown";
import { InfoTile } from "./InfoTile";
import { rowSaid, type RowSign } from "./row-says";
import { SignPart } from "./SignPart";

export type HourState = "add" | "planned" | "done" | "running" | "none";

/** What its fill says; null where it has no sign. The hour is the one written on it. */
function signOf(
  state: HourState,
  written: ReactNode,
  part: ComponentProps<typeof PartSun>["part"] | null | undefined,
  moved: boolean,
): RowSign | null {
  if (state !== "planned" && state !== "running") return null;
  const time = /^\d\d:\d\d/.exec(String(written))?.[0] ?? null;
  return state === "running" ? { sign: state, time } : { sign: state, time, part, moved };
}

export function HourTile({
  state,
  label,
  open = false,
  changed = false,
  busy = false,
  hidden = false,
  part,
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
  /** Its place is another's for now: «Ripeti» open, which has an hour of its own. */
  hidden?: boolean;
  /** It has no hour but a part of the day: its sun is drawn, the label says it. */
  part?: ComponentProps<typeof PartSun>["part"] | null | undefined;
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
      {part ? <PartSun part={part} /> : <span>{children}</span>}
    </>
  );
  const grown = useGrown();
  const sign = signOf(state, children, part, changed);
  const said = sign && rowSaid(sign);
  const on = grown.key !== null && !!grown.inside;
  if (!onPress && said)
    return (
      <>
        <button
          type="button"
          className={cls + (on ? " k-grown" : "")}
          hidden={hidden}
          aria-label={label}
          aria-expanded={on}
          {...grown.tile("hour")}
          onClick={() => grown.toggle("hour")}
        >
          {says}
        </button>
        {on && !hidden && <SignPart grown={grown} said={said} />}
      </>
    );
  if (!onPress)
    return (
      <span className={cls} hidden={hidden} role="img" aria-label={label}>
        {says}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className={"k-btn act " + cls + (state === "add" ? "" : " k-editable")}
        hidden={hidden}
        aria-label={label}
        aria-pressed={open || undefined}
        aria-busy={busy}
        onClick={onPress}
      >
        {says}
      </button>
      {open && said && <InfoTile {...said} explain={{ open: true }} />}
    </>
  );
}
