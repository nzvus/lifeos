"use client";
/**
 * A box's head that opens on a tap and is renamed on a long press (his §241 (e): «se toccare i
 * titoli… minimizza o estende, come faccio a modificare i titoli? Tengo premuto»; PAT-13). Held,
 * the title is a field where it was: Enter or leaving saves through `onRename`, which answers a
 * refusal (kept in the field, marked) or null; Esc puts it back. The caller says «Salvato ·
 * Annulla».
 */
import { useState, type ReactNode } from "react";
import { useFieldSave } from "./field-save";
import { useHold } from "./hold";

export function HoldHead({
  title,
  expanded,
  aria,
  onToggle,
  onRename,
  renameLabel,
  children,
}: {
  title: string;
  expanded: boolean;
  aria: string;
  onToggle: () => void;
  onRename: (name: string) => Promise<string | null>;
  /** The field's name for a screen reader («Nome»), from the caller. */
  renameLabel: string;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const { holding, handlers } = useHold(() => setEditing(true));
  const field = useFieldSave({
    value: title,
    // an empty name puts the old one back
    parse: (raw) => ({ ok: raw.trim() || title }),
    save: onRename,
    close: () => setEditing(false),
  });
  if (editing)
    return (
      <input
        className="k-head k-rename"
        type="text"
        defaultValue={title}
        aria-label={renameLabel}
        onFocus={(e) => e.currentTarget.select()}
        {...field}
      />
    );
  return (
    <button
      type="button"
      className={"k-head k-hold" + (holding ? " holding" : "")}
      onClick={onToggle}
      aria-expanded={expanded ? "true" : "false"}
      aria-label={aria}
      {...handlers}
    >
      {children}
    </button>
  );
}
