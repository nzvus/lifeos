/**
 * A live activity's control (PAT-63; his 30 Nov, §16: «il blocco arancione è centrale… sotto le
 * cose che hanno più priorità, tasti… su… informative o tasti di uscita… non si vede
 * l'avanzamento… per tutta la sessione»; his «yc» on Q-119 (a)). Three pieces around the
 * type's own Box, which stays the ground:
 * - `LiveStrip`, over it — what informs: how far the whole activity is (a count and one
 *   segment per part in its colour, as wide as its share, full when done, the one of now
 *   ringed), under the segments the part of now named in its colour and the time left, and
 *   the way out. In the live head it says itself at a tap (PAT-115, `stripSaid`).
 * - `LiveFoot`, under it, fixed at the screen's foot on the page's own ground (no band:
 *   his §20, Q-125 (1)) — the lit thing's numbers as step tiles (`StepTiles`, the dock's),
 *   then the keys; a step tile among the keys is the wait's length.
 * - `ClockKey`, the foot's one primary — it is the clock: its word is what a tap does, its
 *   number the time, and its colour the state: dim and filling while he waits, green when
 *   a tap starts, the type's colour while he works. A fact never has a key's look.
 * The kit knows no type (PAT-81): words, numbers, hues and taps are the caller's.
 */
import type { CSSProperties, ReactNode } from "react";
import { StepTiles, type DockStepTile } from "./Dock";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export type LivePart = {
  key: string;
  /** Its colour's family (a muscle's: chest · back · shoulders · arms · core · legs). */
  hue?: string;
  /** Its share of the whole (its sets), and how much of it is done (0–1). */
  size: number;
  done: number;
  /** The one of now: ringed. */
  now?: boolean;
  /** Left out today: faint. */
  off?: boolean;
};

/** What the time left is made of: the steps to do, their work at `pace` seconds a rep (none: no step has reps), the waits
 * between them, the changes from a part to the next. */
export type LiveLeft = {
  sets: number;
  workS: number;
  restS: number;
  changeS: number;
  pace?: number | undefined;
};

export type LiveStripData = {
  /** The strip's name for a screen reader («La sessione»). */
  label: string;
  /** How far, in words: its name above («serie»), its value («10 di 27»). */
  /** None: the head names the thing itself (W-116, `LiveHead` `name`). */
  count?: { label: string; shown: string } | undefined;
  parts: readonly LivePart[];
  /** The way out («Finisci»); none once it is over. */
  out?: { label: string; onClick: () => void; icon?: GlyphOf };
  /** Under the segments: the part of now by name, in its colour (so the colours explain
   * themselves, one at a time), and the time left as written («≈ 13 min»). */
  note?: { hue?: string; name: string; left?: string; of?: LiveLeft };
};

export function LiveStrip({
  label,
  count,
  parts,
  out,
  note,
  tap,
}: LiveStripData & {
  /** What a tap on it grows, where it stands in a head (`LiveHead`). */
  tap?: { on: boolean; onClick: () => void } & Record<string, unknown>;
}) {
  const said =
    (count ? count.label + " " + count.shown : label) +
    (note ? ", " + note.name + (note.left ? ", " + note.left : "") : "");
  const { on, ...key } = tap ?? { on: false };
  const Tile = tap ? "button" : "span";
  return (
    <div className="k-livestrip" role="group" aria-label={label}>
      {count && (
        <span className="k-livecount">
          <span className="k-factlabel">{count.label}</span>
          <span className="k-factv">{count.shown}</span>
        </span>
      )}
      <Tile
        className={"k-liveadv" + (note ? " noted" : "") + (on ? " k-grown" : "")}
        aria-label={said}
        {...(tap
          ? { type: "button" as const, "aria-expanded": on, ...key }
          : { role: "img" })}
      >
        <span className="segs">
          {parts.map((p) => (
            <span
              key={p.key}
              className={
                (p.hue ? "mu-" + p.hue : "") +
                (p.now ? " now" : "") +
                (p.off ? " off" : "")
              }
              style={
                {
                  "--n": Math.max(p.size, 1),
                  "--v": Math.round(Math.min(Math.max(p.done, 0), 1) * 100) + "%",
                } as CSSProperties
              }
            >
              <i />
            </span>
          ))}
        </span>
        {note && (
          <span className={"cap" + (note.hue ? " mu-" + note.hue : "")}>
            <b>{note.name}</b>
            {note.left && <span>{note.left}</span>}
          </span>
        )}
      </Tile>
      {out && (
        <button
          type="button"
          className={"k-btn act" + (out.icon ? " k-liveout" : "")}
          onClick={out.onClick}
          {...(out.icon ? { "aria-label": out.label, title: out.label } : {})}
        >
          {/* the way out as its icon alone, set apart (W-115: «una icona di salvataggio») */}
          {out.icon ? <Glyph of={out.icon} size="m" /> : out.label}
        </button>
      )}
    </div>
  );
}

export function ClockKey({
  label,
  clock,
  share = 1,
  aria,
  busy,
  onClick,
  tone,
}: {
  /** What a tap does: «Serie 2», «Serie fatta», «Fatto». */
  label: string;
  /** The time as written («1:21», «+0:12»); none before anything runs. */
  clock?: string;
  /** How much of the wait has passed (0–1): the key fills with it. Nothing to wait: full. */
  share?: number;
  /** Said whole for a screen reader, when the word alone is not enough. */
  aria?: string;
  busy?: boolean;
  onClick: () => void;
  /** The state, as the key's colour: «wait» dim, filling by `share` in the type's colour;
   * «work» the type's colour; none: green, a tap starts. */
  tone?: "wait" | "work";
}) {
  return (
    <button
      type="button"
      className={"k-btn primary k-clockkey" + (tone ? " " + tone : "")}
      style={
        {
          "--share": Math.round(Math.min(Math.max(share, 0), 1) * 100) + "%",
        } as CSSProperties
      }
      {...(aria ? { "aria-label": aria } : {})}
      {...(busy ? { "aria-busy": true, disabled: true } : {})}
      onClick={onClick}
    >
      <span>{label}</span>
      {clock && <b>{clock}</b>}
    </button>
  );
}

export function LiveFoot({
  label,
  fam,
  steps,
  stepsLabel,
  children,
}: {
  /** The control's name for a screen reader («La serie di adesso»). */
  label: string;
  /** The type's colour family (the Box's `fam`): the key's colour while he works. */
  fam?: string;
  /** The lit thing's numbers, each − n +; none: no row. */
  steps: readonly DockStepTile[];
  /** Which thing they are of («serie 2 di 3»). */
  stepsLabel: string;
  /** The keys: the `ClockKey` first, then what is asked, the wait's length (`StepTiles`
   * of one), the rare verbs — sideways. */
  children: ReactNode;
}) {
  return (
    <div
      className={"k-livefoot" + (fam ? " fam-" + fam : "")}
      role="group"
      aria-label={label}
    >
      <StepTiles label={stepsLabel} steps={steps} />
      <div className="k-livekeys">{children}</div>
    </div>
  );
}
