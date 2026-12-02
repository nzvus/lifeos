"use client";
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
 * Levels (VIS-70, his §267 «non puoi fare più livelli della scheda?»): a tap on its sky goes to
 * the next level, after the last back to 0, three dots say where, the level kept per piece:
 * 0 the hero · 1 + `levels[0]` (the macros with their zones, the criteria) · 2 + `levels[1]`
 * (every nutrient, the energy, the cost). Each level adds; nothing the day had is lost (PRD-19).
 * The weather lives in its sky (his §267 (f), VIS-75): the forecast's clouds drift, rain or snow
 * falls, fog lies, a storm flashes behind the whole card, the sun dimmed behind clouds; one tile
 * among the andamenti says the temperature and opens the weather's own levels in place.
 * Scrolled past, it lives on as the band at the top (`PartsBand` with `DayHeroLead`, his §267 (c)).
 * Drawn by tokens; the motion stops under reduced motion (VIS-90).
 */
import type { ReactNode } from "react";
import { nextLevel, useLevel } from "./levels";
import { skyAt, skyStyle } from "./sky";
import { KcalTile } from "./KcalTile";
import { Voto, type CriteriaData } from "./Voto";
import { heatLevel, type NutrientsData } from "./nutrient-rows";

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
  /** The four macros (the caller's `MacroRings`), and the day's andamenti as tiles. */
  macros?: ReactNode;
  facts?: { v: string; w: string; tone?: "good" | "warn" | "bad"; href?: string }[];
  /** What each level after 0 adds, in order (at most two), and the key that keeps the level. */
  levels?: ReactNode[];
  levelKey?: string;
  /** The forecast at the hour: its sky drawn behind the card, its tile opening `panel`. */
  weather?: {
    sky: "sun" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";
    temp: string;
    word: string;
    /** The weather's own card with its levels (hours, air, sun arc). */
    panel?: ReactNode;
  };
};

/** The hero shrunk to the head of the band at the top: the voto glowing and the kcal. */
/**
 * The day's card shrunk, the band's top row (W-46 round 9, approved under Q-214): the pasti's
 * own shut voto at its small size (bars, their icons, the number tile) and the kcal tile beside
 * it, one height.
 */
export function DayHeroLead({
  score,
  kcal,
}: {
  score: CriteriaData | null;
  /** The day's kcal: eaten + planned against the target, in its zone's colour (VIS-52). */
  kcal: NutrientsData["kcal"];
}) {
  const eaten = kcal ? kcal.v + (kcal.planned ?? 0) : 0;
  const level = kcal?.zones?.length
    ? heatLevel(eaten + (kcal.others ?? 0), kcal.zones)
    : null;
  return (
    <span className="k-dh-lead">
      {score && score.value !== null && (
        <span className="k-dh-lead-voto">
          <Voto data={score} size="s" />
        </span>
      )}
      <KcalTile
        eaten={eaten}
        target={kcal?.t ?? null}
        tone={level ? `var(--heat-${level})` : "var(--ink)"}
      />
    </span>
  );
}

const pct = (n: number) => Math.round(n * 1000) / 10 + "%";

/** What each sky draws behind the card: clouds, rain, snow, fog, a flash (VIS-75's drawings). */
const WX_LAYERS: Record<
  "partly" | "cloud" | "fog" | "rain" | "snow" | "storm",
  string[]
> = {
  partly: ["c1", "c2"],
  cloud: ["c1", "c2", "c3"],
  fog: ["f1", "f2", "f3"],
  rain: ["c1", "c2", "c3", "rain"],
  snow: ["c1", "c2", "snow"],
  storm: ["c1", "c2", "c3", "rain", "bolt"],
};

const LEVEL_WORDS = ["il giorno", "macro e criteri", "tutti i nutrienti e l'energia"];

/** The forecast's drawing behind a whole card: clouds, rain, snow, fog, a flash (VIS-75). */
export function WeatherSky({
  sky,
}: {
  sky: NonNullable<DayHeroData["weather"]>["sky"] | undefined;
}) {
  if (!sky || sky === "sun") return null;
  return (
    <span className={"k-dh-wx " + sky} aria-hidden="true">
      {WX_LAYERS[sky].map((c) => (
        <i key={c} className={c} />
      ))}
    </span>
  );
}

export function DayHero({ d }: { d: DayHeroData }) {
  const max = Math.min(d.levels?.length ?? 0, 2);
  const [level, next] = useLevel(d.levelKey ?? "dayhero", max, 0);
  const [wxOpen, wxToggle] = useLevel((d.levelKey ?? "dayhero") + ".meteo", 1, 0);
  const wx = d.weather;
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
  // spans, not divs: the head sits inside the level's button
  const head = (
    <>
      <span className="k-dh-sky" aria-hidden="true">
        <span
          className={(sky.sun ? "sun" : "moon") + (wx && wx.sky !== "sun" ? " dim" : "")}
          style={{ left: pct(bx / 100), top: by + "px" }}
        />
      </span>
      <span className="k-dh-words">
        <span className="k-dh-top">
          <span className="nm">
            {d.title}
            {max > 0 && (
              <span className="k-lv" aria-hidden="true">
                {Array.from({ length: max + 1 }, (_, i) => (
                  <i key={i} className={i <= level ? "on" : ""} />
                ))}
              </span>
            )}
          </span>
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
      </span>
      <span className="k-dh-plot" aria-hidden="true">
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
      </span>
    </>
  );
  return (
    <div className={"k-dh lv" + level} style={skyStyle(d.now)}>
      <WeatherSky sky={wx?.sky} />
      {max > 0 ? (
        <button
          type="button"
          className="k-dh-tap"
          onClick={next}
          aria-label={
            "Il giorno, " +
            LEVEL_WORDS[level] +
            ": tocca per " +
            LEVEL_WORDS[nextLevel(level, max)]
          }
        >
          {head}
        </button>
      ) : (
        head
      )}
      {d.macros && <div className="k-dh-macros">{d.macros}</div>}
      {((d.facts && d.facts.length > 0) || wx) && (
        <div className="k-dh-facts">
          {wx &&
            (wx.panel ? (
              <button
                type="button"
                className={"f wx" + (wxOpen ? " on" : "")}
                aria-expanded={wxOpen === 1}
                onClick={wxToggle}
              >
                <b>{wx.temp}</b>
                <span>{wx.word}</span>
              </button>
            ) : (
              <span className="f wx">
                <b>{wx.temp}</b>
                <span>{wx.word}</span>
              </span>
            ))}
          {d.facts?.map((f) =>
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
      {wx?.panel && wxOpen === 1 && <div className="k-dh-level">{wx.panel}</div>}
      {d.levels?.slice(0, max).map(
        (node, i) =>
          level > i && (
            <div key={i} className="k-dh-level">
              {node}
            </div>
          ),
      )}
    </div>
  );
}
