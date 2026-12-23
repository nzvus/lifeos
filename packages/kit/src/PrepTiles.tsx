"use client";
/**
 * StatoTiles — a line's preps, under its brand · confezione tiles (change 2026-12-04-stato §3b,
 * his W-71): one sideways row, never wrapping (VIS-110); a tap sets or clears a prep, one per
 * group. Round 3 (his W-84 on look F «tutto», changed): no start tile — no cottura picked is the
 * start as bought, which stays data; every tile alike, no bars. Each tile: its drawing faint behind
 * the word (`Glyph` `stato`), the ground filled to what is kept of the thing it changes most, the
 * border and the score in the score's band (W-83 (1)). What a prep changes is said in words, in its
 * «cos'è» under the row (Q-319 (a): one look for every explained thing).
 * The tap that sets a prep moves nothing (Q-659 (a), PAT-13): one that is off is set and takes its
 * name, one that is on opens its words, the next tap clears it. With words already open a tap on
 * another prep changes them in their place. In a lens a tap only looks: it opens the words at once.
 * More than three (a line's cookings, a food's): squares that share the row, only the drawing — never
 * a row that scrolls; the one last tapped is open, its name on it (his W-147).
 * Off is faint, on whole (Q-415 N1, his W-148) — but in a lens, where nothing is picked.
 */
import { useState, type CSSProperties } from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { WORDS } from "./words";
import { InfoTile } from "./InfoTile";
import { rowBefore } from "./shut-outside";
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
   * Held, the row turns into these chips, in place (how a food is bought, on its lock: his W-165
   * «tenendo premuto», W-166 «i chip con le icone»): a tap sets one on or off, more can be on.
   * No text under them: it pushed the rest of the box by 52 px (PAT-13 «nothing moves», W-251);
   * the tile's own «cos'è» says how it is changed.
   */
  chips?: {
    title: string;
    options: readonly { key: string; label: string; drawing: string; on: boolean }[];
    toggle: (key: string) => void;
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
  // the prep last tapped, named while it is on; `words`: its «cos'è» is open under the row
  const [last, setLast] = useState<{ key: string; words: boolean } | null>(null);
  const named = options.find(
    (o) => o.key === last?.key && (o.off || o.locked || value.includes(o.key)),
  );
  const shown = last?.words ? named : undefined;
  // the tile held: the row is its chips until one is tapped, or it is held again
  const [choosing, setChoosing] = useState<string | null>(null);
  const chosen = options.find((o) => o.key === choosing)?.chips;
  if (chosen)
    return (
      <div className="k-hrow k-statorow" role="group" aria-label={chosen.title}>
        {chosen.options.map((c) => (
          <PrepTile
            key={c.key}
            o={{
              key: c.key,
              label: c.label,
              group: "start",
              drawing: c.drawing,
              touches: c.on ? [{ key: "all", family: "all", kept: 100 }] : [],
              locked: c.on,
            }}
            on={c.on}
            open={false}
            worst={c.on ? { key: "all", family: "all", kept: 100 } : null}
            onHold={() => setChoosing(null)}
            onClick={() => {
              chosen.toggle(c.key);
              setChoosing(null);
            }}
          />
        ))}
      </div>
    );
  // the names of more than three do not fit a phone's row (320: six tiles in 226 px)
  const squares = options.length > 3;
  return (
    <>
      <div
        className={"k-hrow k-statorow" + (squares ? " sq" : "") + (lens ? " lens" : "")}
        role="group"
        aria-label={label}
      >
        {options.map((o) => {
          const on = o.locked || value.includes(o.key);
          const worst = o.touches.reduce<PrepTouch | null>(
            (w, t) => (!w || t.kept < w.kept ? t : w),
            null,
          );
          return (
            <PrepTile
              key={o.key}
              o={o}
              on={on}
              open={squares && named?.key === o.key}
              worst={worst}
              onHold={o.chips ? () => setChoosing(o.key) : o.onHold}
              onClick={() => {
                const open = shown?.key === o.key;
                // dimmed: its «cos'è» only, a second tap hides it
                if (o.off || o.locked)
                  return setLast(open ? null : { key: o.key, words: true });
                // on, its words shut: the tap opens them, nothing changes (Q-659 (a))
                if (on && !open) return setLast({ key: o.key, words: true });
                setLast(on ? null : { key: o.key, words: !!lens || !!shown });
                onToggle(o.key);
                // its ingredient lit: the box's columns show it with its factors (Q-334 A)
                if (part) light?.set(part);
              }}
            />
          );
        })}
      </div>
      {shown?.about && (
        <InfoTile
          // a tap outside shuts its words, the prep stays picked (Q-472 (b))
          shut={{ run: () => setLast(null), keep: rowBefore() }}
          title={shown.label}
          // the box's micro columns say what it changes beside each micro: the sentence only
          // where no box shows them (rule 03; Q-334 A)
          text={
            shown.about.what +
            (published || !shown.about.touches ? "" : " " + shown.about.touches)
          }
          explain={{
            ...(shown.voto !== undefined ? { tone: F.judge(shown.voto).tone } : {}),
            ...(shown.about.source ? { source: shown.about.source } : {}),
          }}
          {...(shown.about.how
            ? { why: { href: shown.about.how, label: WORDS.how + ": " + shown.label } }
            : {})}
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
  worst,
  onHold,
  onClick,
}: {
  o: PrepOption;
  on: boolean;
  open: boolean;
  worst: PrepTouch | null;
  onHold: (() => void) | undefined;
  onClick: () => void;
}) {
  // with nothing to change on it a hold does nothing: only a tap sets it or clears it (W-258)
  const { holding, handlers } = useHold(onHold ?? null);
  return (
    <button
      type="button"
      className={
        "k-chip k-hchip k-stato" +
        (on ? " on" : "") +
        (o.locked ? " locked" : "") +
        (o.nodata ? " nodata" : "") +
        (o.bare ? " bare" : "") +
        (onHold ? " k-hold" + (holding ? " holding" : "") : "") +
        (open ? " open" : "")
      }
      aria-pressed={on}
      // a square shows no name, its score is the border's colour: both said in words
      aria-label={o.label + (o.voto !== undefined ? ", voto " + o.voto : "")}
      // the kit's one disabled look (dimmed, no fill); a tap still says why
      aria-disabled={o.off || undefined}
      {...handlers}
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

/** The fields a micro column shows (the share eaten, the weight and the starch are not micros). */
const NOT_MICRO = new Set(["all", "weight", "resistant", "resistantKept"]);

/**
 * What the preps on keep of each micro, together (the product of their shares), his own over it;
 * the band when one prep alone changes it. Pure.
 */
export function factorsBy(
  options: readonly PrepOption[],
  on: readonly string[],
  own: Readonly<Record<string, number>> = {},
): Record<string, { kept: number; own?: boolean; band?: string }> {
  const by: Record<string, { kept: number; n: number; band?: string }> = {};
  for (const o of options)
    if (on.includes(o.key))
      for (const t of o.touches) {
        if (NOT_MICRO.has(t.key)) continue;
        const was = by[t.key];
        by[t.key] = was
          ? { kept: (was.kept * t.kept) / 100, n: was.n + 1 }
          : { kept: t.kept, n: 1, ...(t.band ? { band: t.band } : {}) };
      }
  const out: Record<string, { kept: number; own?: boolean; band?: string }> = {};
  for (const [k, v] of Object.entries(by))
    out[k] = {
      kept: Math.round(v.kept * 10) / 10,
      ...(v.n === 1 && v.band ? { band: v.band } : {}),
    };
  for (const [k, kept] of Object.entries(own))
    if (out[k]) out[k] = { ...out[k], kept, own: true };
  return out;
}
