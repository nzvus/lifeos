"use client";
/**
 * A live activity's screen, round K (PAT-63; his W-107…W-113, 5 Dec, «mi piace»; photos
 * `LIFEOS/review/2026-12-05/study/FK1-360.png`, `FK2-360.png`, `FK4-360.png`). One level, no box:
 * - `LiveHead`: the row's score tile (the shut-row score of every box, his §234) beside the
 *   `LiveStrip`, all 44 high; a tap on the score takes it out of the head and opens it below;
 *   the name held shows the whole thing's verbs in their place, as a chip held does (Q-581 (a)).
 * - `LiveChips`: the parts in one sideways row that fades at its edge, the add at its head; each
 *   chip its name over a mark per step — a warm-up small, a done one filled in its judged colour,
 *   one to do a ring; a part left out faint and hatched. A hold shows its verbs in the row's place.
 * - `LiveViews`: the card under them, its views one tap apart, two dots in its corner (VIS-70).
 * - `LiveSerie` + `LiveKeys`: the lit part's steps as bars — done solid in its judged colour,
 *   to do outline + hatch (VIS-22), the last time a section at its foot with its number
 *   (Q-426 (a)) — and the wait before each as a block between them, judged too, with its own
 *   section; the legend in three tiles.
 * - `LiveSteps`: the foot, every tile one line — − at one end, + at the other, the icon, the
 *   number and its word in the middle; the part's numbers on its colour; the key under them.
 * - `BlockHead`, `StackCells`, `BandRows`, `PairTiles`: the second view, every fact a tile (W-113).
 * The kit knows no type (PAT-81): words, numbers, hues, icons and taps are the caller's.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AboutTile } from "./About";
import { rowBefore } from "./shut-outside";
import { RowScore } from "./Box";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useHold } from "./hold";
import { useHoldAway } from "./hold-away";
import { useRowSlide } from "./row-slide";
import { loneSymbols, VariantChip } from "./VariantRow";
import { InfoTile, type InfoTileData } from "./InfoTile";
import { StepEnds } from "./Stepper";
import type { DockStepTile } from "./Dock";
import { Score, type CriteriaData } from "./Score";

/** How a done thing went against what it was meant to be (heat good · fair · bad). */
export type Judged = "good" | "fair" | "bad";

const mu = (h?: string) => (h ? " mu-" + h : "");
const pct = (v: number) => Math.round(Math.min(Math.max(v, 0), 1) * 1000) / 10 + "%";
const judged = (j?: Judged) => (j ? " j-" + j : "");

/* ---------- the head ---------- */

/** The one advice of now (MOD-52, W-129 (30), Q-433 (b)): what it is about, what to do, its «?» —
 * the explained tile, in the foot above the key. */
export type LiveAdviceData = Pick<InfoTileData, "title" | "text" | "why">;

export function LiveHead({
  name,
  score,
  scoreLabel: scoreLabel,
  held,
  children,
}: {
  /** The thing's name alone, a tile at the far left, the score after it (W-116: «Pull»). */
  name?: string | undefined;
  /** The score so far; none: the strip alone. */
  score?: CriteriaData | undefined;
  /** «Il voto: aprilo». */
  scoreLabel: string;
  /** The whole thing's verbs: the name held shows them in place of the score and the strip, a
   * tap on it (its aria `shut`) puts those back. None now: the name is only read. */
  held?: { label: string; shut: string; verbs: readonly LiveVerb[] } | undefined;
  /** The `LiveStrip`. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  const { handlers } = useHold(held && (() => setOn(true)));
  const none = !held;
  // the verbs gone (a set starts): the head is back, and stays so when they return
  useEffect(() => {
    if (none) setOn(false);
  }, [none]);
  const shut = !open && !!score;
  const row = on && held && (
    <div className="k-livehead held" role="group" aria-label={held.label}>
      <button
        type="button"
        className="k-livename"
        aria-label={name + ": " + held.shut}
        aria-expanded="true"
        onClick={() => setOn(false)}
      >
        <span>{name}</span>
      </button>
      <VerbTiles verbs={held.verbs} />
    </div>
  );
  const title = held ? (
    <button type="button" className="k-livename" aria-expanded="false" {...handlers}>
      {name}
    </button>
  ) : (
    <span className="k-livename">{name}</span>
  );
  return (
    <>
      {row || (
        <div className="k-livehead">
          {name && title}
          {shut && (
            <button
              type="button"
              className="k-livevoto"
              aria-label={scoreLabel}
              aria-expanded={false}
              onClick={() => setOpen(true)}
            >
              <RowScore score={score} />
            </button>
          )}
          {children}
        </div>
      )}
      {open && score && (
        <div className="k-livevotoopen">
          <Score data={score} initialOpen onShut={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

/* ---------- the parts' row ---------- */

export type LiveMark = { warmup?: boolean; done?: Judged | true };

export type LiveChip = {
  key: string;
  name: string;
  hue?: string;
  marks: readonly LiveMark[];
  /** Its movement with its tool's mark: small it stands for the name (W-214, `VariantTile`). */
  symbol?: GlyphOf;
  /** Left out today: faint and hatched, its marks dashes. */
  off?: boolean;
};

/** A verb of the chip held, a tile like the chips: its icon over its word (rule 04). */
export type LiveVerb = {
  key: string;
  label: string;
  /** A drawn icon's name (`Glyph` `icon`). */
  icon: string;
  onClick: () => void;
  /** It deletes: in the danger colour, among the last. */
  danger?: boolean;
};

/** The verbs of what is held, a tile each: a chip's row and the head draw the same ones. */
const VerbTiles = ({ verbs }: { verbs: readonly LiveVerb[] }) =>
  verbs.map((v) => (
    <button
      key={v.key}
      type="button"
      className={"k-livechip verb" + (v.danger ? " danger" : "")}
      onClick={v.onClick}
    >
      <Glyph of={{ icon: v.icon }} size="s" decorative />
      <span className="n">{v.label}</span>
    </button>
  ));

const ChipMarks = ({ c }: { c: LiveChip }) => (
  <span className="marks" aria-hidden="true">
    {c.marks.map((m, i) => (
      <i
        key={i}
        className={
          (m.warmup ? "w" : "") +
          (m.done ? " d" + (m.done === true ? "" : judged(m.done)) : "")
        }
      />
    ))}
  </span>
);

export function LiveChips({
  label,
  chips,
  lit,
  pick,
  add,
  onHold,
  held,
}: {
  label: string;
  chips: readonly LiveChip[];
  lit: string | null;
  pick: (key: string) => void;
  add?: { label: string; onClick: () => void };
  /** A chip held (½ s): the caller gives its verbs as `held`. */
  onHold?: (key: string) => void;
  /** The chip held and its verbs, in the row's place: the chip first — a tap on it shuts the
   * row (`onShut`, its aria `shut`) — then a tile a verb. */
  held?: {
    key: string;
    label: string;
    verbs: readonly LiveVerb[];
    shut: string;
    onShut: () => void;
  };
}) {
  const row = useRef<HTMLDivElement>(null);
  const hold = useHoldAway(onHold);
  // the lit chip in view: under the finger that tapped it, else by the least scroll
  const slide = useRowSlide(row, lit);
  const lone = loneSymbols(chips);
  // the held row from its start, the chip in view; faded at its edge only when it scrolls
  const heldRow = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const heldKey = held ? held.key + ":" + held.verbs.length : null;
  useEffect(() => {
    const r = heldRow.current;
    if (!r) return;
    r.scrollLeft = 0;
    setOver(r.scrollWidth > r.clientWidth + 1);
  }, [heldKey]);
  if (held) {
    const c = chips.find((k) => k.key === held.key);
    return (
      <div
        className={"k-livechips held" + (over ? " over" : "")}
        role="group"
        aria-label={held.label}
        ref={heldRow}
      >
        {c && (
          <button
            type="button"
            className={"k-livechip on" + mu(c.hue) + (c.off ? " off" : "")}
            aria-label={c.name + ": " + held.shut}
            aria-expanded="true"
            onClick={held.onShut}
          >
            <span className="n">{c.name}</span>
            <ChipMarks c={c} />
          </button>
        )}
        <VerbTiles verbs={held.verbs} />
      </div>
    );
  }
  return (
    <div
      className="k-livechips"
      role="group"
      aria-label={label}
      ref={row}
      onClickCapture={slide}
    >
      {add && (
        <button
          type="button"
          className="k-livechip add"
          aria-label={add.label}
          onClick={add.onClick}
        >
          <Glyph of={{ ui: "add" }} size="m" />
        </button>
      )}
      {chips.map((c) => (
        <VariantChip
          key={c.key}
          v={{
            key: c.key,
            label: c.name,
            marks: <ChipMarks c={c} />,
            ...(c.symbol ? { symbol: c.symbol } : {}),
          }}
          on={lit === c.key}
          lone={lone.has(c.key)}
          onPick={() => pick(c.key)}
          place={{
            className: "k-livechip" + mu(c.hue) + (c.off ? " off" : ""),
            handlers: hold.on(c.key),
          }}
        />
      ))}
    </div>
  );
}

/* ---------- the card and its views ---------- */

export function LiveViews({
  hue,
  label,
  views,
  start = 0,
}: {
  /** The lit part's colour: the card's ground. */
  hue?: string | undefined;
  /** «Vista successiva». */
  label: string;
  views: readonly ReactNode[];
  /** The view it opens on (the gallery's second photo). */
  start?: number;
}) {
  const [v, setV] = useState(start);
  const at = Math.min(v, views.length - 1);
  return (
    <div className={"k-liveviews" + mu(hue)}>
      {views.length > 1 && (
        <button
          type="button"
          className="k-livedots"
          aria-label={label}
          onClick={() => setV((at + 1) % views.length)}
        >
          {views.map((_, i) => (
            <i key={i} className={i === at ? "on" : ""} />
          ))}
        </button>
      )}
      {views[at]}
    </div>
  );
}

/* ---------- the lit part's steps ---------- */

export type LiveHalf = { foot?: string; done: boolean; judged?: Judged };

export type LiveBar = {
  /** Written over the bar (the load) and at its foot (the reps). */
  top?: string;
  foot?: string;
  /** Its height against the chart's top (0–1); the last time's: a line when it was another. */
  size: number;
  last?: number;
  /** The last time's own number (its reps), for its section inside the bar (W-129 (29)). */
  was?: string;
  /** For the round on Q-428 (a), Q-429 (a) (W-161: no new number on a bar) — carried as
   * marks, never numbers (Q-432 (a)): a done set reached his most reps at its load (a star);
   * `reach`: the set the keys are on would reach it (the star's outline); `keyed`: that
   * set judged as it would be against the plan, when under it (its number in that colour). */
  reached?: boolean;
  reach?: boolean;
  keyed?: Judged;
  /** Done (solid, in its judged colour) or to do (outline + hatch). */
  done: boolean;
  judged?: Judged;
  warmup?: boolean;
  /** One side at a time (TR-13): the bar is two halves, sx then dx, each done or to do and
   * judged by itself; a half says its own number only when the two differ (else `foot`). */
  halves?: readonly [LiveHalf, LiveHalf];
  /** The wait before it, as its own block: height 0–1, as written, judged; to do: hatched. */
  gap?: {
    size: number;
    shown: string;
    judged?: Judged;
    done: boolean;
    /** The last time's wait: its height (0–1) and as written. */
    last?: number;
    was?: string;
  };
  /** Said whole for a screen reader («serie 2: 11 × 40 kg, fatta»). */
  aria: string;
  /** What a tap on it says, in the legend's «cos'è» place (`LiveCard`; W-211). */
  says?: Pick<InfoTileData, "title" | "text" | "note">;
};

/** The three marks of the legend; one touched is `LiveCard`'s. */
export type LiveKey = "done" | "plan" | "last";

/** Whether a bar, or the wait before it, carries a mark of the legend. */
const bears: Record<LiveKey, (b: LiveBar) => boolean | undefined> = {
  done: (b) => b.done || b.gap?.done || b.halves?.some((h) => h.done),
  plan: (b) => !b.done || (b.gap && !b.gap.done),
  last: (b) => !!b.was || !!b.gap?.was,
};

export function LiveSet({
  label,
  bars,
  lit,
  onPick,
  icon,
  open,
  only,
}: {
  label: string;
  bars: readonly LiveBar[];
  /** The legend's key touched: its marks stay lit, the others dim, as a trend's line alone
   * (W-54); no such mark yet: nothing dims. */
  only?: LiveKey | null;
  /** The bar whose words are open under the legend (`LiveCard`). */
  open?: number | null;
  /** The thing's own icon, drawn large and faint behind the bars (W-117). */
  icon?: GlyphOf | undefined;
  /** The bar the keys act on: ringed. */
  lit: number;
  onPick?: (i: number) => void;
}) {
  // held (a right click too), a set is the one the keys change; the one that is stays (W-258)
  const hold = useHoldAway(onPick && ((k) => Number(k) !== lit && onPick(Number(k))));
  return (
    <div
      className={"k-liveserie" + (only && bars.some(bears[only]) ? " only-" + only : "")}
      role="group"
      aria-label={label}
    >
      {icon && (
        <span className="k-liveseriebg" aria-hidden="true">
          <Glyph of={icon} size="l" decorative />
        </span>
      )}
      {bars.map((b, i) => (
        <div key={i} className={"col" + (b.gap ? " gapped" : "")}>
          {b.gap && (
            <span
              className={"gap" + (b.gap.done ? judged(b.gap.judged) : " plan")}
              style={
                {
                  "--h": pct(b.gap.size),
                  "--hn": b.gap.size,
                  ...(b.gap.last !== undefined ? { "--ln": b.gap.last } : {}),
                } as CSSProperties
              }
              aria-hidden="true"
            >
              {b.gap.was && <u className="was">{b.gap.was}</u>}
              <b>{b.gap.shown}</b>
            </span>
          )}
          <button
            type="button"
            className={"bar" + (i === lit ? " lit" : "")}
            aria-label={b.aria}
            aria-pressed={i === lit}
            {...(b.says ? { "aria-expanded": i === open } : {})}
            {...hold.on(String(i))}
            onClick={() => onPick?.(i)}
          >
            <i
              className={
                (b.halves ? "halves" : b.done ? "done" + judged(b.judged) : "plan") +
                (b.warmup ? " wu" : "") +
                (!b.done && b.keyed ? " keyed" + judged(b.keyed) : "") +
                // the last time stood at another height (another load)
                (b.last !== undefined && Math.abs(b.last - b.size) > 0.005
                  ? " moved"
                  : "")
              }
              style={
                {
                  "--h": pct(b.size),
                  "--hn": b.size,
                  ...(b.last !== undefined ? { "--ln": b.last } : {}),
                } as CSSProperties
              }
            >
              {b.top && <em>{b.top}</em>}
              {b.was && <u className="was">{b.was}</u>}
              {(b.reached || (!b.done && b.reach)) && (
                <span className={"star" + (b.reached ? " on" : "")}>
                  <Glyph of={{ ui: "star" }} size="xs" decorative />
                </span>
              )}
              {b.halves?.map((h, k) => (
                <s key={k} className={h.done ? "done" + judged(h.judged) : "plan"}>
                  {h.foot && <u>{h.foot}</u>}
                </s>
              ))}
              {b.foot && <u>{b.foot}</u>}
            </i>
          </button>
        </div>
      ))}
    </div>
  );
}

/** The marks' legend: done (in the three judged colours) · to do · the last time. */
export function LiveKeys({
  done,
  plan,
  last,
  about,
  open,
  setOpen,
}: {
  done: string;
  plan: string;
  last: string;
  /** Each mark's «cos'è» (`AboutWords`' keys): a tap shows it under the legend, a tap again
   * folds it (PAT-112, Q-375 (a)). */
  about?: Record<LiveKey, string>;
  /** The key touched, and what a tap on one sets (`LiveCard`). */
  open?: LiveKey | null;
  setOpen?: (key: LiveKey | null) => void;
}) {
  const words = { done, plan, last };
  const marks = {
    done: (
      <>
        <i className="m done j-good" />
        <i className="m done j-fair" />
        <i className="m done j-bad" />
      </>
    ),
    plan: <i className="m plan" />,
    last: <i className="m last" />,
  };
  const keys = ["done", "plan", "last"] as const;
  return (
    <>
      <div className="k-livekeys3">
        {keys.map((k) =>
          about ? (
            <button
              key={k}
              type="button"
              aria-pressed={open === k}
              onClick={() => setOpen?.(open === k ? null : k)}
            >
              {marks[k]}
              <span className="w">{words[k]}</span>
            </button>
          ) : (
            <span key={k}>
              {marks[k]}
              <span className="w">{words[k]}</span>
            </span>
          ),
        )}
      </div>
      {about && open && (
        <div className="k-liveabout">
          <AboutTile
            of={about[open]}
            title={words[open]}
            shut={{ run: () => setOpen?.(null), keep: rowBefore(".k-liveabout") }}
          />
        </div>
      )}
    </>
  );
}

/* ---------- the foot ---------- */

export type LiveStep = DockStepTile & {
  /** Its icon, by name (icons.json). */
  icon: string;
  /** On the lit part's colour (the part's own numbers); else the tile's ground (the times). */
  part?: boolean;
  /** Its «cos'è» (`AboutWords`' key): a tap on the number shows it under the tiles, a hold types. */
  about?: string;
  /** One side at a time (TR-13): the side this number is of, as the bar's halves — sx left, dx right. */
  side?: "sx" | "dx";
};

export function LiveSteps({
  label,
  hue,
  steps,
  advice,
  children,
}: {
  label: string;
  hue?: string | undefined;
  steps: readonly LiveStep[];
  /** The advice of now: in the «cos'è» tile's place while none is open (Q-433 (b)). */
  advice?: LiveAdviceData | null | undefined;
  /** The key, under the tiles, as wide as them. */
  children: ReactNode;
}) {
  // a tap on a tile's number: its «cos'è» under the tiles, a tap again folds it (PAT-112, W-115)
  const [about, setAbout] = useState<string | null>(null);
  const open = steps.find((s) => s.key === about);
  return (
    <div className={"k-livesteps" + mu(hue)} role="group" aria-label={label}>
      {steps.map((s) => (
        <span
          key={s.key}
          className={
            "k-livestep" + (s.part ? " part" : "") + (s.side ? " " + s.side : "")
          }
        >
          <StepEnds
            label={s.label}
            shown={s.shown}
            typed={s.typed}
            less={s.less}
            more={s.more}
            lead={<Glyph of={{ icon: s.icon }} size="m" />}
            {...(s.about
              ? {
                  tap: () => setAbout((k) => (k === s.key ? null : s.key)),
                  on: about === s.key,
                }
              : {})}
          />
        </span>
      ))}
      {open?.about && (
        <div className="k-liveabout">
          <AboutTile
            of={open.about}
            title={open.label}
            shut={{ run: () => setAbout(null), keep: (t) => t.closest(".k-livesteps") }}
          />
        </div>
      )}
      {!open && advice && (
        <div className="k-liveabout k-liveadvice">
          <InfoTile {...advice} explain={{}} />
        </div>
      )}
      <div className="k-livekeyrow">{children}</div>
    </div>
  );
}

/* ---------- the second view: every fact a tile (W-113) ---------- */

/** A block's head, three tiles: icon · name · what its numbers are. */
export function BlockHead({
  icon,
  name,
  unit,
  about,
}: {
  icon: GlyphOf;
  name: string;
  unit: string;
  /** Its «cos'è» (`AboutWords`' key): a tap on the head shows it under it (PAT-112, Q-375 (a)). */
  about?: string;
}) {
  const [open, setOpen] = useState(false);
  const inside = (
    <>
      <span className="i">
        <Glyph of={icon} size="s" />
      </span>
      <span className="n">{name}</span>
      <span className="u">{unit}</span>
    </>
  );
  if (!about) return <div className="k-blockhead">{inside}</div>;
  return (
    <>
      <button
        type="button"
        className="k-blockhead"
        aria-pressed={open}
        onClick={() => setOpen((o) => !o)}
      >
        {inside}
      </button>
      {open && (
        <div className="k-liveabout">
          <AboutTile of={about} title={name} />
        </div>
      )}
    </>
  );
}

/** Columns in cells, each stacked by its parts' colours; the one of now ringed. */
export function StackCells({
  label,
  cols,
}: {
  label: string;
  cols: readonly {
    size: number;
    now?: boolean;
    parts: { hue?: string; share: number }[];
  }[];
}) {
  return (
    <div className="k-stackcells" role="img" aria-label={label}>
      {cols.map((c, i) => (
        <span key={i} className={"cell" + (c.now ? " now" : "")}>
          <span className="col" style={{ "--h": pct(c.size) } as CSSProperties}>
            {c.parts.map((p, j) => (
              <i
                key={j}
                className={mu(p.hue).trim()}
                style={{ "--g": p.share } as CSSProperties}
              />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Each thing three tiles: its name on its colour · its bar against a range, what is still
 * planned hatched after it · its number, the planned «+n» small. Judged only when `judged`. */
export function BandRows({
  rows,
}: {
  rows: readonly {
    key: string;
    name: string;
    hue?: string;
    value: number;
    plan: number;
    band: [number, number];
    top: number;
    judged?: Judged;
  }[];
}) {
  return (
    <div className="k-bandrows">
      {rows.map((r) => (
        <div key={r.key} className={"row" + mu(r.hue)}>
          <span className="n">{r.name}</span>
          <span className="t" aria-hidden="true">
            <i
              className="band"
              style={
                {
                  "--l": pct(r.band[0] / r.top),
                  "--w": pct((r.band[1] - r.band[0]) / r.top),
                } as CSSProperties
              }
            />
            <i
              className={"bar" + judged(r.judged)}
              style={{ "--w": pct(r.value / r.top) } as CSSProperties}
            />
            {r.plan > 0 && (
              <i
                className="pl"
                style={
                  {
                    "--l": pct(r.value / r.top),
                    "--w": pct(r.plan / r.top),
                  } as CSSProperties
                }
              />
            )}
          </span>
          <span className={"v" + judged(r.judged)}>
            <b>{r.value}</b>
            {r.plan > 0 && <small>+{r.plan}</small>}
          </span>
        </div>
      ))}
    </div>
  );
}

/** A tile per thing: its icon, the last time (grey) beside today (planned hatched, filled as
 * far as done, in its judged colour), today's number under. */
export function PairTiles({
  tiles,
}: {
  tiles: readonly {
    key: string;
    icon: GlyphOf;
    hue?: string;
    was: number;
    plan: number;
    done: number;
    judged?: Judged;
    shown: string;
    off?: boolean;
    aria: string;
  }[];
}) {
  const top = Math.max(...tiles.map((t) => Math.max(t.was, t.plan, t.done)), 1e-9);
  return (
    <div className="k-pairtiles">
      {tiles.map((t) => (
        <span
          key={t.key}
          className={"tile" + mu(t.hue) + (t.off ? " off" : "")}
          role="img"
          aria-label={t.aria}
        >
          <Glyph of={t.icon} size="s" />
          <span className="bars">
            <i className="was" style={{ "--h": pct(t.was / top) } as CSSProperties} />
            <i
              className="plan"
              style={{ "--h": pct(Math.max(t.plan, t.done) / top) } as CSSProperties}
            >
              <i
                className={"done" + judged(t.judged)}
                style={
                  {
                    "--h": pct(t.done / Math.max(t.plan, t.done, 1e-9)),
                  } as CSSProperties
                }
              />
            </i>
          </span>
          <b className={judged(t.judged).trim()}>{t.shown}</b>
        </span>
      ))}
    </div>
  );
}
