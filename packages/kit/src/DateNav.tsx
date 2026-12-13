"use client";
/**
 * DateNav (kit.md §3, flows.md §2; ledger UI-76, decided 30 Oct): no ‹ › and no
 * button in the line — the strip swipes a week, the title opens the month,
 * «↩ oggi» is a word in the title's line only when away, today keeps a ring.
 * Levels like the weather (remembered with `levelKey`): 0 the days, 1 the thin
 * bars under each number (the developer: A «è il migliore»), 2 each day a column
 * that grows into its 24 hours
 * (`rhythm`). Arrows stay only without `levelKey`. Links, not state: every
 * day is its own page (`hrefBase` + ISO date). The week and the month are
 * computed from the date. Scores (0–100) colour the bars when given; a tag
 * (the cycle's step, the day's model) names a day under its number.
 * Week mode (Piano, the board Plan): «Settimana 42 · 12–18 ottobre», ‹ ›
 * move a week (`weekBase` + a day of it), the strip's days still open a day.
 * On a computer (ledger UI-98) the strip and the open month also move with
 * arrows on their sides (only with a mouse), ← → and the touchpad (`Swipe`);
 * the open month names itself and stays open on the month it moved to.
 * As the page's header (`page`, change 2026-11-14-five-places, his O1 · O6 · O8): the day is
 * the page's title, the gear beside it; the month and the week number on the line under it with
 * «↩ oggi» and the level dots, then `context` with the page's control; `under` (the weather) sits between the title
 * and the week. The place's name is on the bar, so the page does not repeat it.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { SideArrows, Swipe, useSideMove } from "./Swipe";
import { useLevel } from "./levels";
import { useGoLinks } from "./go";

/**
 * A day's four thin bars (the developer's pick, 2026-10-25), in place of the
 * score's line: food against its targets, the worst limit as a share of its
 * allowance, training done or planned, habits done; each 0–1.
 */
/** A day's 24 hours, minutes of the clock day (0–1440): sleep, meals in their role's colour, sessions. */
export type Rhythm = {
  bands: { from: number; to: number }[];
  meals: { at: number; c: string }[];
  sessions: { from: number; to: number }[];
};

export type DayBars = {
  food?: number | null;
  limits?: number | null;
  train?: "done" | "planned" | null;
  habits?: number | null;
};
import { addDays, monthOf, weekOf } from "./calendar";
import { F } from "./format";

export function DateNav({
  day,
  today,
  hrefBase,
  scores = {},
  tags = {},
  mode = "day",
  weekBase,
  bars,
  rhythm,
  nowMinute = null,
  levelKey,
  page,
  under,
}: {
  /** The strip is the page's header: the day is the title (needs `levelKey`). */
  page?: {
    of?: GlyphOf;
    /** A line of its own under the month and the week (the cycle's step). */
    context?: string;
    /** A control of the page beside `context` (the day's «Giornata ▾»). */
    extra?: ReactNode;
    /** A tile before the gear, in the title's row (the day's «+», Q-58 (a)). */
    add?: ReactNode;
    settingsHref?: string;
  };
  /** Between the title and the week (the weather's line and its levels). */
  under?: ReactNode;
  /** Each day's 24 hours: the strip's third level. */
  rhythm?: Record<string, Rhythm>;
  /** The minute now, on today's column. */
  nowMinute?: number | null;
  /** With it the strip has levels, kept under this key, and no arrows. */
  levelKey?: string;
  /** Each day's thin bars; when given they replace the score's line. */
  bars?: Record<string, DayBars>;
  day: string;
  mode?: "day" | "week";
  /** Week mode: the prefix of a week's page ("/piano?settimana="). */
  weekBase?: string;
  today: string;
  /** Prefix of a day's page: "/oggi/" → "/oggi/2026-10-15". */
  hrefBase: string;
  scores?: Record<string, number>;
  tags?: Record<string, string>;
}) {
  const [month, setMonth] = useState(false);
  const max = rhythm ? 2 : 1;
  const [stored, next] = useLevel(levelKey ?? "", max, 1);
  const level = levelKey ? stored : 1;
  const href = (d: string) => hrefBase + d;
  const bar = (d: string) => F.judge(scores[d]).tone;
  const week = mode === "week";
  const days = weekOf(day);
  const first = days[0]!;
  const last = days[6]!;
  const title = week ? "Settimana " + F.week(day).replace(/^sett\.\s/, "") : F.Day(day);
  const sub = week
    ? first.slice(5, 7) === last.slice(5, 7)
      ? Number(first.slice(8)) + "–" + Number(last.slice(8)) + " " + F.month(first)
      : F.date(first) + " – " + F.date(last)
    : F.month(day) + " · " + F.week(day);
  const step = (n: number, byWeek = false) =>
    week && weekBase
      ? weekBase + addDays(day, n * 7)
      : href(addDays(day, byWeek ? n * 7 : n));
  const away = week ? !days.includes(today) : day !== today;
  const m = monthOf(day);
  const weekMove = useSideMove(
    levelKey ? step(-1, true) : null,
    levelKey ? step(1, true) : null,
    Boolean(levelKey),
  );
  // The month moved to opens again: after a page load, or a move by the app's script (task 6)
  // whether or not the piece was drawn anew.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(MONTH_KEY)) {
        sessionStorage.removeItem(MONTH_KEY);
        setMonth(true);
      }
    } catch {
      /* no storage: the month starts closed */
    }
  }, [day]);
  const keepMonth = () => {
    try {
      sessionStorage.setItem(MONTH_KEY, "1");
    } catch {
      /* no storage */
    }
  };
  const dots = (bars || rhythm) && (
    <button
      type="button"
      className="lvb"
      onClick={next}
      aria-label={
        "La settimana mostra " +
        LEVELS[level] +
        ": tocca per " +
        LEVELS[(level + 1) % (max + 1)]
      }
    >
      <span className="k-lv" aria-hidden="true">
        {Array.from({ length: max + 1 }, (_, i) => (
          <i key={i} className={i <= level ? "on" : ""} />
        ))}
      </span>
    </button>
  );
  // every link in it (the days, the month, «↩ oggi», the arrows) a move by the app's script
  const follow = useGoLinks();
  return (
    <div className="k-dn" onClick={follow}>
      {levelKey && page ? (
        <header className="k-dnpage">
          <div className="top lv">
            <h1 className="k-ph-t">
              {page.of && <Glyph of={page.of} size="l" />}
              <button
                type="button"
                className="ttl"
                onClick={() => setMonth(!month)}
                aria-expanded={month}
                aria-label={
                  title + ". Tocca per " + (month ? "chiudere" : "aprire") + " il mese"
                }
              >
                {title}
              </button>
            </h1>
            {page.add}
            <a
              className="k-btn icon"
              href={page.settingsHref ?? "/profilo"}
              aria-label="Profilo e impostazioni"
            >
              <Glyph of={{ ui: "settings" }} size="m" />
            </a>
          </div>
          <div className="top lv sub">
            <span className="k-meta">{sub}</span>
            {away && (
              <a className="back" href={href(today)}>
                ↩ oggi
              </a>
            )}
            {dots}
          </div>
          {(page.context || page.extra) && (
            <div className="top lv sub">
              <span className="k-meta">{page.context}</span>
              {page.extra}
            </div>
          )}
          {under}
        </header>
      ) : levelKey ? (
        <div className="top lv">
          <button
            type="button"
            className="ttl"
            onClick={() => setMonth(!month)}
            aria-expanded={month}
            aria-label={
              title + ". Tocca per " + (month ? "chiudere" : "aprire") + " il mese"
            }
          >
            {title} <small>{sub}</small>
          </button>
          {away && (
            <a className="back" href={week && weekBase ? weekBase + today : href(today)}>
              {week ? "↩ questa settimana" : "↩ oggi"}
            </a>
          )}
          {dots}
        </div>
      ) : (
        <div className="top">
          <a
            className="nav"
            href={step(-1)}
            aria-label={week ? "Settimana prima" : "Giorno prima"}
          >
            ‹
          </a>
          <button
            type="button"
            className="ttl"
            onClick={() => setMonth(!month)}
            aria-expanded={month}
            aria-label={
              title + ". Tocca per " + (month ? "chiudere" : "aprire") + " il mese"
            }
          >
            {title} <small>{sub}</small>
          </button>
          <a
            className="nav"
            href={step(1)}
            aria-label={week ? "Settimana dopo" : "Giorno dopo"}
          >
            ›
          </a>
          {away && (
            <a
              href={week && weekBase ? weekBase + today : href(today)}
              className="k-btn secondary"
            >
              Oggi
            </a>
          )}
        </div>
      )}
      <nav
        className={"k-week" + (levelKey ? " lv" + level : "")}
        aria-label={
          levelKey ? "La settimana: scorri per la settimana prima o dopo" : "La settimana"
        }
        {...(levelKey ? weekMove : {})}
      >
        {levelKey && (
          <SideArrows
            prev={step(-1, true)}
            next={step(1, true)}
            prevLabel="Settimana prima"
            nextLabel="Settimana dopo"
          />
        )}
        {days.map((d) => {
          const current = d === day;
          return (
            <a
              key={d}
              href={href(d)}
              aria-current={current ? "date" : undefined}
              className={levelKey && d === today ? "today" : undefined}
              draggable={levelKey ? false : undefined}
              aria-label={
                F.day(d) +
                (tags[d] ? ", " + tags[d] : "") +
                (scores[d] !== undefined ? ", voto " + scores[d] : "")
              }
              style={{
                color: current
                  ? "var(--sheet)"
                  : scores[d] === undefined
                    ? "var(--muted)"
                    : "var(--ink)",
              }}
            >
              <span className="k-help k-inh">{F.letter(d)}</span>
              <span className="k-num d3 k-inh">{Number(d.slice(8))}</span>
              {tags[d] && <span className="tag">{tags[d]}</span>}
              {bars ? (
                level >= 1 && <DayBarsMark b={bars[d]} />
              ) : (
                <span
                  className="sc"
                  style={{ background: current ? "var(--sheet)" : bar(d) }}
                />
              )}
              {levelKey && level === 2 && rhythm && (
                <DayColumn r={rhythm[d]} now={d === today ? nowMinute : null} />
              )}
            </a>
          );
        })}
      </nav>
      <div className={"k-reveal" + (month ? " on" : "")}>
        <div>
          <span className="k-cap k-monthname">
            {F.month(day)} {day.slice(0, 4)}
          </span>
          <Swipe
            prev={hrefBase + shiftMonth(day, -1)}
            next={hrefBase + shiftMonth(day, 1)}
            label="Il mese: scorri per quello prima o dopo"
            prevLabel="Mese prima"
            nextLabel="Mese dopo"
            onGo={keepMonth}
          >
            <div className="k-month" role="grid" aria-label="Il mese">
              {["L", "M", "M", "G", "V", "S", "D"].map((h, i) => (
                <span key={i} className="h">
                  {h}
                </span>
              ))}
              {Array.from({ length: m.lead }, (_, i) => (
                <span key={"b" + i} className="c out" />
              ))}
              {m.days.map((d) => (
                <a
                  key={d}
                  href={href(d)}
                  className={
                    "c" + (d === today ? " today" : "") + (d > today ? " future" : "")
                  }
                  aria-label={
                    F.day(d) +
                    (tags[d] ? ", " + tags[d] : "") +
                    (scores[d] !== undefined ? ", voto " + scores[d] : "")
                  }
                >
                  <span>{Number(d.slice(8))}</span>
                  <span
                    className="dot"
                    style={{ background: d === today ? "transparent" : bar(d) }}
                  />
                </a>
              ))}
            </div>
          </Swipe>
        </div>
      </div>
    </div>
  );
}

const MONTH_KEY = "k-dn-month";

/** The same day of the month `n` months away, clamped to that month's last day. */
export function shiftMonth(day: string, n: number): string {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7)) - 1 + n;
  const first = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const d = Math.min(Number(day.slice(8)), last.getUTCDate());
  return first.toISOString().slice(0, 8) + String(d).padStart(2, "0");
}

function DayBarsMark({ b }: { b: DayBars | undefined }) {
  const h = (v: number | null | undefined) =>
    Math.round(Math.max(0.08, Math.min(1, v ?? 0)) * 100) + "%";
  const limitTone = (r: number) =>
    r > 1 ? "var(--heat-bad)" : r > 0.85 ? "var(--heat-fair)" : "var(--heat-good)";
  const one = (key: string, v: number | null | undefined, color: string, extra = "") =>
    v == null ? (
      <i key={key} className="none" />
    ) : (
      <i
        key={key}
        className={extra}
        style={{ height: h(v), background: color } as CSSProperties}
      />
    );
  return (
    <span className="k-wbars" aria-hidden="true">
      {one("f", b?.food, F.judge(b?.food == null ? undefined : b.food * 100).tone)}
      {one("l", b?.limits, b?.limits == null ? "" : limitTone(b.limits))}
      {b?.train === "planned"
        ? one("t", 1, "var(--muscle-chest)", "plan")
        : one("t", b?.train === "done" ? 1 : null, "var(--muscle-chest)")}
      {one("h", b?.habits, "var(--moment-snack)")}
    </span>
  );
}

const LEVELS = ["i giorni", "i giorni e le barre", "le barre e le 24 ore"];

/** A day's 24 hours in its cell, from midnight at the top: sleep, meals, sessions, now. */
function DayColumn({ r, now }: { r: Rhythm | undefined; now: number | null }) {
  const y = (m: number) => Math.round((m / 1440) * 1000) / 10 + "%";
  return (
    <span className="k-day24" aria-hidden="true">
      {[360, 720, 1080].map((g) => (
        <span key={g} className="gd" style={{ top: y(g) }} />
      ))}
      {r?.bands.map((b, i) => (
        <span
          key={"s" + i}
          className="sl"
          style={{ top: y(b.from), height: y(b.to - b.from) }}
        />
      ))}
      {r?.sessions.map((b, i) => (
        <span
          key={"t" + i}
          className="tr"
          style={{ top: y(b.from), height: y(Math.max(12, b.to - b.from)) }}
        />
      ))}
      {r?.meals.map((m, i) => (
        <span
          key={"m" + i}
          className="ml"
          style={{ top: y(m.at), background: m.c } as CSSProperties}
        />
      ))}
      {now !== null && <span className="nw" style={{ top: y(now) }} />}
    </span>
  );
}
