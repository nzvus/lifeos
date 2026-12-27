"use client";
/**
 * StatoTiles — a line's preps, under its brand · confezione tiles (change 2026-12-04-stato §3b,
 * his W-71): one sideways row, never wrapping (VIS-110); a tap sets or clears a prep, one per
 * group. Round 3 (his W-84 on look F «tutto», changed): no start tile — no cottura picked is the
 * start as bought, which stays data; every tile alike, no bars. Each tile: its drawing faint behind
 * the word (`Glyph` `stato`), the ground filled to what is kept of the thing it changes most, the
 * border and the score in the score's band (W-83 (1)). What a prep changes is said in words, in its
 * grown part (W-273 (3), the user's way A): the tile itself goes on under the row.
 * The tap that sets a prep moves nothing (Q-659 (a), PAT-13): one that is off is set and takes its
 * name, one that is on grows, the next tap shuts it; «Togli» inside clears it. With one already
 * grown a tap on another changes what is in its place. In a lens a tap only looks: it grows at once.
 * More than three (a line's cookings, a food's): squares that share the row, only the drawing — never
 * a row that scrolls; the one last tapped is open, its name on it (his W-147).
 * Off is faint, on whole (Q-415 N1, his W-148) — but in a lens, where nothing is picked.
 */
import { useState, type CSSProperties } from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { useGrown } from "./grown";
import { usePartLight } from "./part-light";
import { useHold } from "./hold";

export type PrepTouch = {
  /** The thing it changes («vitC») and its colour family. */
  key: string;
  family: "vit" | "min" | "water" | "fibre" | "all";
  /** % kept, < 100. */
  kept: number;
  /** The studies' band, in words («0,25–0,75»; Q-334 A). */
  band?: string;
};

export type PrepOption = {
  key: string;
  label: string;
  group: string;
  /** Its drawing's key (`ICONS.stati`): the prep, or the part edibile's refuse. */
  drawing: string;
  touches: readonly PrepTouch[];
  /** The food's score after a tap on it: the whole pick (W-83 (1), stato §22). */
  voto?: number;
  /** Not takeable yet (Q-343 (a)): dimmed; a tap shows only its «cos'è», which says what comes first. */
  off?: boolean;
  /** The start as bought (W-141 M2): on, never tapped off — a tap shows only its «cos'è». */
  locked?: boolean;
  /** No source has a number for it on this food (Q-416 (a)): no fill; it changes nothing. */
  nodata?: boolean;
  /** A hold on it (a tap keeps its job, `useHold`): the caller's — off for this food, on again. */
  onHold?: () => void;
  /**
   * Its choices, in its grown part (how a food is bought, on its lock: his W-165, W-166 «i chip con
   * le icone»): a tap sets one on or off, more can be on. A hold is the same door as the tap.
   */
  chips?: {
    title: string;
    options: readonly { key: string; label: string; drawing: string; on: boolean }[];
    /** All that are on now, whole: two quick taps never undo each other. */
    set: (keys: readonly string[]) => void;
  };
  /** No drawing and no name of its own (a start that has no tile: only its lock). */
  bare?: boolean;
  /** Its «cos'è»: what it is, what it changes on this food (a sentence, the app's words), the source. */
  /** `how`: where it is judged, the tile's «?» (W-116). */
  about?: { what: string; touches: string; source?: string; how?: string };
};

export function PrepTiles({
  label,
  options,
  value,
  onToggle,
  part,
  columns,
  lens,
}: {
  /** What the row is («Stato di Patate»), for screen readers. */
  label: string;
  options: readonly PrepOption[];
  /** The preps on. */
  value: readonly string[];
  onToggle: (key: string) => void;
  /** The part it is of (the line's key): its factors go to the box's micro columns (Q-334 A). */
  part?: string;
  /** Its factors shown in the box's micro columns without a line (a food's own box, Q-336 (a)). */
  columns?: boolean;
  /** A lens (a food's own box): each prep only looked at, none picked — none faint. */
  lens?: boolean;
}) {
  // its line, lit, gives the box its factors (`IngredientTable`, Q-334 A): the sentence goes
  const light = usePartLight();
  const published = columns ?? !!(part && light?.setFactors);
  // the prep last tapped: named while it is on; one only read is named while it is grown
  const [last, setLast] = useState<string | null>(null);
  const grown = useGrown();
  const reads = (o: PrepOption) => !!(o.off || o.locked);
  const named = options.find((o) => o.key === last && !reads(o) && value.includes(o.key));
  const open = options.find((o) => o.key === grown.key && o.about);
  const Part = grown.inside?.PrepPart;
  const tap = (o: PrepOption) => {
    const is = open?.key === o.key;
    setLast(o.key);
    // only read (dimmed, or as bought), or on a line and on: it grows, the next tap shuts it
    if (reads(o) || (value.includes(o.key) && !(lens && is))) return grown.toggle(o.key);
    onToggle(o.key);
    // its ingredient lit: the box's columns show it with its factors (Q-334 A)
    if (part) light?.set(part);
    // looked at in a food's box: it grows at once, and shut it is lit no more. On a line the tap
    // that sets it moves nothing (Q-659 (a)); with words already open its own take their place
    if (lens || open) grown.toggle(o.key);
  };
  // the names of more than three do not fit a phone's row (320: six tiles in 226 px)
  const squares = options.length > 3;
  return (
    <>
      <div
        className={
          "k-hrow k-statorow" +
          (squares ? " sq" : "") +
          (lens ? " lens" : "") +
          (open && Part ? " grown" : "")
        }
        role="group"
        aria-label={label}
      >
        {options.map((o) => (
          <PrepTile
            key={o.key}
            o={o}
            on={o.locked || value.includes(o.key)}
            open={squares && (named ?? open)?.key === o.key}
            grown={open?.key === o.key && !!Part}
            tile={o.about ? grown.tile(o.key) : {}}
            worst={o.touches.reduce<PrepTouch | null>(
              (w, t) => (!w || t.kept < w.kept ? t : w),
              null,
            )}
            onHold={o.chips ? () => open?.key !== o.key && grown.toggle(o.key) : o.onHold}
            onClick={() => tap(o)}
          />
        ))}
      </div>
      {open && Part && (
        <Part
          key={open.key}
          grown={grown}
          o={open}
          published={published}
          onTake={
            lens || reads(open) || !value.includes(open.key)
              ? undefined
              : () => {
                  grown.shut();
                  onToggle(open.key);
                }
          }
        />
      )}
    </>
  );
}

/** The row while its preps are read: the tile's own shape, a shimmer in it (PAT-71, W-251). */
export function PrepTilesWaiting() {
  return (
    <div className="k-hrow k-statorow sq" aria-busy="true">
      <span className="k-chip k-hchip k-stato k-skel" aria-hidden="true" />
    </div>
  );
}

/** One prep's tile: a tap is the row's, a hold the caller's (`useHold`: a tap keeps its job). */
function PrepTile({
  o,
  on,
  open,
  grown,
  tile,
  worst,
  onHold,
  onClick,
}: {
  o: PrepOption;
  on: boolean;
  open: boolean;
  /** Its part is drawn under the row (`useGrown`), and what that asks of the tile. */
  grown: boolean;
  tile: object;
  worst: PrepTouch | null;
  onHold: (() => void) | undefined;
  onClick: () => void;
}) {
  // with nothing to change on it a hold does nothing: only a tap sets it or clears it (W-258)
  const hold = useHold(onHold ?? null);
  return (
    <button
      type="button"
      className={
        "k-chip k-hchip k-stato" +
        (on ? " on" : "") +
        (o.locked ? " locked" : "") +
        (o.nodata ? " nodata" : "") +
        (o.bare ? " bare" : "") +
        (onHold ? " k-hold" : "") +
        (open ? " open" : "") +
        (grown ? " k-grown" : "")
      }
      aria-pressed={on}
      {...(o.about ? { "aria-expanded": grown } : {})}
      {...tile}
      // a square shows no name, its score is the border's colour: both said in words
      aria-label={o.label + (o.voto !== undefined ? ", voto " + o.voto : "")}
      // the kit's one disabled look (dimmed, no fill); a tap still says why
      aria-disabled={o.off || undefined}
      {...hold}
      onClick={onClick}
      style={
        {
          ...(worst
            ? {
                "--kept": Math.min(worst.kept, 100) + "%",
                "--tone": `var(--stato-${worst.family})`,
              }
            : {}),
          ...(o.voto !== undefined ? { "--vtone": F.judge(o.voto).tone } : {}),
        } as CSSProperties
      }
    >
      {!o.bare && (
        <span className="k-statodraw" aria-hidden>
          <Glyph of={{ stato: o.drawing }} size="l" />
        </span>
      )}
      {/* a bare tile's word only once it says something: open, or dimmed (what is missing) */}
      <span className="k-statoname">{o.bare && !open && !o.off ? "" : o.label}</span>
      {o.locked && (
        <span className="k-statolock" aria-hidden>
          <Glyph of={{ ui: "lock" }} size="xs" />
        </span>
      )}
    </button>
  );
}
