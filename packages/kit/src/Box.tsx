/**
 * Box (kit.md §3) — every item anywhere: the same markup and classes as the
 * boards' Box, so kit.css draws it the same. This first part covers what the
 * day's timeline needs: the time rail (compact or times), the family's
 * silhouette and drawing, title and value, a meta line, pills, the strip,
 * the icons of what it is made of, and the link to its page.
 * What a Box holds inline (the day's Nutrients L1) comes as `children`.
 * Score parts come with the slices that compute them.
 *
 * No state: a page that lets the rail switch modes passes `onRail` from a
 * client component (never from a server page: a function cannot cross);
 * the same for `acts`, the row's actions (tick, skip) in its trail.
 */
import { NumUnit } from "./NumUnit";
import type { MouseEvent, ReactNode } from "react";
import { Glyph } from "./Glyph";
import { HoldHead } from "./HoldHead";
import { Rail } from "./Rail";
import { SaidTile } from "./SaidTile";
import type { GlyphOf } from "./glyph";
import { Score, ScoreBars, type CriteriaData } from "./Score";
import { SecondLine } from "./SecondLine";
import { F, type State } from "./format";

export type BoxEntry = {
  fam: string;
  sub?: string;
  /** Data for the drawing (kind, dish, group, pattern…); the resolver picks it. */
  of?: GlyphOf;
  title: string;
  value?: string;
  meta?: string;
  /** "08:05": written by F before it gets here. */
  time?: string;
  planned?: boolean;
  /** Planned, its hour gone and nobody marked it: its place knows the clock, the box says it. */
  late?: boolean;
  faded?: boolean;
  /**
   * Its mark in a list (PAT-110, his W-78, W-79; Q-314 (a)): `fav`, a star on the icon's free
   * corner, taking no room; `away`, the shut row dimmed, its score still in colour. The words
   * are the caller's (`markLabel`): never a mark alone (VIS-20). `bin`, an archived thing
   * (Q-465 (D1), MOD-20): dimmed as `away`, the bin in the star's place.
   */
  mark?: "fav" | "away" | "bin";
  markLabel?: string;
  /** `href`: a pill that opens something (a ritmo's tag, proposal §32). */
  pills?: { t: string; state?: State; of?: GlyphOf; href?: string }[];
  /** A full-width strip of shares (muscles, water): width in %, colour token. */
  strip?: { w: number; c: string }[];
  /** What it is made of, in order (a session's exercises). */
  members?: (GlyphOf & { title?: string })[];
  href?: string;
  hrefLabel?: string;
  /**
   * Open, its name goes to that thing in the Library (his §160, §210); the box then shuts from its
   * band's moment tiles. Without a band the name keeps shutting it.
   */
  nameHref?: string;
  /** Its score (E7): the skyline behind it, the parts when it opens; missing parts named. */
  score?: CriteriaData;
  /** Its voto not known (Q-636 (a), VIS-43): the criteria its shut row draws, with no number. */
  unscored?: CriteriaData["parts"];
  /**
   * Its value is an instrument (his §272–§273; VIS-111): shut, a thin level at the row's foot,
   * `share` (0–1) of what matters today, in its tone, its trend beside the number; open, the level
   * leaves the row — the caller draws it grown below, so nothing is said twice. `label` is what the
   * level means. `counts`: the number still grows through the day, so it stands in a round pill.
   */
  gauge?: {
    share: number;
    label: string;
    counts?: true;
    tone?: State;
    trend?: "up" | "down";
    /** The arrow's colour when its direction is not good or bad by itself (a weight to a goal). */
    trendTone?: "good" | "warn";
  };
};

/** A box's band (his §205): its moment's word and a tick, over the head when open. */
export type BoxBand = {
  label: string;
  done: boolean;
  tick: string;
  /** None: no tick tile, the word takes its room (a planned's key is on its rail, PAT-15). */
  onTick?: () => void;
};

/** A door of an open Box: a chip that shows one panel, one open at a time («Oggi a livelli»). */
export type BoxDoor = {
  key: string;
  label: string;
  value?: string;
  /** Nothing behind it: a plain chip that only says its value. */
  panel?: ReactNode;
};

/**
 * A planned's one key, on its rail (PAT-15, VIS-60; his 5 Dec «tile fantasma»): a ring on the
 * bar under the hour, its mark saying what the tap does — a tick marks it done, a play starts
 * it. It takes no room and changes no tile; with «Orari» on it is the type's own ring.
 */
export type RailKey = { mark: "tick" | "play"; label: string; onClick: () => void };

export type BoxAct = {
  label: string;
  aria?: string;
  onClick: () => void;
  danger?: boolean;
  /** It waits (a tap being saved): in place, dimmed, not tappable — never gone (PAT-15). */
  disabled?: boolean;
};

/** Did the tap land on its icon's side, where its sign is: the star or the bin 5 px out of the tile, a planned's hatch. */
const onItsSign = (ev: MouseEvent) =>
  ev.clientX <
  (ev.currentTarget.querySelector(".k-lead")?.getBoundingClientRect().right ?? 0) + 6;

export function Box({
  entry: e,
  density = "card",
  mode = "compact",
  rail = true,
  onRail,
  acts = [],
  children,
  expanded,
  moving,
  settled,
  onToggle,
  told = false,
  onTouched,
  doors,
  verbs,
  door = null,
  onDoor,
  scoreElsewhere: scoreElsewhere = false,
  lead = true,
  drawing = false,
  band: boxBand,
  onRename,
  renameLabel = "Nome",
  onTime,
  onTimeSave,
  railKey,
}: {
  entry: BoxEntry;
  density?: "card" | "row";
  mode?: "compact" | "times";
  rail?: boolean;
  onRail?: () => void;
  acts?: BoxAct[];
  children?: ReactNode;
  /** The box opens (the boards' head button): the caller holds the state and the content. */
  expanded?: boolean;
  /**
   * Its move (VIS-90): «in» once a hand opened it, «out» while it leaves — a class each, read
   * by kit.css; a box drawn open has neither and does not play.
   */
  moving?: "in" | "out" | undefined;
  /** Its opening is over: what comes later stands at once, no slide (`useOpenMove`, W-251). */
  settled?: boolean;
  onToggle?: () => void;
  /** Open, its sign's sentence stands: the tap that opened it was on the sign (PAT-115). */
  told?: boolean;
  /** A tap on it shut, before it opens: was it on its sign? */
  onTouched?: (onSign: boolean) => void;
  /**
   * Levels (VIS-40, «Oggi a livelli»): closed = the head and its strip, nothing else but
   * the line's actions; open = what it says, `children`, then these doors (and «Voto» for
   * its score parts, first), one panel open at a time. Without `doors` it opens as before.
   */
  doors?: BoxDoor[];
  /** Open, the place's verbs (links or buttons) after the doors, on the same sideways row. */
  verbs?: ReactNode;
  door?: string | null;
  onDoor?: (key: string) => void;
  /** Open, the caller draws the score in its own zone (PlanBox, PAT-102 zone 3), not here. */
  scoreElsewhere?: boolean;
  /**
   * Its icon in the head: only where it tells things apart (a day's timeline, a mixed list); in a
   * list of one type it says nothing and goes (his §178, VIS-30). «shut»: only while shut — an
   * Library row, its icon telling the things apart shut, the title alone open (his 27 Nov).
   */
  lead?: boolean | "shut";
  /**
   * The drawing in the corner (VIS-42): a thing's box asks for it, on the day and in the Library
   * (`PlanBox`, `ShutBox`). Elsewhere it would run under the tiles' words, the icon tile's own
   * drawing again (VIS-111).
   */
  drawing?: boolean;
  /**
   * Open, a band over the head in its colours (his §205: a day's meal is the Library's box with
   * one band on top): the icon, its moment's word, a tick to mark it done or not.
   */
  band?: BoxBand;
  /** A long press on the head renames it in place (his §241 (e)); a refusal or null. */
  onRename?: (name: string) => Promise<string | null>;
  renameLabel?: string;
  /**
   * A tap on the rail's time changes it (his §244: «modificabile tramite tocco dell'ora mostrata
   * lateralmente nella timeline»): the caller opens its clock; wins over `onRail` (VIS-60).
   */
  onTime?: () => void;
  /** Its time typed where it stands on the rail, on a hold (W-251). */
  onTimeSave?: (time: string) => Promise<string | null>;
  /** A planned's key on its rail: tick or play (PAT-15). */
  railKey?: RailKey;
}) {
  const levels = doors !== undefined;
  // the shut face comes as it starts to shut, not at its end: the icon, the count and the strip
  // jumped in at once when the way out was over (W-273 (8))
  const face = !!expanded && moving !== "out";
  const shut = levels && !expanded;
  const dense = density === "row";
  const row = dense && !face;
  // a shut row's voto, its number alone: its criteria are one tap away, in the open box (VIS-43)
  const mini = e.score ?? (e.unscored && { value: null, parts: e.unscored, missing: [] });
  const said =
    e.title +
    (e.value ? " " + e.value : "") +
    (row && mini
      ? mini.value === null
        ? ", voto non noto"
        : ", voto " + mini.value
      : "");
  // The score (UI-75, decided 30 Oct combining the developer's picks): the skyline
  // without a frame, each column as wide as its weight, as full as its score and in
  // its band's colour (the ruler's zones), beside the number and its word.
  // The head's mini score only while shut: open, the score is shown in full (his §161).
  const sc = e.score && e.score.parts.length > 0 && !dense && !face ? e.score : null;
  const chip = sc ? <MiniScore score={sc} /> : null;
  // No line under the head for the score: «è costata di più» is read from the score and its
  // rulers (his 15 Nov: «non mi serve, lo posso vedere dai voti»; VIS-43 changed).
  // Open: the score's criteria as one bar of 100 points (his pick of 19 Nov, VIS-43).
  const parts =
    e.score && e.score.value !== null ? (
      // every score's criterion can be picked, with what it measures and against what (his §298)
      <Score data={e.score} planned={!!e.planned} />
    ) : null;
  const allDoors: BoxDoor[] = levels
    ? [
        // No «Voto» door: open, the score is always shown in full (his §161, VIS-43).
        ...doors,
      ]
    : [];
  const openDoor = allDoors.find((d) => d.key === door);
  const fam = " fam-" + e.fam + (e.sub ? " sub-" + e.sub : "");
  const of: GlyphOf = {
    ...e.of,
    fam: e.fam,
    ...(e.sub ? { sub: e.sub } : {}),
    title: e.title,
  };
  const members = e.members ?? [];
  const shown = members.slice(0, members.length > 8 ? 7 : 8);
  // A row's icon is a size larger than a card's (UI-81); its tile is the head's (PAT-105).
  const badge = dense && members.length === 0;
  // the head's title and its value: the same inside a button, a link or a plain line
  const headInner = (
    <>
      <span className={"k-hlead" + (badge ? " badged" : "")}>
        <span className="k-label k-title">{e.title}</span>
        {e.mark && e.markLabel && <span className="k-sr">, {e.markLabel}</span>}
      </span>
      <span className="k-hright">
        {row && mini && <RowScoreNumber score={mini} />}
        {chip}
        {e.gauge?.trend && !face && (
          <span
            className={
              "k-gtrend " +
              e.gauge.trend +
              (e.gauge.trendTone ? " " + e.gauge.trendTone : "")
            }
            aria-hidden="true"
          >
            {e.gauge.trend === "up" ? "↑" : "↓"}
          </span>
        )}
        <HeadValue v={e.value} counts={!!e.gauge?.counts && !face} />
      </span>
    </>
  );
  // One short action fits the head; more, or a long one («Ancora +500?»), get their
  // own line under the box: the head never pushes past the edge (the water row did).
  const inline = acts.length === 1 && acts[0]!.label.length <= 6;
  const headActs = inline ? acts : [];
  // A box that leads somewhere and does not open: the whole box is the link, its actions
  // stay above it (his 19 Nov: «interagibili per intero e non solo da una freccia»).
  const cover = !onToggle && !!e.href;
  const lineActs = inline ? [] : acts;
  // A box that opens and has a page: an icon at the end of its doors' row, only open (his 20 Nov
  // «rimuovere "apri"… in basso a destra sulla stessa riga delle altre voci»; VIS-40). The tap on
  // the whole box still opens its levels; this one goes to its page.
  const page = onToggle && e.href && expanded ? e.href : null;
  const go = page ? (
    <a className="k-go" href={page} aria-label={e.hrefLabel ?? "Apri " + e.title}>
      <Glyph of={{ ui: "link" }} size="m" />
    </a>
  ) : null;
  const actButtons = lineActs.map((a) => (
    <button
      key={a.label}
      type="button"
      className={"k-btn act" + (a.danger ? " danger" : "")}
      aria-label={a.aria ?? a.label}
      disabled={a.disabled}
      onClick={a.onClick}
    >
      {a.label}
    </button>
  ));
  // Open with levels, the doors and every verb share one row that scrolls sideways (his 20 Nov
  // «invece di andare a capo, si possono far scorrere orizzontalmente»); else their own line.
  const bar = levels && expanded;
  const lone =
    bar &&
    !!go &&
    !!children &&
    allDoors.length === 0 &&
    !verbs &&
    actButtons.length === 0;
  const actsLine =
    !bar && (lineActs.length > 0 || go) ? (
      <div className="k-line end g2 k-acts">
        {go}
        {actButtons}
      </div>
    ) : null;
  // Its strip closes the box (for a meal, where its energy comes from): under the head of a shut
  // one, under what a box with nothing to open says.
  const strip = e.strip && e.strip.length > 0 && (
    <div className="k-ribbon k-lvstrip">
      {e.strip.map((g, i) => (
        <span
          key={i}
          style={{
            // a shut row's line is whole: where its energy comes from, its kcal say how much
            ...(row && levels ? { flex: g.w + " 1 0" } : { width: g.w + "%" }),
            background: g.c,
          }}
        />
      ))}
    </div>
  );
  // a shut row's line: how far its number has got, or where its energy comes from
  const level =
    e.gauge && !face ? (
      <span
        className={"k-level" + (e.gauge.tone ? " " + e.gauge.tone : "")}
        role="img"
        aria-label={e.gauge.label}
      >
        <i
          style={{
            width: Math.round(Math.max(0, Math.min(1, e.gauge.share)) * 100) + "%",
          }}
        />
      </span>
    ) : (
      row && levels && strip
    );
  return (
    <div
      className={
        "k-row" +
        fam +
        (mode === "times" ? " times" : "") +
        (e.planned ? " planned" : "") +
        (e.faded ? " faded" : "") +
        ((e.mark === "away" || e.mark === "bin") && !expanded ? " away" : "") +
        (dense ? " dense" : "") +
        (rail ? "" : " norail")
      }
    >
      {rail && railKey && (
        <button
          type="button"
          className={"k-railkey " + railKey.mark}
          aria-label={e.title + ": " + railKey.label}
          onClick={railKey.onClick}
        >
          <span className="ring">
            <Glyph of={{ ui: railKey.mark === "play" ? "start" : "done" }} decorative />
          </span>
        </button>
      )}
      {rail && <Rail {...{ e, of, mode, onTime, onTimeSave, onRail }} />}
      <div className={"k-shape" + fam + (e.planned ? " planned" : "")}>
        <div
          className={
            "k-box " +
            e.fam +
            (e.sub ? " " + e.sub : "") +
            (face ? " is-open" : "") +
            (settled ? " is-settled" : "") +
            (moving === "in"
              ? " is-moved"
              : moving === "out"
                ? " is-moved is-leaving"
                : "") +
            " bands" +
            // nothing more to open: its name and its second line are read here, whole; a thing's
            // shut row (it asks for the drawing) keeps the Library's one line
            (levels || drawing ? "" : " says")
          }
          onClickCapture={
            onTouched && !expanded ? (ev) => onTouched(onItsSign(ev)) : undefined
          }
          // Closed, the whole box opens it, not only its head (his 19 Nov: «interagibili per
          // intero»); a tap on its own buttons and links stays theirs. Open, only the head
          // closes it, so a tap inside never shuts it.
          onClick={
            onToggle && !expanded
              ? (ev) => {
                  const t = ev.target as Element;
                  if (!t.closest("a, button, input, select, textarea, label")) onToggle();
                }
              : undefined
          }
        >
          {drawing && !row && (
            <span className="k-artclip" aria-hidden="true">
              <span className="k-art a1">
                <Glyph of={of} size="xl" />
              </span>
              <span className="k-art a2">
                <Glyph of={{ fam: e.fam }} size="xl" />
              </span>
            </span>
          )}
          {/* The head's parts on one centre line (his 15 Nov «i numeri rispetto alle
              intestazioni e i bottoni sono sfalsati»): title, number, score and action. */}
          {expanded && boxBand && (
            // three tiles (his §207): the moment's icon, its word, the tick
            <div className="k-moment">
              {/* with the name a link, these shut the box (his §210) */}
              {e.nameHref && onToggle ? (
                <>
                  <button
                    type="button"
                    className="k-mtile icon"
                    aria-label={e.title + ". Tocca per chiudere"}
                    aria-expanded
                    onClick={onToggle}
                  >
                    <Glyph of={of} size="s" />
                  </button>
                  <button
                    type="button"
                    className="k-mtile k-label"
                    aria-expanded
                    onClick={onToggle}
                  >
                    {boxBand.label}
                  </button>
                </>
              ) : (
                <>
                  <span className="k-mtile icon">
                    <Glyph of={of} size="s" />
                  </span>
                  <span className="k-mtile k-label">{boxBand.label}</span>
                </>
              )}
              {boxBand.onTick && (
                <button
                  type="button"
                  className={"k-mtile k-tick" + (boxBand.done ? " on" : "")}
                  aria-pressed={boxBand.done}
                  aria-label={boxBand.tick}
                  onClick={boxBand.onTick}
                >
                  <Glyph of={{ ui: "done" }} decorative />
                </button>
              )}
            </div>
          )}
          <div className={"k-top" + (badge ? " badged" : "")}>
            {/* The icon sits on the first line, shut and open: it never moves when the box
                opens (his 19 Nov, replacing his 16 Nov centring; VIS-40). The head reaches
                under it, so a tap on the icon opens too. */}
            {(lead === "shut" ? !face : lead) && (
              <span className="k-lead" aria-hidden="true">
                {badge ? (
                  <Glyph of={of} size="m" />
                ) : (
                  <span className="k-glyph-lead">
                    <Glyph of={of} size="s" />
                  </span>
                )}
              </span>
            )}
            {/* beside the icon tile, not in it: the tile's layer is under the corner drawing */}
            {(lead === "shut" ? !face : lead) &&
              (e.mark === "fav" || e.mark === "bin") && (
                <span className={"k-favmark " + e.mark} aria-hidden="true">
                  <Glyph of={{ ui: e.mark === "bin" ? "delete" : "star" }} size="xs" />
                </span>
              )}
            <div className="k-line g1">
              {expanded && boxBand && e.nameHref ? (
                // open on the day, its name goes to it in the Library (his §160, §210)
                <a className="k-head k-namego" href={e.nameHref}>
                  {headInner}
                </a>
              ) : onToggle && onRename ? (
                <HoldHead
                  title={e.title}
                  expanded={!!expanded}
                  aria={
                    said +
                    (expanded ? ". Tocca per chiudere" : ". Tocca per aprire") +
                    ", tieni premuto per rinominare"
                  }
                  onToggle={onToggle}
                  onRename={onRename}
                  renameLabel={renameLabel}
                >
                  {headInner}
                </HoldHead>
              ) : onToggle ? (
                <button
                  type="button"
                  className="k-head"
                  onClick={onToggle}
                  aria-expanded={expanded ? "true" : "false"}
                  aria-label={
                    said + (expanded ? ". Tocca per chiudere" : ". Tocca per aprire")
                  }
                >
                  {headInner}
                </button>
              ) : cover ? (
                // A box that only leads somewhere is one link over its whole surface (P3,
                // ledger UI-101: «i tracker non riesco a vederli quando li clicco»).
                <a
                  className="k-head k-cover"
                  href={e.href}
                  aria-label={e.hrefLabel ?? e.title}
                >
                  {headInner}
                </a>
              ) : (
                <span className="k-head">{headInner}</span>
              )}
              {headActs.length > 0 && (
                <span className="k-trail">
                  {headActs.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      className={"k-btn act" + (a.danger ? " danger" : "")}
                      aria-label={a.aria ?? a.label}
                      onClick={a.onClick}
                    >
                      {a.label}
                    </button>
                  ))}
                </span>
              )}
            </div>
            {!(levels && !face) && e.meta && <SecondLine key={e.meta} text={e.meta} />}
            {level}
          </div>
          {expanded && told && <SaidTile of={{ ...e, sign: "box" }} />}
          {expanded && !scoreElsewhere && parts}
          {levels && !face && !dense && strip}
          {shut && e.pills?.some((p) => p.href) && (
            // A ritmo's tag stays on the closed line (his 15 Nov: «solo un tag che appare in
            // quell'aggiunta alla timeline»); the other pills wait for the open box.
            <div className="k-chips k-bpills">
              {e.pills
                .filter((p) => p.href)
                .map((p, i) => (
                  <a key={i} className="k-pill link" href={p.href}>
                    {p.t}
                  </a>
                ))}
            </div>
          )}
          {shut && actsLine}
          {!shut && children && !lone && <div className="k-bin">{children}</div>}
          {lone && (
            // Nothing but its members and its page: the › ends the members' row, no line of its own.
            <div className="k-doorbar">
              <div className="k-doorbar-fill">{children}</div>
              {go}
            </div>
          )}
          {!shut && (
            <div className="k-reveal on k-more">
              <div>
                {e.pills && e.pills.length > 0 && (
                  <div className="k-chips k-bpills">
                    {e.pills.map((p, i) => {
                      const style = {
                        color: p.state ? F.tone(p.state) : "var(--ink)",
                        borderColor: p.state ? F.tone(p.state) : "var(--hairline)",
                      };
                      const inner = (
                        <>
                          {p.of && <Glyph of={p.of} size="xs" />}
                          {p.t}
                        </>
                      );
                      return p.href ? (
                        <a key={i} className="k-pill link" style={style} href={p.href}>
                          {inner}
                        </a>
                      ) : (
                        <span key={i} className="k-pill" style={style}>
                          {inner}
                        </span>
                      );
                    })}
                  </div>
                )}
                {members.length > 0 && (
                  <span
                    className="k-icons"
                    role="img"
                    aria-label={
                      "Contiene: " +
                      members
                        .map((m) => m.title ?? "")
                        .filter(Boolean)
                        .join(", ")
                    }
                  >
                    {shown.map((m, i) => (
                      <Glyph key={i} of={m} size="s" />
                    ))}
                    {members.length > 8 && (
                      <span className="k-meta">{"+" + (members.length - 7)}</span>
                    )}
                  </span>
                )}
                {actsLine}
              </div>
            </div>
          )}
          {!levels && strip}
          {bar &&
            !lone &&
            (allDoors.length > 0 || go || actButtons.length > 0 || verbs) && (
              <div className="k-doorbar">
                <div className="k-doors">
                  {allDoors.map((d) =>
                    d.panel ? (
                      <button
                        key={d.key}
                        type="button"
                        className="k-chip k-door"
                        aria-pressed={d.key === door}
                        onClick={onDoor ? () => onDoor(d.key) : undefined}
                      >
                        <span>{d.label}</span>
                        {d.value && <span className="k-meta">{d.value}</span>}
                      </button>
                    ) : (
                      <span key={d.key} className="k-chip k-door static">
                        <span>{d.label}</span>
                        {d.value && <span className="k-meta">{d.value}</span>}
                      </span>
                    ),
                  )}
                  {(verbs || actButtons.length > 0) && allDoors.length > 0 && (
                    <span className="k-doorsep" aria-hidden="true" />
                  )}
                  {verbs}
                  {actButtons}
                </div>
                {go}
              </div>
            )}
          {levels && expanded && openDoor && (
            <div className="k-doorpanel">{openDoor.panel}</div>
          )}
        </div>
      </div>
    </div>
  );
}

const SCORE_WORD = { met: "bene", part: "così così", no: "male", none: "" } as const;

/** A shut row's voto: its number in its band's colour, «?» when it is not known («—» beside the kcal read as a minus) (Q-636). */
function RowScoreNumber({ score }: { score: CriteriaData }) {
  return (
    <b
      className={"k-rvoto" + (score.value === null ? " none" : "")}
      style={score.value === null ? undefined : { color: F.judge(score.value).tone }}
    >
      {score.value ?? "?"}
    </b>
  );
}

/** A head's value: its number, its unit a size smaller (his §161). */
function HeadValue({ v, counts }: { v: string | undefined; counts: boolean }) {
  return v ? <NumUnit v={v} className={"d4" + (counts ? " k-counts" : "")} /> : null;
}

/**
 * A score small (VIS-43 → VIS-113's shut state): the bars strip on the one zoom and the number in
 * its band's colour, no word (his 13 and 15 Nov, PAT-98) — the word in the label for a screen
 * reader. A shut row's in the Library and the day; an ingredient row's in a meal (Q-184 (a)).
 */
export function MiniScore({ score: sc }: { score: CriteriaData }) {
  const judged = F.judge(sc.value ?? undefined);
  return (
    <span
      className="k-vh"
      role="img"
      aria-label={
        "voto " +
        (sc.value ?? "") +
        ", " +
        SCORE_WORD[judged.level] +
        ": " +
        sc.parts.map((q) => q.name + " " + Math.round(q.score * 100)).join(", ")
      }
    >
      <span className="k-vsky" aria-hidden="true">
        <ScoreBars parts={sc.parts} W={60} H={30} small />
      </span>
      <span className="n" aria-hidden="true">
        <b style={{ color: judged.tone }}>{sc.value}</b>
      </span>
    </span>
  );
}

/**
 * A shut row's score (his §185; VIS-43): the mini skyline and its number over it, see-through, in
 * its band's colour — the same tile in the Library's and the day's shut rows and on an ingredient
 * row's tile that opens it (his 1 Dec: «metti le stesse tile… col voto in trasparenza sulle barre»).
 */
export function RowScore({ score }: { score: CriteriaData }) {
  return (
    <>
      {score.parts.length > 0 && (
        // A row's score: the board's mini skyline, beside its value.
        <span className="k-sky mini" aria-hidden="true">
          <ScoreBars parts={score.parts} W={60} H={30} small />
        </span>
      )}
      {score.value !== null && (
        // The number over it, in its band's colour: kept when the drawing is too small to
        // read (≤ 360 px), never a row with no score at all (UI-102).
        <b className="k-vn" style={{ color: F.judge(score.value).tone }}>
          {score.value}
        </b>
      )}
    </>
  );
}
