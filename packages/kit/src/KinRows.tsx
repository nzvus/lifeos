"use client";
/**
 * KinRows (PAT-103, his §157, §160, §163): a thing's parents and children as two sideways rows,
 * told apart by colour (VIS-06: they scroll, never wrap). Each row starts with its «+» and the
 * row's icon, as small as a chip; a row with no chips is that button alone, square, the row's full
 * width, its words written. A chip has two zones: its multiplier (a bare number) opens in place
 * into − k + (PAT-13), its name goes to that thing. «+» on the parents' row opens the add tile
 * (PAT-109) under the rows, each result the caller's own row (Q-380 (a)), scrolling inside; on the children's it makes one.
 * Down, not sideways, when what the things hold says so (`goesDown`, W-214): the «+» at the head,
 * then a line each (`LineCells`: multiplier · name · value · score, its strip), 10 then «+10». The kit knows no type (PAT-81): words and callbacks come from the caller.
 */
import { useState } from "react";
import { AddTile, type AddResult } from "./AddTile";
import type { BoxEntry } from "./Box";
import { goesDown } from "./down";
import { Glyph } from "./Glyph";
import { LineCells } from "./LineCells";
import { List } from "./List";
import { StepEnds } from "./Stepper";
import { WORDS } from "./words";

export type KinChip = {
  key: string;
  name: string;
  /** The multiplier, already formatted, a bare number («1,5»; his §163: no «×»). */
  k: string;
  /** Its name goes to that thing: a callback in place, else a link. */
  onGo?: () => void;
  href?: string;
  /** Its multiplier, stepped when the «× k» is opened. */
  step?: {
    minus: string;
    plus: string;
    onMinus: () => void;
    onPlus: () => void;
    /** Typed in place (W-48): the multiplier set to a number. */
    onSet?: (k: number) => void;
  };
  /**
   * Not kin yet, offered (his Q-193 (a)): drawn dashed as a planned (VIS-22), a tap links it —
   * never linked by itself.
   */
  offer?: { label: string; onTake: () => void };
  /** Its own values, for a line down the list: what a portion holds, its score, its strip. */
  line?: {
    value?: string | null;
    score?: BoxEntry["score"] | undefined;
    strip?: BoxEntry["strip"] | undefined;
  };
};

/** How many values stand beside a kin's name (`goesDown`): its value and its score. */
const valuesOf = (c: KinChip) =>
  (c.line?.value ? 1 : 0) + (c.line?.score && c.line.score.value !== null ? 1 : 0);

type Side = "parents" | "children";
/** The caller's words (PAT-81): each row's name and its «+»'s, the search's, «× k» opened. */
export type KinWords = Record<Side, { row: string; add: string }> & {
  find: string;
  edit: (name: string) => string;
};

export function KinRows({
  parents,
  children,
  candidates,
  onAddParent,
  onAddChild,
  words,
}: {
  words: KinWords;
  parents: KinChip[];
  children: KinChip[];
  /** What «+ genitore» offers, in the caller's order, each drawn by the caller (`node`). */
  candidates: readonly AddResult[];
  onAddParent?: (id: string) => void;
  /** A child is a new copy of this thing: no search, one tap. */
  onAddChild?: () => void;
}) {
  const [finding, setFinding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  /** Its multiplier: a number that opens in place into − k +. */
  const times = (id: string, c: KinChip) =>
    open === id && c.step ? (
      // the kit's one stepper (W-48): − and + the chip's own ends, the multiplier typed
      <StepEnds
        label={words.edit(c.name)}
        shown={c.k}
        {...(c.step!.onSet ? { typed: { value: c.k, onSet: c.step!.onSet } } : {})}
        less={{ aria: c.step!.minus, onClick: c.step!.onMinus }}
        more={{ aria: c.step!.plus, onClick: c.step!.onPlus }}
        onShut={() => setOpen(null)}
      />
    ) : c.step ? (
      <button
        type="button"
        className="k-num k-kink"
        aria-expanded={false}
        aria-label={words.edit(c.name)}
        onClick={() => setOpen(id)}
      >
        {c.k}
      </button>
    ) : (
      <b className="k-num k-kink">{c.k}</b>
    );
  /** Its name, which goes to that thing. */
  const nameOf = (c: KinChip) =>
    c.onGo ? (
      <button type="button" className="k-kinname" title={c.name} onClick={c.onGo}>
        {c.name}
      </button>
    ) : c.href ? (
      <a className="k-kinname" href={c.href} title={c.name}>
        {c.name}
      </a>
    ) : (
      <span className="k-kinname" title={c.name}>
        {c.name}
      </span>
    );
  // a parent's tile in its tone, the same as its share of the ingredients' grounds: the row is
  // their legend (his §180, «quando ci sono più genitori»)
  const chip = (side: Side, c: KinChip, n = 0) => {
    const id = side + ":" + c.key;
    const editing = open === id && !!c.step;
    if (c.offer)
      return (
        <button
          key={c.key}
          type="button"
          className="k-chip k-hchip k-kin offer"
          aria-label={c.offer.label}
          onClick={c.offer.onTake}
        >
          <b className="k-num k-kink">{c.k}</b>
          <span className="k-kinname">{c.name}</span>
        </button>
      );
    return (
      <span
        key={c.key}
        className={
          "k-chip static k-hchip k-kin" +
          (side === "parents" ? " t" + (n % 3) : "") +
          (editing ? " open" : "")
        }
      >
        {times(id, c)}
        {nameOf(c)}
      </span>
    );
  };
  // a kin as a line of the list: the ingredient line's cells, its multiplier first
  const line = (side: Side, c: KinChip, n: number, bare: boolean) => {
    const id = side + ":" + c.key;
    return (
      <LineCells
        key={c.key}
        name={c.name}
        {...c.line}
        className={
          " k-kinline " +
          side +
          (side === "parents" ? " t" + (n % 3) : "") +
          (bare ? " bare" : "") +
          (open === id && c.step ? " open" : "")
        }
        lead={times(id, c)}
        named={nameOf(c)}
      />
    );
  };
  const row = (side: Side, chips: KinChip[], add?: () => void) => {
    const kin = chips.filter((c) => !c.offer);
    const down = goesDown(kin.map((c) => ({ name: c.name, values: valuesOf(c) })));
    const bare = kin.every((c) => valuesOf(c) === 0);
    const beside = down ? chips.filter((c) => c.offer) : chips;
    return (
      <>
        <div
          className={"k-hrow k-kinrow " + side}
          role="group"
          aria-label={words[side].row}
        >
          {add && (
            <button
              type="button"
              className={"k-chip k-hchip k-kinadd" + (beside.length === 0 ? " wide" : "")}
              aria-label={words[side].add}
              {...(side === "parents" ? { "aria-expanded": finding } : {})}
              onClick={add}
            >
              <Glyph of={{ ui: "add" }} decorative />
              <Glyph of={{ ui: side }} decorative />
              {beside.length === 0 && <span>{words[side].add}</span>}
            </button>
          )}
          {beside.map((c, n) => chip(side, c, n))}
        </div>
        {down && (
          <List label={words[side].row} gap={1}>
            {kin.map((c, n) => line(side, c, n, bare))}
          </List>
        )}
      </>
    );
  };
  return (
    <div className="k-stack g1 k-kinrows">
      {row("parents", parents, onAddParent ? () => setFinding((f) => !f) : undefined)}
      {finding && onAddParent && (
        <div className="k-kinfind">
          <AddTile
            results={candidates}
            onPick={(x) => {
              setFinding(false);
              onAddParent(x.id);
            }}
            onClose={() => setFinding(false)}
            words={{
              add: words.parents.add,
              search: words.find,
              name: words.find,
              close: WORDS.close,
              none: WORDS.noMatch,
            }}
          />
        </div>
      )}
      {row("children", children, onAddChild)}
    </div>
  );
}
