"use client";
/**
 * A box's head that opens on a tap and is renamed on a long press (his §241 (e): «se toccare i
 * titoli… minimizza o estende, come faccio a modificare i titoli? Tengo premuto»; PAT-13): the
 * name's field lies over the name itself (`useValueEdit`, W-251), so the icon, the value and the
 * score beside it stay where they are. The caller says «Salvato · Annulla».
 */
import type { ReactNode } from "react";
import { nameEditor, useValueEdit } from "./value-edit";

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
  const edit = useValueEdit(
    nameEditor({ value: title, aria: renameLabel, save: onRename }),
    { of: ".k-title" },
  );
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className={"k-head k-hold" + (edit.holding ? " holding" : "")}
        aria-expanded={expanded ? "true" : "false"}
        aria-label={aria}
        {...edit.press(onToggle)}
      >
        {children}
      </button>
      {edit.field}
    </>
  );
}
