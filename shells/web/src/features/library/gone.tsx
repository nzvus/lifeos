"use client";
/**
 * What was archived of a thing, in its box (RI-08, RI-09, MA-07, CO-06 of W-286; MOD-20, PAT-19): an
 * ingrediente's marche and confezioni, a pasto's ricette. The list's own «Disusati», a word key of the
 * box's actions row, there only where something is: a tap opens under the row (PAT-100), and shuts,
 * each one as the list draws an archived thing, with its «Ripristina» and its «Elimina».
 * Not `pressed`: a chip that is on has no readable ground in a box's actions row (kit.css).
 */
import { useState, type ReactNode } from "react";
import { List, type PlanAction } from "@lifeos/kit";
import { common } from "@/i18n/common";
import type { LibraryRow } from "./library";

const label = common.list.disused;

export function useGone() {
  // the box whose archived ones are shown
  const [on, setOn] = useState<string | null>(null);
  return {
    /** A box's actions with that key before them: one of the row's keys is open at a time. */
    beside(
      r: LibraryRow,
      draw: (x: LibraryRow) => ReactNode,
      actions: PlanAction[],
    ): PlanAction[] {
      if (!r.gone?.length) return actions;
      const open = on === r.key;
      const other = actions.find((a) => "opened" in a && a.opened);
      return [
        {
          key: "gone",
          label,
          aria: label + ": " + r.name,
          onClick: () => {
            if (other && "onClick" in other) other.onClick();
            setOn(open ? null : r.key);
          },
          ...(open ? { opened: <List label={label}>{r.gone.map(draw)}</List> } : {}),
        },
        ...actions.map((a): PlanAction =>
          open && "onClick" in a && a.pressed !== undefined
            ? {
                ...a,
                onClick: () => {
                  setOn(null);
                  a.onClick();
                },
              }
            : a,
        ),
      ];
    },
  };
}
