"use client";
/**
 * A clock time typed in 24 hours, the same on every phone (his 24 Nov: «cambia in formato 24 ore
 * tutta l'app e basta, è più chiaro»; VIS-11). The browser's own time picker follows the phone's
 * language and can say «10:43 PM»; this is a text field with the number keypad: the digits become
 * «13:05» as they are typed, the colon comes by itself, leaving pads «9:30» to «09:30». Its value
 * in a form is «HH:MM», as the native picker's was.
 */
import type { FocusEvent, InputHTMLAttributes } from "react";

/** What the field shows while typing: up to four digits, a colon before the last two. Pure. */
export function typedTime(raw: string): string {
  // a colon already there with at most two digits each side stays (a digit deleted from «13:05»)
  if (/^\d{0,2}:\d{0,2}$/.test(raw)) return raw;
  const d = raw.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : d.slice(0, -2) + ":" + d.slice(-2);
}

/** «9:30» → «09:30»; «930» → «09:30»; null when it is not a time of the day. Pure. */
export function clockTime(raw: string): string | null {
  const t = typedTime(raw);
  const m = /^(\d{1,2}):(\d{2})$/.exec(t) ?? /^(\d{1,2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (h > 23 || min > 59) return null;
  return String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0");
}

export const TIME_PATTERN = "([01][0-9]|2[0-3]):[0-5][0-9]";

export function TimeInput({
  value,
  onValue,
  onBlur,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onValue: (time: string) => void;
}) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      pattern={TIME_PATTERN}
      placeholder={rest.placeholder ?? "hh:mm"}
      value={value}
      onChange={(e) => onValue(typedTime(e.currentTarget.value))}
      onBlur={(e: FocusEvent<HTMLInputElement>) => {
        const t = clockTime(e.currentTarget.value);
        if (t && t !== value) onValue(t);
        onBlur?.(e);
      }}
    />
  );
}
