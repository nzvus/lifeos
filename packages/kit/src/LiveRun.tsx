"use client";
/**
 * A live activity's screen, round K (PAT-63; his W-107…W-113, 5 Dec, «mi piace»; photos
 * `LIFEOS/review/2026-12-05/study/FK1-360.png`, `FK2-360.png`, `FK4-360.png`). One level, no box:
 * - `LiveHead`: the row's score tile (the shut-row score of every box, his §234) beside the
 *   `LiveStrip`, all 44 high; a tap on the score grows it into its chart and criteria (PAT-13), one
 *   on the strip into what it shows, how far and the time left (PAT-115, `live-says.ts`);
 *   the name held shows the whole thing's verbs in their place (Q-581 (a)).
 * - `LiveChips`: the parts in one sideways row that fades at its edge, the add at its head; each
 *   chip its name over a mark per step — a warm-up small, a done one filled in its judged colour,
 *   one to do a ring; a part left out faint, struck by a diagonal. Held, or tapped when it is the one on,
 *   it grows into its verbs under the row (PAT-13), the others in view.
 * - `LiveViews`: the card under them, its views one tap apart, two dots in its corner (VIS-70).
 * - `LiveSet`: the lit part's steps as bars — done solid in its judged colour, to do outline +
 *   hatch (VIS-22), the last time a section at its foot with its number (Q-426 (a)) — and the
 *   wait before each as a block between them, judged too, with its own section. No legend: a bar
 *   tapped is picked as before and says itself under the row (PAT-115, `live-says.ts`).
 * - `LiveSteps`: the foot, every tile one line — − at one end, + at the other, the icon, the
 *   number and its word in the middle; the part's numbers on its colour; the key under them.
 * The second view is `LiveCard.tsx`'s.
 * The kit knows no type (PAT-81): words, numbers, hues, icons and taps are the caller's.
 */
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { AboutTile } from "./About";
import { RowScore } from "./Box";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useGrown, type Grown, type GrownKept } from "./grown";
import { useHold } from "./hold";
import { useHoldAway } from "./hold-away";
import { useRowSlide } from "./row-slide";
import { loneSymbols, VariantChip } from "./VariantRow";
import { InfoTile } from "./InfoTile";
import { StepEnds } from "./Stepper";
import type { DockStepTile } from "./Dock";
import { LiveStrip, type LiveStripData } from "./Live";
import type { CubeSet } from "./Cube";
import { Score, type CriteriaData } from "./Score";

/** How a done thing went against what it was meant to be (heat good · fair · bad). */
export type Judged = "good" | "fair" | "bad";

export const mu = (h?: string) => (h ? " mu-" + h : "");
export const pct = (v: number) =>
  Math.round(Math.min(Math.max(v, 0), 1) * 1000) / 10 + "%";
export const judged = (j?: Judged) => (j ? " j-" + j : "");

/** Said on the document as a thing of the live screen opens: whatever else is open there shuts. */
const OPENS = "live-opens";
const opensAlone = () => document.dispatchEvent(new Event(OPENS));
/** The foot's tiles: − and + there act, and leave open what is (a shut would move them). */
const onStep = (t: Element) => !!t.closest(".k-livestep");

/**
 * A tile that grows on the live screen, where one thing is open at a time (W-273 (4)): the screen
 * never scrolls, and two at once took each other's room and the card's. In the tap's own paint,
 * not once the other's way out is played: the new part is measured with the room it will have.
 */
export function useLiveGrown(kept?: GrownKept, spare?: (t: Element) => boolean) {
  const grown = useGrown(null, null, kept, spare);
  const shutNow = useRef(grown.set);
  useEffect(() => {
    shutNow.current = grown.set;
  });
  useEffect(() => {
    const shut = () => shutNow.current(null);
    document.addEventListener(OPENS, shut);
    return () => document.removeEventListener(OPENS, shut);
  }, []);
  return {
    ...grown,
    toggle: (of: string) => {
      if (grown.key !== of) opensAlone();
      grown.toggle(of);
    },
  };
}

/** A tile's «cos'è», grown out of it (PAT-13, W-273), two lines, whole at a tap (VIS-111):
 * nothing till its pieces are here. */
export function WordsPart({
  grown,
  of,
  title,
  tint,
}: {
  grown: Grown;
  of: string;
  title: string;
  /** The tile's own colour; none: the grey of a tile with none. */
  tint?: string | false | undefined;
}) {
  if (!grown.inside) return null;
  const { GrownPart } = grown.inside;
  return (
    <GrownPart grown={grown} label={title} {...(tint ? { tint } : {})}>
      <AboutTile of={of} title={title} {...(tint ? { tone: tint } : {})} />
    </GrownPart>
  );
}

/* ---------- the head ---------- */

/** The one advice of now (MOD-52, W-129 (30), Q-433 (b)): what it is about, what to do — the
 * explained tile, in the foot above the key. */
export type LiveAdviceData = { title: string; text: string };

/** The head's two tiles that grow. */
const SCORE = "score";
const STRIP = "strip";

export function LiveHead({
  name,
  score,
  scoreLabel: scoreLabel,
  held,
  strip,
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
  /** The `LiveStrip`'s: how far all of it is. */
  strip?: LiveStripData | undefined;
}) {
  const [on, setOn] = useState(false);
  const grown = useLiveGrown(undefined, onStep);
  // the verbs take the head's place: no voto there to hang from
  const hold = useHold(held && (() => (opensAlone(), setOn(true))));
  const none = !held;
  // the verbs gone (a set starts): the head is back, and stays so when they return
  useEffect(() => {
    if (none) setOn(false);
  }, [none]);
  const Part = score && grown.key === SCORE && grown.inside?.GrownPart;
  const says = strip && grown.key === STRIP ? grown.inside : null;
  const row = on && held && (
    <div className="k-livehead held" role="group" aria-label={held.label}>
      <button
        type="button"
        className="k-livename"
        data-press="open"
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
    <button type="button" className="k-livename" aria-expanded="false" {...hold}>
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
          {score && (
            <button
              type="button"
              className={"k-livevoto" + (Part ? " k-grown" : "")}
              aria-label={scoreLabel}
              aria-expanded={!!Part}
              onClick={() => grown.toggle(SCORE)}
              {...grown.tile(SCORE)}
            >
              <RowScore score={score} />
            </button>
          )}
          {strip && (
            <LiveStrip
              {...strip}
              tap={{
                type: "button",
                "aria-expanded": !!says,
                onClick: () => grown.toggle(STRIP),
                ...grown.tile(STRIP),
              }}
            />
          )}
        </div>
      )}
      {says && strip && (
        <says.SignPart key={STRIP} grown={grown} said={says.stripSaid(strip)} />
      )}
      {Part && (
        <Part grown={grown} label={scoreLabel}>
          <Score data={score} initialOpen />
        </Part>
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
  /** Left out today: faint, struck by a diagonal. */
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

/** The verbs of what is held, a tile each: a chip's part and the head draw the same ones. */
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
  /** A chip held, or the one on tapped: the caller gives its verbs as `held`. */
  onHold?: (key: string) => void;
  /** The chip held and its verbs, in the part it grows into: a tap on it shuts it (`onShut`, its
   * aria `shut`). */
  held?: {
    key: string;
    label: string;
    verbs: readonly LiveVerb[];
    shut: string;
    onShut: () => void;
  };
}) {
  const row = useRef<HTMLDivElement>(null);
  // the lit chip in view: under the finger that tapped it, else by the least scroll
  const slide = useRowSlide(row, lit);
  const lone = loneSymbols(chips);
  // which one is grown is the caller's, who gives its verbs; none to give now (a set runs): not grown
  const none = held?.verbs.length === 0;
  const key = held && !none ? held.key : null;
  const at = useRef(key);
  useLayoutEffect(() => {
    at.current = key;
  });
  const grown = useLiveGrown([
    key,
    (to) => {
      const next = typeof to === "function" ? to(at.current) : to;
      if (next === null) held?.onShut();
      else onHold?.(next);
    },
  ]);
  useEffect(() => {
    if (none) held?.onShut();
  }, [none, held]);
  const hold = useHoldAway(onHold && grown.toggle);
  const Part = grown.inside?.GrownPart;
  const open = Part && held && chips.find((c) => c.key === key);
  return (
    <>
      <div
        className={"k-livechips" + (open ? " grown" : "")}
        role="group"
        aria-label={label}
        ref={row}
        // the one on does not move as it grows
        onClickCapture={(e) =>
          (e.target as Element).closest("[aria-pressed=true]") || slide(e)
        }
      >
        {add && (
          <button
            type="button"
            className="k-livechip add"
            aria-label={add.label}
            onClick={() => (opensAlone(), add.onClick())}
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
            // another one is only picked, and what was open goes with the one it was of
            onPick={() =>
              onHold && lit === c.key
                ? grown.toggle(c.key)
                : (held?.onShut(), pick(c.key))
            }
            place={{
              className:
                "k-livechip" +
                mu(c.hue) +
                (c.off ? " off" : "") +
                (open === c ? " k-grown" : ""),
              handlers: {
                ...(open === c
                  ? { "aria-label": c.name + ": " + held?.shut }
                  : hold.on(c.key)),
                ...(onHold && lit === c.key ? { "aria-expanded": open === c } : {}),
                ...grown.tile(c.key),
              },
            }}
          />
        ))}
      </div>
      {Part && held && open && (
        <Part
          key={open.key}
          grown={grown}
          label={held.label}
          tint={open.hue ? `var(--muscle-${open.hue})` : "var(--muted)"}
        >
          {open.off && grown.inside && (
            <InfoTile {...grown.inside.offSaid(open.marks)} explain={{ open: true }} />
          )}
          <VerbTiles verbs={held.verbs} />
        </Part>
      )}
    </>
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
  /** What its marks are of, for its tap (PAT-115, `live-says.ts`): the set, what was asked of it,
   * the last time's and its day, the most reps at that load before today. None: it says nothing. */
  of?: {
    s: CubeSet;
    plan?: CubeSet | undefined;
    last?: CubeSet | undefined;
    day?: string | undefined;
    best?: number | undefined;
  };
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
    /** The one planned, as written, where it is done. */
    plan?: string;
  };
  /** Said whole for a screen reader («serie 2: 11 × 40 kg, fatta»). */
  aria: string;
};

export function LiveSet({
  label,
  bars,
  lit,
  onPick,
  icon,
}: {
  label: string;
  bars: readonly LiveBar[];
  /** The thing's own icon, drawn large and faint behind the bars (W-117). */
  icon?: GlyphOf | undefined;
  /** The bar the keys act on: ringed. */
  lit: number;
  onPick?: (i: number) => void;
}) {
  // held (a right click too), a set is the one the keys change; the one that is stays (W-258)
  const hold = useHoldAway(onPick && ((k) => Number(k) !== lit && onPick(Number(k))));
  // the bar touched, grown under the row; − and + leave it open, its numbers go with them
  const grown = useLiveGrown(undefined, onStep);
  const { inside, key } = grown;
  const open = key === null ? undefined : bars[Number(key)];
  const said = open && inside?.barSaid(open);
  const row = (
    <div className="k-liveserie" role="group" aria-label={label}>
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
              // too narrow for a key of its own: its bar says it, and is not picked
              onClick={() => b.of && grown.toggle(String(i))}
            >
              {b.gap.was && <u className="was">{b.gap.was}</u>}
              <b>{b.gap.shown}</b>
            </span>
          )}
          <button
            type="button"
            className={
              "bar" + (i === lit ? " lit" : "") + (said && open === b ? " k-grown" : "")
            }
            aria-label={b.aria}
            aria-pressed={i === lit}
            {...hold.on(String(i))}
            {...(b.of ? { "aria-expanded": open === b, ...grown.tile(String(i)) } : {})}
            onClick={() => {
              onPick?.(i);
              if (b.of) grown.toggle(String(i));
            }}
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
  return (
    <>
      {row}
      {said && inside && <inside.SignPart key={key} grown={grown} said={said} />}
    </>
  );
}

/* ---------- the foot ---------- */

export type LiveStep = DockStepTile & {
  /** Its icon, by name (icons.json). */
  icon: string;
  /** On the lit part's colour (the part's own numbers); else the tile's ground (the times). */
  part?: boolean;
  /** Its «cos'è» (`AboutWords`' key): a tap on the number grows the tile into it, a hold types. */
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
  /** The advice of now: it gives its room to a tile that grows (Q-433 (b)). */
  advice?: LiveAdviceData | null | undefined;
  /** The key, under the tiles, as wide as them. */
  children: ReactNode;
}) {
  // − and + beside it leave it open: shut, the line under the finger moved, and + twice on the
  // pausa set the serie's count
  const grown = useLiveGrown(undefined, onStep);
  const at = steps.findIndex((s) => s.about && s.key === grown.key);
  const open = steps[at];
  // two tiles a line: the part hangs under the line of its own, across both
  const end = at < 0 ? -1 : Math.min(at | 1, steps.length - 1);
  return (
    <div className={"k-livesteps" + mu(hue)} role="group" aria-label={label}>
      {steps.map((s, i) => (
        <Fragment key={s.key}>
          <span
            className={
              "k-livestep" +
              (s.part ? " part" : "") +
              (s.side ? " " + s.side : "") +
              (i === at ? " k-grown" : "")
            }
            {...(s.about ? grown.tile(s.key) : {})}
          >
            <StepEnds
              label={s.label}
              shown={s.shown}
              typed={s.typed}
              less={s.less}
              more={s.more}
              lead={<Glyph of={{ icon: s.icon }} size="m" />}
              {...(s.about ? { tap: () => grown.toggle(s.key), on: i === at } : {})}
            />
          </span>
          {i === end && open?.about && (
            <WordsPart
              key={open.key}
              grown={grown}
              of={open.about}
              title={open.label}
              tint={open.part && "var(--mu, var(--muted))"}
            />
          )}
        </Fragment>
      ))}
      {!open && advice && (
        <div className="k-liveadvice">
          <InfoTile {...advice} explain={{}} />
        </div>
      )}
      <div className="k-livekeyrow">{children}</div>
    </div>
  );
}
