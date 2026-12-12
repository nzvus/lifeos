"use client";
/**
 * A form's time in 24 hours, the same on every phone (his 24 Nov: «cambia in formato 24 ore tutta
 * l'app»; §244: the clock): the time on a button, a tap opens the `ClockPicker` under it. Its
 * value in the form is «HH:MM» (empty: none), as the browser's picker's was.
 */
import { useState } from "react";
import { ClockPicker } from "./ClockPicker";
import { Glyph } from "./Glyph";

export function TimeField({
  id,
  name,
  value,
  onValue,
  placeholder,
  invalid,
  band,
}: {
  id?: string;
  name: string;
  value: string;
  onValue: (time: string) => void;
  placeholder?: string | undefined;
  invalid?: boolean | undefined;
  /** His hours for this time (Q-493 C3). */
  band?: readonly number[] | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="k-timefield">
      <input type="hidden" name={name} value={value} />
      <button
        id={id}
        type="button"
        className={"k-text k-timebtn" + (value ? "" : " empty")}
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Glyph of={{ ui: "time" }} decorative />
        <span>{value || placeholder || "--:--"}</span>
      </button>
      {open && (
        <ClockPicker
          value={value || null}
          band={band}
          onSave={(t) => {
            onValue(t);
            setOpen(false);
          }}
          onClear={() => {
            onValue("");
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </div>
  );
}
