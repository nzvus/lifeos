/**
 * DayHero — the day's card redrawn as its own instrument (his §264 and his inbox note of 24 Nov:
 * «la scheda generale del giorno… voti che andamenti… grafici diversi… bello da vedere»; MOD-56
 * frame day, Q-36 (a)). The tile is the day:
 * - its sky follows the hour, from dawn to night, the sun or the moon on its arc (VIS-61's colours);
 * - its ground is the energy building up through the hours, meal by meal; what is planned
 *   continues it dashed; a line is where the target says he would be by each hour (an even pace
 *   from waking to bed), so ahead or behind reads at a glance; now pulses on the curve;
 * - its words: the voto, glowing, with its word; the kcal against the target; the four macros;
 *   under them the day's andamenti as tiles, each opening where it is followed (Andamento).
 * Drawn by tokens; the motion stops under reduced motion (VIS-90).
 */
import type { CSSProperties, ReactNode } from "react";

/** The sky's two colours and the body by the hour (DayPart's table, VIS-61). */
function skyAt(h: number): { a: string; b: string; sun: boolean } {
  if (h >= 6 && h < 12) return { a: "--macro-carbs", b: "--moment-breakfast", sun: true };
  if (h >= 12 && h < 18) return { a: "--macro-fat", b: "--warn", sun: true };
  if (h >= 18 && h < 21) return { a: "--warn", b: "--moment-dinner", sun: true };
  return { a: "--moment-dinner", b: "--moment-dinner", sun: false };
}

/** The day drawn from 6:00 to 24:00 (minutes of the logical day). */
const FROM = 6 * 60;
const TO = 24 * 60;

export type DayHeroData = {
  title: string;
  /** The voto: its number, word and colour (`F.judge`), when the day has one. */
  score?: { value: number; word: string; tone: string };
  /** «1.840», «2.105»: formatted by the caller. */
  eaten: string;
  target?: string;
  /** The curve's values (kcal), and the target's kcal for its line. */
  done: [number, number][];
  planned: [number, number][];
  targetKcal: number | null;
  /** Now, as a minute of the day; null on another day. */
  now: number | null;
  /** The four macros (the caller's `NutrientsL0`), and the day's andamenti as tiles. */
  macros?: ReactNode;
  facts?: { v: string; w: string; tone?: "good" | "warn" | "bad"; href?: string }[];
};

const pct = (n: number) => Math.round(n * 1000) / 10 + "%";

export function DayHero({ d }: { d: DayHeroData }) {
  const top =
    Math.max(
      d.targetKcal ?? 0,
      ...d.done.map((p) => p[1]),
      ...d.planned.map((p) => p[1]),
      1,
    ) * 1.08;
  const X = (m: number) => ((Math.min(Math.max(m, FROM), TO) - FROM) / (TO - FROM)) * 100;
  const Y = (k: number) => 100 - (k / top) * 100;
  const pts = (ps: [number, number][]) =>
    ps.map(([m, k]) => [X(m), Y(k)] as [number, number]);
  // each meal lifts the ground at its minute, in a short ease; never a dip (a total only grows)
  const stepped = (ps: [number, number][], from: number) => {
    const out: [number, number][] = [[X(FROM), Y(from)]];
    let prev = from;
    for (const [m, k] of ps) {
      // never left of the point before (two meals a minute apart made a notch)
      const x0 = Math.max(X(m) - 1.2, out.at(-1)![0]);
      out.push([x0, Y(prev)], [Math.max(X(m) + 1.2, x0), Y(k)]);
      prev = k;
    }
    return out;
  };
  /** Straight runs between the points, the turns rounded by the stroke: no overshoot. */
  const path = (ps: [number, number][]) =>
    ps
      .map(
        ([x, y], i) =>
          (i ? "L" : "M") + Math.round(x * 100) / 100 + "," + Math.round(y * 100) / 100,
      )
      .join(" ");
  const done = stepped(d.done, 0);
  const lastDone = done.at(-1)!;
  const nowX = d.now === null ? null : X(d.now);
  const ground =
    d.now === null ? done : [...done, [nowX!, lastDone[1]] as [number, number]];
  const plan = d.planned.length ? pts(d.planned) : [];
  const sky = skyAt(d.now === null ? 13 : Math.floor(d.now / 60) % 24);
  const arc =
    d.now === null ? 0.5 : Math.min(1, Math.max(0, (d.now - FROM) / (TO - FROM)));
  const bx = 8 + arc * 84;
  const by = 30 - Math.sin(arc * Math.PI) * 22;
  return (
    <div
      className="k-dh"
      style={{ "--sky-a": `var(${sky.a})`, "--sky-b": `var(${sky.b})` } as CSSProperties}
    >
      <span className="k-dh-sky" aria-hidden="true">
        <span
          className={sky.sun ? "sun" : "moon"}
          style={{ left: pct(bx / 100), top: by + "px" }}
        />
      </span>
      <div className="k-dh-words">
        <span className="k-dh-top">
          <span className="nm">{d.title}</span>
          <span className="kcal">
            <b>{d.eaten}</b>
            {d.target && <span> / {d.target} kcal</span>}
          </span>
        </span>
        {d.score && (
          <span className="vt">
            <b style={{ color: d.score.tone }}>{d.score.value}</b>
            <span>{d.score.word}</span>
          </span>
        )}
      </div>
      <div className="k-dh-plot" aria-hidden="true">
        <svg className="k-dh-ground" viewBox="0 0 100 100" preserveAspectRatio="none">
          {d.targetKcal !== null && (
            <line className="pace" x1="0" y1="100" x2="100" y2={Y(d.targetKcal)} />
          )}
          <path
            className="area"
            d={`${path(ground)} L${ground.at(-1)![0]},100 L0,100 Z`}
          />
          <path className="eaten" d={path(ground)} />
          {plan.length > 1 && <path className="plan" d={path(plan)} />}
        </svg>
        {nowX !== null && (
          <span
            className="k-dh-now"
            style={{ left: pct(nowX / 100), top: pct(lastDone[1] / 100) }}
          />
        )}
      </div>
      {d.macros && <div className="k-dh-macros">{d.macros}</div>}
      {d.facts && d.facts.length > 0 && (
        <div className="k-dh-facts">
          {d.facts.map((f) =>
            f.href ? (
              <a key={f.w} className={"f" + (f.tone ? " " + f.tone : "")} href={f.href}>
                <b>{f.v}</b>
                <span>{f.w}</span>
              </a>
            ) : (
              <span key={f.w} className={"f" + (f.tone ? " " + f.tone : "")}>
                <b>{f.v}</b>
                <span>{f.w}</span>
              </span>
            ),
          )}
        </div>
      )}
    </div>
  );
}
