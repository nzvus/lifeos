"use client";
/**
 * The day's ciclo in Today's header (the cycle as the line under the title): what changes this
 * day only (PL-43). The button opens a panel: each ciclo's step skipped, or back. Day models
 * and «Cambia la giornata» are gone (PL-61, MOD-32; change 2026-11-07-piano).
 */
import { useState } from "react";
import { Drop, FormError, Key, useTapSave } from "@lifeos/kit";
import { askField } from "./day-toast";

export function DayPlanBar({
  steps,
  skip,
}: {
  steps: { cycleId: string; label: string; skipped: boolean }[];
  skip: (cycleId: string, skipped: boolean) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const { busy: pending, refused, save } = useTapSave();
  if (steps.length === 0) return null;
  return (
    <Drop
      word="Giornata ▾"
      label="Giornata: tocca per cambiarla"
      open={open}
      onOpen={() => setOpen(!open)}
    >
      {steps.map((s) => (
        <Key
          key={s.cycleId}
          rank="quiet"
          off={pending}
          onPress={() =>
            save(() =>
              askField(
                async () => (await skip(s.cycleId, !s.skipped), true),
                () => {},
              ),
            )
          }
        >
          {s.skipped
            ? "Annulla il salto di «" + s.label + "»"
            : "Salta «" + s.label + "»"}
        </Key>
      ))}
      <FormError text={refused} />
    </Drop>
  );
}
