"use client";
/**
 * Dock (PAT-99; his 29 Nov: «il dock va completamente ripensato e deve essere modificabile e
 * personalizzabile»): one strip stuck above the bar, a chip for each thing still worth a tap
 * today, sideways, none with a fixed place or width. A chip is its drawing and what a tap adds,
 * no name (Q-385 (a), rule 03: the drawing says what it is); a tap logs. A chip with a count
 * has two targets (W-123: no timed gesture): the count, tapped, is a field where it is
 * (PAT-13, `MeasureNumber`); the step beside it adds.
 *
 * The edit is the strip itself (his «yc» on Q-98 (a), 29 Nov; rule 05: no pop-up): its chip is
 * held at the strip's right edge, outside the sideways row (VIS-110: never at a row's end);
 * on, every chip is a group — «‹» one place earlier, its name, «×» out — and above the strip
 * sit what is outside, each led by «+», and each thing's step as a tile (− n +). The kit
 * knows no type (PAT-81): names, counts and what a tap does are the caller's.
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { lineKeys } from "./keys";
import { MeasureNumber } from "./MeasureNumber";
import { StepEnds } from "./Stepper";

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
  /** The count typed whole, its own target beside the step (W-123): its number and its save. */
  whole?: { value: number; save: (value: number) => Promise<string | null> };
  /** Already the field (the gallery's typed state). */
  open?: boolean;
};

/** A thing of the edit: in the dock or outside it. */
export type DockThing = {
  key: string;
  of?: GlyphOf;
  name: string;
  /** What a tap of its chip adds («1 capsula»), said quieter on a thing outside. */
  step?: string;
};

/** A thing's step as a tile: its name, the step now, one notch down and up (none at its end). */
export type DockStepTile = {
  key: string;
  label: string;
  shown: string;
  /** What it was the last time, as written: faint beside the name, after the dotted
   * stroke of «the last time» (PAT-63, his §20). */
  was?: string;
  less?: { aria: string; onClick: () => void };
  more?: { aria: string; onClick: () => void };
  /** Typed in place (W-48): the number as typed («500», «1:30»), its unit, and what it sets. */
  typed?: {
    value: string;
    unit?: string;
    grouped?: boolean;
    /** Not known stored: the same number sets it again. */
    again?: boolean;
    onSet: (n: number) => void;
  };
};

export type DockEdit = {
  /** The key's name at rest («Modifica») and while the edit is on («Fatto»): its icon is the
   * standard sign, pencil and check (W-156); the word is said to a screen reader. */
  label: string;
  done: string;
  on: boolean;
  onToggle: () => void;
  /** What is in the dock, in order, and what he could put in. */
  inside: readonly DockThing[];
  outside: readonly DockThing[];
  steps: readonly DockStepTile[];
  onBack: (key: string) => void;
  onOut: (key: string) => void;
  onPut: (key: string) => void;
  /** The three rows' names and each act's, said whole for a screen reader. */
  words: {
    inside: string;
    outside: string;
    steps: string;
    back: (name: string) => string;
    out: (name: string) => string;
    put: (name: string) => string;
  };
};

function Chip({ c }: { c: DockChip }) {
  // its drawing says what it is, its amount what a tap adds (Q-385 (a), rule 03); the name is
  // said only to a screen reader
  const glyph = c.of && <Glyph of={c.of} size="s" />;
  // a count is two visible targets, never a timed gesture (W-123): the count typed whole where
  // it is (PAT-13), the step added
  if (c.whole)
    return (
      <span className="k-chip k-dockchip count" role="group" aria-label={c.name}>
        {glyph}
        <MeasureNumber
          value={c.whole.value}
          shown={<span className="k-dockv">{c.value ?? "–"}</span>}
          label={c.name}
          save={c.whole.save}
          digits={0}
          tap
          open={!!c.open}
          still={!!c.open}
        />
        <button
          type="button"
          className="k-dockstep"
          aria-label={c.aria}
          aria-busy={!!c.busy}
          disabled={!!c.busy}
          onClick={c.onTap}
        >
          {c.step}
        </button>
      </span>
    );
  return (
    <button
      type="button"
      className="k-chip k-dockchip"
      aria-label={c.aria}
      aria-busy={!!c.busy}
      disabled={!!c.busy}
      onClick={c.onTap}
    >
      {glyph}
      <span className="k-dockv">{c.step}</span>
    </button>
  );
}

/** A chip of the strip while he edits: «‹» (never on the first), its name, «×». */
function Placed({ t, first, edit }: { t: DockThing; first: boolean; edit: DockEdit }) {
  return (
    <span
      className="k-chip k-dockchip placed"
      role="group"
      aria-label={t.name}
      // its two keys: Alt ↑ «‹», Del «×» (W-258)
      onKeyDown={lineKeys({
        off: () => edit.onOut(t.key),
        up: first ? undefined : () => edit.onBack(t.key),
      })}
    >
      {!first && (
        <button
          type="button"
          className="k-dockact"
          aria-label={edit.words.back(t.name)}
          onClick={() => edit.onBack(t.key)}
        >
          <Glyph of={{ ui: "back" }} size="s" />
        </button>
      )}
      {t.of && <Glyph of={t.of} size="s" />}
      <span className="k-dockn">{t.name}</span>
      <button
        type="button"
        className="k-dockact"
        aria-label={edit.words.out(t.name)}
        onClick={() => edit.onOut(t.key)}
      >
        <Glyph of={{ ui: "close" }} size="s" />
      </button>
    </span>
  );
}

/**
 * Step tiles (PAT-99, PAT-63): a row of numbers changed one notch at a time, each a tile — its
 * name small above, − n + (the stepper drawn small, 32 drawn and 44 touched, VIS-05). The one
 * piece of the dock's edit and of a live activity's control (design.md 4). None: no row.
 */
export function StepTiles({
  label,
  steps,
}: {
  /** The row's name for a screen reader. */
  label: string;
  steps: readonly DockStepTile[];
}) {
  if (steps.length === 0) return null;
  return (
    <div className="k-dockrow" role="group" aria-label={label}>
      {steps.map((s) => (
        <span key={s.key} className="k-docktile">
          <span className="k-factlabel">
            {s.label}
            {s.was && <i className="was">{s.was}</i>}
          </span>
          <StepEnds
            label={s.label}
            shown={s.shown}
            typed={s.typed}
            less={s.less}
            more={s.more}
          />
        </span>
      ))}
    </div>
  );
}

/** What the edit adds above the strip: each step as a tile, then what is outside. */
function Above({ edit }: { edit: DockEdit }) {
  return (
    <>
      <StepTiles label={edit.words.steps} steps={edit.steps} />
      {edit.outside.length > 0 && (
        <div className="k-dockrow" role="group" aria-label={edit.words.outside}>
          {edit.outside.map((t) => (
            <button
              key={t.key}
              type="button"
              className="k-chip k-dockchip put"
              aria-label={edit.words.put(t.name)}
              onClick={() => edit.onPut(t.key)}
            >
              <Glyph of={{ ui: "add" }} size="s" />
              {t.of && <Glyph of={t.of} size="s" />}
              <span className="k-dockn">{t.name}</span>
              {t.step && <span className="k-meta">{t.step}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * The dock open (PAT-99, PAT-109; Q-131 (a): «the dock and the "+" one piece at two levels»):
 * its «+» is held at the strip's head, outside the sideways row (VIS-110), as the edit's chip
 * at its end; a tap opens the add above the strip, the strip stays put; «×» there shuts it.
 */
export type DockAdd = {
  /** «Aggiungi», and «Chiudi l'aggiunta» while open. */
  label: string;
  close: string;
  on: boolean;
  /**
   * Sunk to its search row after a pick (his W-119, Q-382 (a)): the page behind shows the new
   * entry; «+» (or the search touched) raises it again — `onToggle`, which the caller reads as
   * «raise» while it is low.
   */
  low?: boolean;
  onToggle: () => void;
  /** The add, the caller's (`AddTile` over its things). */
  panel: ReactNode;
};

export function Dock({
  label,
  chips,
  edit,
  add,
  children,
}: {
  /** The strip's name for a screen reader («Al volo»). */
  label: string;
  chips: readonly DockChip[];
  /** What he edits, in place: the strip turns into its own edit. */
  edit?: DockEdit;
  /** Its «+»: the add, opened above the strip (Q-131 (a)). */
  add?: DockAdd;
  /** What belongs to the strip and is drawn outside its row: the toast. */
  children?: ReactNode;
}) {
  if (chips.length === 0 && !edit) return null;
  const on = !!edit?.on;
  return (
    <div className={"k-dock" + (on ? " editing" : "")} aria-label={label}>
      {children}
      {edit && on && <Above edit={edit} />}
      {add?.on && !on && (
        <div
          className={"k-dockwin" + (add.low ? " low" : "")}
          // sunk, its head is what shows: the results scrolled back under it
          ref={(el) => {
            if (el && add.low) el.scrollTop = 0;
          }}
          {...(add.low ? { onFocusCapture: add.onToggle } : {})}
        >
          {add.panel}
        </div>
      )}
      <div className="k-dockbar">
        {add && !on && (
          <button
            type="button"
            className="k-chip k-hchip k-kinadd k-dockadd"
            aria-label={add.on && !add.low ? add.close : add.label}
            aria-expanded={add.on && !add.low}
            onClick={add.onToggle}
          >
            <Glyph of={{ ui: add.on && !add.low ? "close" : "add" }} decorative />
          </button>
        )}
        {edit && on ? (
          <div className="k-dockrow" role="group" aria-label={edit.words.inside}>
            {edit.inside.map((t, i) => (
              <Placed key={t.key} t={t} first={i === 0} edit={edit} />
            ))}
          </div>
        ) : (
          <div className="k-dockrow">
            {chips.map((c) => (
              <Chip key={c.key} c={c} />
            ))}
          </div>
        )}
        {edit && (
          <button
            type="button"
            className="k-chip k-dockedit"
            aria-pressed={on}
            aria-label={on ? edit.done : edit.label}
            onClick={edit.onToggle}
          >
            <Glyph of={{ ui: on ? "done" : "edit" }} decorative />
          </button>
        )}
      </div>
    </div>
  );
}
