/**
 * A field with no label over it: its key, or the thing it stands in, says what it is;
 * a screen reader hears `label`. With `options` it is a drop-down. Every other field is `Field`.
 */
import type { FieldOption } from "./Field";

export function BareField({
  label,
  word,
  id,
  name,
  value,
  start,
  placeholder,
  options,
  digits = false,
  beside = false,
  onValue,
  onEnter,
}: {
  /** What it is, for a screen reader; none when a `<label>` of the page names it by `id`. */
  label?: string;
  /** One word shown before it, on its line. */
  word?: string;
  id?: string;
  name?: string;
  /** Held by the caller, with `onValue`. */
  value?: string;
  /** Held by its form: what it starts from. */
  start?: string;
  placeholder?: string;
  options?: readonly FieldOption[];
  /** Only digits: the number keys. */
  digits?: boolean;
  /** On one line with its key: it takes the width left. */
  beside?: boolean;
  onValue?: (value: string) => void;
  onEnter?: () => void;
}) {
  const same = {
    id,
    name,
    "aria-label": label,
    ...(value !== undefined ? { value } : {}),
    ...(start !== undefined ? { defaultValue: start } : {}),
    ...(beside ? { style: { flex: 1, minWidth: 0 } } : {}),
    ...(onValue
      ? { onChange: (e: { target: { value: string } }) => onValue(e.target.value) }
      : {}),
  };
  const field = options ? (
    <select className="k-select" {...same}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  ) : (
    <input
      className="k-text"
      {...same}
      placeholder={placeholder}
      {...(digits ? { inputMode: "numeric" as const, autoComplete: "off" } : {})}
      {...(onEnter
        ? {
            onKeyDown: (e: { key: string; preventDefault: () => void }) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              onEnter();
            },
          }
        : {})}
    />
  );
  return word ? (
    <label className="k-line g2">
      <span className="k-meta">{word}</span>
      {field}
    </label>
  ) : (
    field
  );
}
