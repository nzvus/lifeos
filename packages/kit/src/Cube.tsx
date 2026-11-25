"use client";
/**
 * Cube (PAT-106; his §284 «olap», §287 «stupiscimi… più densità… stili di linee diverse o
 * opacità»): an activity's tile whose surface is the instrument, cut by four chips. Every cut
 * draws what was done, what was planned and the last time together — solid, dashed, faint — and
 * the muscle as the colour; a tap on a part (an esercizio) lights it in every cut (A4). Each cut
 * has a fixed height: nothing grows into a list (his §178, §287: «cappare le liste»); many tiles
 * scroll sideways in one row, two from six (his §281).
 * The kit knows no type (PAT-81): parts, groups, words and numbers come from the caller.
 */
import { useState, type CSSProperties } from "react";
import { curve } from "./curve";
import { F } from "./format";

export type CubeSet = {
  /** Load × reps (or seconds, or metres). */
  work: number;
  /** As written («8 × 60 kg»). */
  label: string;
  /** Its e1RM against the part's best before today (1 = the record); null: no load. */
  pct?: number | null;
  reps?: number | null;
  rir?: number | null;
  warmup?: boolean;
  planned?: boolean;
  record?: boolean;
  /** The rest before it, seconds. */
  restS?: number | null;
};

export type CubePart = {
  key: string;
  name: string;
  /** Its groups (muscles), the main one first. */
  groups: string[];
  /** Its main muscle's family (chest · back · shoulders · arms · core · legs): its colour. */
  hue?: string;
  sets: CubeSet[];
  /** The same part the last time: faint. */
  last: CubeSet[];
  /** What was proposed for it today: dashed. */
  plan: CubeSet[];
  /** Its best e1RM per session over time, oldest first, today last when done. */
  over: number[];
  best?: { value: string; record: boolean };
};

export type CubeGroup = {
  name: string;
  sets: number;
  band: [number, number];
  hue?: string;
};

/** The activity's sessions of the same kind over time (a scheda's), today last. */
export type CubeSession = { work: number; today?: boolean };

export type CubeData = {
  parts: CubePart[];
  groups: CubeGroup[];
  sessions: CubeSession[];
  words: {
    sets: string;
    parts: string;
    groups: string;
    time: string;
    /** The lines' legend: done · planned · last time. */
    done: string;
    plan: string;
    last: string;
    /** «record», «serie in 7 giorni», «volume, 12 settimane». */
    record: string;
    weekCap: string;
    timeCap: string;
  };
};

type Cut = "sets" | "parts" | "groups" | "time";
const CUTS: Cut[] = ["sets", "parts", "groups", "time"];
const TOP = 1.25;
const work = (s: readonly CubeSet[]) =>
  s.filter((x) => !x.warmup && !x.planned).reduce((a, x) => a + x.work, 0);
const pctOf = (v: number) => Math.round(v * 1000) / 10 + "%";
const hue = (h?: string) => (h ? " mu-" + h : "");
const yOf = (v: number | null | undefined) =>
  pctOf(Math.min(Math.max(v ?? 0, 0), TOP) / TOP);

/** The cut that says most today: a record → the parts; a group under its band → the groups. */
export function firstCut(d: CubeData): Cut {
  if (d.parts.some((p) => p.best?.record)) return "parts";
  if (d.groups.some((g) => g.sets < g.band[0])) return "groups";
  return "sets";
}

const change = (xs: readonly number[]) =>
  xs.length > 1 && xs[0]! > 0 ? (xs.at(-1)! - xs[0]!) / xs[0]! : 0;
const tone = (ch: number) => (ch > 0.005 ? " up" : ch < -0.005 ? " down" : "");

/** Running totals, normalised to `max`, as points across 0–100. */
function running(
  parts: readonly CubeSet[][],
  n: number,
  max: number,
): [number, number][] {
  const out: [number, number][] = [[0, 100]];
  let i = 0;
  let t = 0;
  for (const part of parts)
    for (const s of part) {
      i++;
      if (!s.warmup && !s.planned) t += s.work;
      out.push([(i / n) * 100, 100 - (t / max) * 92]);
    }
  return out;
}

/** The least-squares line through a series, as its first and last values. */
function fit(ys: readonly number[]): [number, number] {
  const n = ys.length;
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, y) => a + y, 0) / n;
  let num = 0;
  let den = 0;
  ys.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  const b = den ? num / den : 0;
  return [my - b * mx, my + b * (n - 1 - mx)];
}

export function Cube({ d }: { d: CubeData }) {
  const [cut, setCut] = useState<Cut>(() => firstCut(d));
  const [lit, setLit] = useState<string | null>(null);
  const pick = (k: string) => setLit((x) => (x === k ? null : k));
  const on = (p: CubePart) => lit === null || lit === p.key;
  const picked = d.parts.find((p) => p.key === lit);
  return (
    <div className="k-cube">
      <div className="k-hrow k-cubecuts" role="group">
        {CUTS.map((c) => (
          <button
            key={c}
            type="button"
            className="k-chip"
            aria-pressed={cut === c}
            onClick={() => setCut(c)}
          >
            {d.words[c]}
          </button>
        ))}
      </div>
      <div className="k-cubeview" key={cut}>
        {cut === "sets" && <Sets d={d} on={on} pick={pick} />}
        {cut === "parts" && <Parts d={d} on={on} pick={pick} />}
        {cut === "groups" && <Groups d={d} lit={picked} />}
        {cut === "time" && <Time d={d} />}
      </div>
      {/* the legend is the parts themselves, in their colours: a tap lights one everywhere */}
      <div className="k-hrow k-cubelegend" role="group">
        {d.parts.map((p) => (
          <button
            key={p.key}
            type="button"
            className={"k-cubekey" + hue(p.hue)}
            aria-pressed={lit === p.key}
            onClick={() => pick(p.key)}
          >
            <i aria-hidden="true" />
            {p.name}
          </button>
        ))}
      </div>
      {picked && <Picked p={picked} />}
    </div>
  );
}

/** The part tapped: its sets as tiles — the RIR, the rest before, what was planned for it. */
function Picked({ p }: { p: CubePart }) {
  return (
    <div className="k-hrow k-cubepick" role="group" aria-label={p.name}>
      {p.sets.map((s, i) => (
        <span
          key={i}
          className={
            "k-cubeset" +
            hue(p.hue) +
            (s.warmup ? " warm" : "") +
            (s.record ? " record" : "") +
            (s.planned ? " planned" : "")
          }
        >
          <b>{s.label}</b>
          <span>
            {[
              s.rir != null ? "RIR " + s.rir : null,
              s.restS != null && s.restS > 0 ? F.clock(Math.round(s.restS)) : null,
              p.plan[i] && !s.warmup ? "→ " + p.plan[i]!.label : null,
            ]
              .filter(Boolean)
              .join(" · ") || " "}
          </span>
        </span>
      ))}
    </div>
  );
}

type CutProps = { d: CubeData; on: (p: CubePart) => boolean; pick: (k: string) => void };

/**
 * The sets: each a bar as high as its e1RM against the record (the dashed line), as wide as its
 * reps, as opaque as its effort (RIR), in its muscle's colour; the planned set a dashed frame
 * behind it, the last time a faint tick; under them the running work — done solid, planned
 * dashed, the last time dotted — and the change against the plan.
 */
function Sets({ d, on, pick }: CutProps) {
  const n = d.parts.reduce((a, p) => a + p.sets.length, 0) || 1;
  const done = work(d.parts.flatMap((p) => p.sets));
  const plan = work(d.parts.flatMap((p) => p.plan));
  const last = work(d.parts.flatMap((p) => p.last));
  const max = Math.max(done, plan, last, 1);
  const vsPlan = plan > 0 ? (done - plan) / plan : null;
  return (
    <>
      <div className="k-cubesets" role="img" aria-label={d.words.sets}>
        <span className="rec" style={{ bottom: yOf(1) }}>
          <span>{d.words.record}</span>
        </span>
        {d.parts.map((p) => (
          <button
            key={p.key}
            type="button"
            className={"k-cubepart" + hue(p.hue) + (on(p) ? "" : " dim")}
            aria-label={p.name + ": " + p.sets.map((s) => s.label).join(", ")}
            onClick={() => pick(p.key)}
          >
            {p.sets.map((s, i) => (
              <span
                key={i}
                className="col"
                style={
                  {
                    "--w": Math.min(14, 4 + (s.reps ?? 6) * 0.7) + "px",
                    "--gap": Math.min(6, (s.restS ?? 60) / 40) + "px",
                    "--o": s.rir == null ? 0.85 : Math.max(0.45, 1 - s.rir * 0.15),
                  } as CSSProperties
                }
              >
                {p.plan[i] && !s.warmup && (
                  <span className="plan" style={{ height: yOf(p.plan[i]!.pct) }} />
                )}
                {p.last[i] && (
                  <span className="last" style={{ bottom: yOf(p.last[i]!.pct) }} />
                )}
                <span
                  className={
                    "bar" +
                    (s.warmup ? " warm" : "") +
                    (s.planned ? " planned" : "") +
                    (s.record ? " record" : "")
                  }
                  style={{ height: yOf(Math.max(s.pct ?? 0, 0.04)) }}
                />
              </span>
            ))}
          </button>
        ))}
      </div>
      <div className="k-cuberun">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path
            className="last"
            d={curve(
              running(
                d.parts.map((p) => p.last),
                n,
                max,
              ),
            )}
          />
          <path
            className="plan"
            d={curve(
              running(
                d.parts.map((p) => p.plan),
                n,
                max,
              ),
            )}
          />
          <path
            className="done"
            d={curve(
              running(
                d.parts.map((p) => p.sets),
                n,
                max,
              ),
            )}
          />
        </svg>
        <span className="k-cubelines">
          <i className="done" />
          {d.words.done}
          <i className="plan" />
          {d.words.plan}
          <i className="last" />
          {d.words.last}
        </span>
        {vsPlan !== null && (
          <b className={"v" + tone(vsPlan)}>{F.signed(Math.round(vsPlan * 100), "%")}</b>
        )}
      </div>
    </>
  );
}

/**
 * Each part a small tile, sideways (two rows from six, §281): its e1RM over time — the line in
 * its colour, the fitted trend dashed, today a dot that glows at a record — and today's sets as
 * micro bars against the planned ones (dashed).
 */
function Parts({ d, on, pick }: CutProps) {
  return (
    <div className={"k-cubetiles" + (d.parts.length >= 6 ? " two" : "")}>
      {d.parts.map((p) => {
        const o = p.over;
        const lo = Math.min(...o);
        const hi = Math.max(...o);
        const yv = (v: number) => 88 - ((v - lo) / Math.max(hi - lo, 1e-9)) * 76;
        const x = (i: number) => (o.length > 1 ? (i / (o.length - 1)) * 100 : 50);
        const [a, b] = o.length > 1 ? fit(o) : [0, 0];
        return (
          <button
            key={p.key}
            type="button"
            className={"k-cubetile" + hue(p.hue) + (on(p) ? "" : " dim")}
            onClick={() => pick(p.key)}
          >
            <span className="nm">{p.name}</span>
            <b className={"v" + (p.best?.record ? " up" : tone(change(o)))}>
              {p.best?.value ?? "—"}
            </b>
            <span className="plot">
              {o.length > 1 && (
                <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <line className="trend" x1="0" y1={yv(a)} x2="100" y2={yv(b)} />
                  <path d={curve(o.map((v, i) => [x(i), yv(v)] as [number, number]))} />
                </svg>
              )}
              {o.length > 0 && (
                <span
                  className={"dot" + (p.best?.record ? " record" : "")}
                  style={{
                    left: pctOf(x(o.length - 1) / 100),
                    top: pctOf(yv(o.at(-1)!) / 100),
                  }}
                />
              )}
            </span>
            <span className="mini">
              {p.sets
                .filter((s) => !s.warmup)
                .map((s, i) => (
                  <span key={i} className="m">
                    {p.plan[i] && (
                      <span className="plan" style={{ height: yOf(p.plan[i]!.pct) }} />
                    )}
                    <i style={{ height: yOf(Math.max(s.pct ?? 0, 0.06)) }} />
                  </span>
                ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Each muscle of the activity a ring: its sets in 7 days against its band, in its colour. */
function Groups({ d, lit }: { d: CubeData; lit: CubePart | undefined }) {
  const R = 15;
  const C = 2 * Math.PI * R;
  return (
    <>
      <span className="k-cap">{d.words.weekCap}</span>
      <div className={"k-cubetiles rings" + (d.groups.length >= 6 ? " two" : "")}>
        {d.groups.map((g) => {
          const top = g.band[1] * 1.25;
          const arc = (v: number) => (Math.min(v, top) / top) * C;
          const state =
            g.sets < g.band[0] ? " low" : g.sets > g.band[1] ? " high" : " ok";
          const dim = lit && !lit.groups.includes(g.name) ? " dim" : "";
          return (
            <span key={g.name} className={"k-cubering" + hue(g.hue) + state + dim}>
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle className="track" cx="20" cy="20" r={R} />
                <circle
                  className="band"
                  cx="20"
                  cy="20"
                  r={R}
                  strokeDasharray={`${arc(g.band[1]) - arc(g.band[0])} ${C}`}
                  strokeDashoffset={-arc(g.band[0])}
                />
                <circle
                  className="fill"
                  cx="20"
                  cy="20"
                  r={R}
                  strokeDasharray={`${arc(g.sets)} ${C}`}
                />
              </svg>
              <b>{g.sets}</b>
              <span className="nm">{g.name}</span>
            </span>
          );
        })}
      </div>
    </>
  );
}

/** The activity's sessions over time: each its work as a column, today lit, the trend dashed. */
function Time({ d }: { d: CubeData }) {
  const s = d.sessions;
  const max = Math.max(...s.map((x) => x.work), 1);
  const [a, b] = s.length > 1 ? fit(s.map((x) => x.work)) : [0, 0];
  const yv = (v: number) => 100 - (v / max) * 100;
  const ch = change(s.map((x) => x.work));
  return (
    <div className="k-cubetime">
      <span className="k-line between">
        <span className="k-cap">{d.words.timeCap}</span>
        <b className={"v" + tone(ch)}>{F.signed(Math.round(ch * 100), "%")}</b>
      </span>
      <span className="cols">
        {s.map((x, i) => (
          <i
            key={i}
            className={x.today ? "today" : ""}
            style={{ height: pctOf(x.work / max), "--i": i } as CSSProperties}
          />
        ))}
        {s.length > 1 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1={yv(a)} x2="100" y2={yv(b)} />
          </svg>
        )}
      </span>
    </div>
  );
}
