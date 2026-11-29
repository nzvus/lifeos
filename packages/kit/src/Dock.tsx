"use client";
/**
 * Dock (PAT-99; his 29 Nov: «il dock va completamente ripensato e deve essere modificabile e
 * personalizzabile»): one strip stuck above the bar, a chip for each thing still worth a tap
 * today, sideways, none with a fixed place or width. A chip is its drawing, its name, the
 * count now when it has one, and what a tap adds; a tap logs. A chip that holds a count is
 * also typed whole: held (his §241 (e), `useHold`; the keyboard: the menu key), the count is a
 * field where it is (PAT-13, `MisuraNumber`). The last chip opens what he edits. The kit knows
 * no type (PAT-81): names, counts and what a tap does are the caller's.
 */
import { useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useHold } from "./hold";
import { MisuraNumber } from "./MisuraNumber";

export type DockChip = {
  key: string;
  of?: GlyphOf;
  /** «Passi», «Caffè». */
  name: string;
  /** The count now («4.200»), when the thing has one. */
  value?: string;
  /** What a tap adds: «+500», «1 capsula». */
  step: string;
  /** The tap, said whole for a screen reader («Segna Caffè, 1 capsula»). */
  aria: string;
  busy?: boolean;
  onTap: () => void;
  /** Held, the count is typed whole: its number and its save (a refusal, or null). */
  whole?: { value: number; save: (value: number) => Promise<string | null> };
  /** Already the field (the gallery's held state). */
  open?: boolean;
};

function Chip({ c }: { c: DockChip }) {
  const [editing, setEditing] = useState(!!c.open);
  // the gallery's held state is drawn, never focused: a focus would scroll the page
  const [still, setStill] = useState(!!c.open);
  const hold = () => {
    setStill(false);
    setEditing(true);
  };
  const { holding, handlers } = useHold(c.whole ? hold : undefined);
  const head = (
    <>
      {c.of && <Glyph of={c.of} size="s" />}
      <span className="k-dockn">{c.name}</span>
    </>
  );
  if (c.whole && editing)
    return (
      <span className="k-chip k-dockchip editing" role="group" aria-label={c.name}>
        {head}
        <MisuraNumber
          value={c.whole.value}
          shown={c.value}
          label={c.name}
          save={c.whole.save}
          open
          still={still}
          onDone={() => setEditing(false)}
        />
      </span>
    );
  return (
    <button
      type="button"
      className={
        "k-chip k-dockchip" + (c.whole ? " k-hold" + (holding ? " holding" : "") : "")
      }
      aria-label={c.aria}
      aria-busy={!!c.busy}
      disabled={!!c.busy}
      {...handlers}
      onClick={c.onTap}
    >
      {head}
      {c.value !== undefined && <span className="k-dockv">{c.value}</span>}
      <span className="k-meta">{c.step}</span>
    </button>
  );
}

export function Dock({
  label,
  chips,
  edit,
  children,
}: {
  /** The strip's name for a screen reader («Al volo»). */
  label: string;
  chips: readonly DockChip[];
  /** What he edits: the chip's word and what it opens. */
  edit?: { label: string; onClick: () => void };
  /** What belongs to the strip and is drawn outside its row: the edit's sheet, the toast. */
  children?: ReactNode;
}) {
  if (chips.length === 0 && !edit) return null;
  return (
    <div className="k-dock" aria-label={label}>
      {children}
      <div className="k-dockrow">
        {chips.map((c) => (
          <Chip key={c.key} c={c} />
        ))}
        {edit && (
          <button type="button" className="k-chip k-dockedit" onClick={edit.onClick}>
            {edit.label}
          </button>
        )}
      </div>
    </div>
  );
}
