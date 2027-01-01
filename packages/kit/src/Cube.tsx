"use client";
/**
 * Cube (PAT-106; his §284 «olap», §287 «stupiscimi… stili di linee diverse o opacità», §289
 * «se seleziono una cosa il grafico si zoomma su quel dettaglio»): an activity's tile whose
 * surface is the instrument, cut by three chips. Every cut draws what was done, what was planned
 * and the last time together — solid, dashed, faint — and the muscle as the colour. One pick (an
 * exercise, or a muscle in «Nel tempo») zooms the cut on show onto it, with its numbers: «Le
 * serie» turns into that exercise's sets and its e1RM over time (§289: 1 and 2 joined by the
 * pick); «Nel tempo» keeps only its share of each session, scaled to it. Each cut has a fixed
 * height: nothing grows into a list (his §178, §287); many tiles scroll sideways (his §281).
 * The kit knows no type (PAT-81): parts, groups, words and numbers come from the caller.
 */
import {
  createContext,
  useContext,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { CubeKeys } from "./CubeKeys";
import { curve } from "./curve";
import { F } from "./format";
import { useHoldAway } from "./hold-away";
import type { HeatLevel } from "./nutrient-rows";
import { Trend, type TrendData } from "./Trend";
import { Verdict } from "./Verdict";
import { cssShare } from "./numbers";

export type CubeSet = {
  /** Load × reps (or seconds, or metres). */
  work: number;
  /** As written («8 × 60 kg»). */
  label: string;
  /** The load alone («62,5»), written over its bar when zoomed. */
  load?: string;
  /** Its e1RM against the part's best before today (1 = the record); null: no load. */
  pct?: number | null;
  reps?: number | null;
  rir?: number | null;
  warmup?: boolean;
  planned?: boolean;
  record?: boolean;
  /** The rest before it, seconds. */
  restS?: number | null;
  /** One side at a time (TR-13): each side's reps (or seconds), sx then dx; dx null while only
   * sx is done. */
  sides?: readonly [number | null, number | null];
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
  /** His most reps at each load before this session, by the load as a set writes it («62,5»;
   * «» with no load): a set that reaches it is marked (Q-432 (a), TR-23). */
  records?: Readonly<Record<string, number>>;
  /** The record's line in words, the best before today («76,7 kg di e1RM»); null: none before. */
  before?: string | null;
  /** Its best e1RM per session over time, oldest first, today last when done. */
  over: number[];
  /** Today's best e1RM as written («79 kg»), a record, and its change against the best before
   * (kg; null without one): drawn as the score's chevrons, never as words (his §289). */
  best?: { value: string; record: boolean; delta?: number | null };
};

export type CubeGroup = {
  name: string;
  sets: number;
  band: [number, number];
  hue?: string;
};

/** The activity's sessions of the same kind over time (a routine's), today last. */
type CubeSession = {
  work: number;
  today?: boolean;
  /** Each part's work in it, by the part's key: the column is stacked by their muscle. */
  parts?: Record<string, number>;
};

export type CubeData = {
  parts: CubePart[];
  /** Its time chart (VIS-115), under the cube: then «Nel tempo» is not a cut (PAT-106). */
  trend?: TrendData;
  groups: CubeGroup[];
  sessions: CubeSession[];
  words: {
    sets: string;
    parts: string;
    time: string;
    /** The lines' legend: done · planned · last time. */
    done: string;
    plan: string;
    last: string;
    /** «record», «serie in 7 giorni», «volume, 12 settimane». */
    record: string;
    /** The volume's unit in thousands («t»), the e1RM's name. */
    ton: string;
    e1rm: string;
    /** A count of sets («serie»). */
    count: string;
    weekCap: string;
    timeCap: string;
  };
};

type Cut = "sets" | "parts" | "time";
const CUTS: Cut[] = ["sets", "parts", "time"];
const TOP = 1.25;
const work = (s: readonly CubeSet[]) =>
  s.filter((x) => !x.warmup && !x.planned).reduce((a, x) => a + x.work, 0);
const count = (s: readonly CubeSet[][]) => s.reduce((a, x) => a + x.length, 0);
const hue = (h?: string) => (h ? " mu-" + h : "");
const yOf = (v: number | null | undefined) =>
  cssShare(Math.min(Math.max(v ?? 0, 0), TOP) / TOP);
/** Work in thousands, one decimal («4,8»): the unit is the caption's (VIS-11). */
const k = (w: number) => F.n(w / 1000, 1);

/** The cut that says most today: a record → the exercises; a muscle under its band → time,
 * unless a time chart stands for that cut (VIS-115): never a cut with no chip to leave it. */
export function firstCut(d: CubeData): Cut {
  if (d.parts.some((p) => p.best?.record)) return "parts";
  if (!d.trend && d.groups.some((g) => g.sets < g.band[0])) return "time";
  return "sets";
}

/** An exercise's change as the score's chevrons (his §289): a record two up, more one up, the
 * same a dash, less one down. */
export function levelOf(b: CubePart["best"]): HeatLevel | null {
  if (!b) return null;
  if (b.record) return "good";
  if (b.delta == null || Math.abs(b.delta) < 0.05) return null;
  return b.delta > 0 ? "fair" : "bad";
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

/** What a place gives a cube beside its data: where it opens, and a live activity's taps. */
export type CubeHands = {
  /** A part picked at first (its key): the cube opens zoomed onto it — one exercise's box. */
  start?: string;
  /** Told the part a tap picked, or null when the pick is put back (a live activity follows it). */
  onPick?: (key: string | null) => void;
  /**
   * Zoomed, each set's column is a button (PAT-63, a live activity): its part and its place
   * among the part's sets — past the done ones, the planned sets still to do.
   */
  onSet?: (part: string, index: number) => void;
  /**
   * The set a live activity's keys act on (PAT-63, his §16): ringed on its column — a part's
   * key and the set's place among its sets, done and to do.
   */
  mark?: { part: string; index: number };
  /**
   * A live activity (PAT-63, his W-101 «dovrebbero stare in alto e… più evidenziate», Q-363 (a)):
   * the parts' row first, over the cuts, each chip with its done share as a line in its colour
   * (the strip's segments said it before: once, rule 03), and its own verbs.
   */
  live?: {
    /** Each part's done share (0–1), by key. */
    shares: Record<string, number>;
    /** The add, at the row's head (VIS-110: never at a list's end). */
    add?: { label: string; onClick: () => void };
    /** A chip held (Q-364 (a)): its verbs then take the row's place, given as `held`. */
    onHold?: (key: string) => void;
    /** The verbs of the held chip, in place of the row (rule 05: no pop-up). */
    held?: ReactNode;
  };
};

/** The run lit from its key (W-54 (3), his 2 Dec «cliccabili per evidenziare tutto sui grafici»):
 * done, planned or the last time; the others dimmed in every chart of the cube, as the Trend's
 * keys do (VIS-115). */
type RunKind = "done" | "plan" | "last";
const RunLit = createContext<{ lit: RunKind | null; set: (k: RunKind) => void }>({
  lit: null,
  set: () => {},
});

export function Cube({
  d,
  start,
  onPick,
  onSet,
  mark,
  live,
}: { d: CubeData } & CubeHands) {
  const [run, setRun] = useState<RunKind | null>(null);
  const [cut, setCut] = useState<Cut>(() => (start ? "sets" : firstCut(d)));
  const [lit, setLit] = useState<string | null>(start ?? null);
  const [grp, setGrp] = useState<string | null>(null);
  const pick = (k: string) => {
    setGrp(null);
    onPick?.(lit === k ? null : k);
    setLit((x) => (x === k ? null : k));
  };
  const pickGroup = (g: string) => {
    setLit(null);
    setGrp((x) => (x === g ? null : g));
  };
  const on = (p: CubePart) => lit === null || lit === p.key;
  const picked = d.parts.find((p) => p.key === lit);
  // one part (an exercise's box): «Per esercizio» would say nothing new; a time chart under
  // it: «Nel tempo» would repeat it (rule 03, PAT-106); one cut left: no chips at all
  const cuts = CUTS.filter(
    (c) => (c !== "parts" || d.parts.length > 1) && (c !== "time" || !d.trend),
  );
  const keys = d.parts.length > 1 && (
    <CubeKeys parts={d.parts} lit={lit} pick={pick} {...(live ? { live } : {})} />
  );
  const cube = (
    <RunLit.Provider
      value={{ lit: run, set: (k) => setRun((x) => (x === k ? null : k)) }}
    >
      <div
        className={
          "k-cube" +
          (picked || grp ? " zoom" : "") +
          (run ? " run-" + run : "") +
          (live ? " live" : "")
        }
      >
        {live && keys}
        {cuts.length > 1 && (
          <div className="k-hrow k-cubecuts" role="group">
            {cuts.map((c) => (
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
        )}
        {/* the view is keyed by what it shows: a pick zooms it in again */}
        <div className="k-cubeview" key={cut + ":" + (lit ?? grp ?? "")}>
          {cut === "sets" &&
            (picked ? (
              <Focus
                d={d}
                p={picked}
                {...(onSet ? { onSet } : {})}
                {...(mark?.part === picked.key ? { mark: mark.index } : {})}
              />
            ) : (
              <Sets d={d} on={on} pick={pick} />
            ))}
          {cut === "parts" && <Parts d={d} on={on} pick={pick} />}
          {cut === "time" && <Time d={d} lit={picked} grp={grp} pickGroup={pickGroup} />}
        </div>
        {/* the legend is the parts themselves, in their colours: a tap zooms onto one; with one
          part (an exercise's box) it is the box's own title, so none; a live activity has it
          first */}
        {!live && keys}
      </div>
    </RunLit.Provider>
  );
  return d.trend ? (
    <>
      {cube}
      <Trend d={d.trend} />
    </>
  ) : (
    cube
  );
}

/** A set's bar: warm-up shaded, planned hatched, a record lit. */
const bar = (s: CubeSet) =>
  "bar" +
  (s.warmup ? " warm" : "") +
  (s.planned ? " planned" : "") +
  (s.record ? " record" : "");

/** What stands behind a set on its column: the planned one dashed, and the last time — a
 * faint tick in the overview, a faint bar with a dotted top when zoomed (his §20: «in
 * trasparenza… dietro i dati passati»). */
function Behind({
  s,
  plan,
  last,
}: {
  s: CubeSet;
  plan: CubeSet | undefined;
  last: CubeSet | undefined;
}) {
  return (
    <>
      {plan && !s.warmup && plan.work > 0 && (
        <span className="plan" style={{ height: yOf(plan.pct) }} />
      )}
      {last?.pct != null && (
        <span className="last" style={{ "--lh": yOf(last.pct) } as CSSProperties} />
      )}
    </>
  );
}

/** A part's planned sets past the ones it holds: still to do. */
const toDo = (p: CubePart) =>
  p.plan.slice(p.sets.length).filter((x) => !x.warmup && x.work > 0);

type CutProps = { d: CubeData; on: (p: CubePart) => boolean; pick: (k: string) => void };

/** The three runs of work — done solid, planned dashed, the last time faint — the total at the
 * line's end with today against the last time (else the plan), then the key: three tiles spread
 * over the width, each its line's sample and its word (PAT-106, VIS-112; his Q-175). */
function Run({ d, parts }: { d: CubeData; parts: readonly CubePart[] }) {
  const sets = parts.map((p) => p.sets);
  const plans = parts.map((p) => p.plan);
  const lasts = parts.map((p) => p.last);
  // each run across the whole width: today's sets against the plan's and the last time's, in order
  const line = (x: CubeSet[][]) => curve(running(x, Math.max(count(x), 1), max));
  const done = work(sets.flat());
  const plan = work(plans.flat());
  const last = work(lasts.flat());
  const max = Math.max(done, plan, last, 1);
  // nothing done yet: no «−100 %» against a plan that has only begun
  const than = last > 0 ? last : plan;
  const vs = than > 0 && done > 0 ? (done - than) / than : null;
  const keys: { kind: RunKind; word: string }[] = [
    { kind: "done", word: d.words.done },
    ...(plan > 0 ? [{ kind: "plan" as const, word: d.words.plan }] : []),
    ...(last > 0 ? [{ kind: "last" as const, word: d.words.last }] : []),
  ];
  const lit = useContext(RunLit);
  return (
    <div className="k-cuberun">
      <span className="k-cuberunline">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {/* its grid (his 1 Dec «metti delle griglie sotto»): a quarter of the most work
              across, a line at each set along */}
          {[25, 50, 75].map((y) => (
            <line key={"h" + y} x1="0" x2="100" y1={y} y2={y} className="grid" />
          ))}
          {Array.from(
            { length: Math.max(count(sets), count(plans), count(lasts)) - 1 },
            (_, i) => {
              const x =
                ((i + 1) / Math.max(count(sets), count(plans), count(lasts))) * 100;
              return (
                <line key={"v" + i} x1={x} x2={x} y1="0" y2="100" className="grid" />
              );
            },
          )}
          <path className="last" d={line(lasts)} />
          <path className="plan" d={line(plans)} />
          <path className="done" d={line(sets)} />
        </svg>
        {done > 0 && (
          <span className="tot">
            {k(done)} <small>{d.words.ton}</small>
            {vs != null && (
              <span className={"s" + tone(vs)}>
                {(vs >= 0 ? "▲ " : "▼ ") + F.n(Math.abs(Math.round(vs * 100)), 0) + " %"}
              </span>
            )}
          </span>
        )}
      </span>
      <div className="k-cubekeys" role="group">
        {keys.map((x) => (
          <button
            key={x.kind}
            type="button"
            className={"k-cubekeytile " + x.kind}
            aria-pressed={lit.lit === x.kind}
            onClick={() => lit.set(x.kind)}
          >
            <i aria-hidden="true" />
            {x.word}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The sets: each a bar as high as its e1RM against the record (the dashed line), as wide as its
 * reps, as opaque as its effort (RIR), in its muscle's colour; the planned set a dashed frame
 * on the same column, the last time a faint tick.
 */
function Sets({ d, on, pick }: CutProps) {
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
                <Behind s={s} plan={p.plan[i]} last={p.last[i]} />
                <span
                  className={bar(s)}
                  style={{ height: yOf(Math.max(s.pct ?? 0, 0.04)) }}
                />
              </span>
            ))}
            {/* the sets still to do, as planned: the dashed frame alone (a live activity) */}
            {toDo(p).map((x, i) => (
              <span
                key={"x" + i}
                className="col"
                style={
                  { "--w": Math.min(14, 4 + (x.reps ?? 6) * 0.7) + "px" } as CSSProperties
                }
              >
                <span className="plan only" style={{ height: yOf(x.pct) }} />
              </span>
            ))}
          </button>
        ))}
      </div>
      <Run d={d} parts={d.parts} />
    </>
  );
}

/** One exercise's e1RM over time: its line, the fitted trend dashed, today a dot. */
function Over({ p }: { p: CubePart }) {
  const o = p.over;
  const lo = Math.min(...o);
  const hi = Math.max(...o);
  const yv = (v: number) => 88 - ((v - lo) / Math.max(hi - lo, 1e-9)) * 76;
  const x = (i: number) => (o.length > 1 ? (i / (o.length - 1)) * 100 : 50);
  const [a, b] = o.length > 1 ? fit(o) : [0, 0];
  return (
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
            left: cssShare(x(o.length - 1) / 100),
            top: cssShare(yv(o.at(-1)!) / 100),
          }}
        />
      )}
    </span>
  );
}

/** An exercise's best today and its change, as the score writes them: number and chevrons. */
function Best({ p }: { p: CubePart }) {
  return (
    <span className={"v" + (p.best?.record ? " record" : "")}>
      <b>{p.best?.value ?? "—"}</b>
      <Verdict level={levelOf(p.best)} />
    </span>
  );
}

/**
 * «Le serie» zoomed onto one exercise (his §289: «il grafico si zoomma su quel dettaglio e si
 * vedono anche più numeri»): its sets wide, the load over each bar and the reps in it, the RIR
 * as dots; the planned set a dashed frame on the same column; beside them its e1RM over time —
 * the «Per esercizio» tile grown in place. Under them its own three runs.
 */
function Focus({
  d,
  p,
  onSet,
  mark,
}: {
  d: CubeData;
  p: CubePart;
  onSet?: (part: string, index: number) => void;
  mark?: number;
}) {
  const extra = toDo(p);
  const lit = (i: number) => (i === mark ? " lit" : "");
  // a column he can tap (a live activity): the same column, a button
  const Col = onSet ? "button" : "span";
  // held (a right click too), it is the one the keys act on; the one that is stays (W-258)
  const hold = useHoldAway(
    onSet && ((k) => Number(k) !== mark && onSet(p.key, Number(k))),
  );
  const tap = (i: number, label: string) =>
    onSet
      ? {
          type: "button" as const,
          "aria-label": label,
          ...hold.on(String(i)),
          onClick: () => onSet(p.key, i),
        }
      : {};
  return (
    <>
      <div className={"k-cubefocus" + hue(p.hue) + (d.trend ? " solo" : "")}>
        <div className="k-cubesets wide" role="img" aria-label={p.name}>
          <span className="rec" style={{ bottom: yOf(1) }}>
            <span>{d.words.record}</span>
          </span>
          {p.sets.map((s, i) => {
            const pl = p.plan[i];
            const la = p.last[i];
            return (
              <Col
                key={i}
                className={"col" + (s.warmup ? " warm" : "") + lit(i)}
                {...tap(i, s.label)}
                style={
                  {
                    "--o": s.rir == null ? 0.9 : Math.max(0.5, 1 - s.rir * 0.12),
                  } as CSSProperties
                }
              >
                <Behind s={s} plan={pl} last={la} />
                <span
                  className={s.planned ? "plan only" : bar(s)}
                  style={{ height: yOf(Math.max(s.pct ?? 0, 0.06)) }}
                >
                  <b className="ld">{s.load ?? s.label}</b>
                  {s.reps != null && <span className="rp">{s.reps}</span>}
                  {s.rir != null && s.rir > 0 && (
                    <span className="rir" aria-label={"RIR " + s.rir}>
                      {Array.from({ length: Math.min(s.rir, 4) }, (_, j) => (
                        <i key={j} />
                      ))}
                    </span>
                  )}
                </span>
              </Col>
            );
          })}
          {extra.map((x, i) => (
            <Col
              key={"x" + i}
              className={"col" + lit(p.sets.length + i)}
              {...tap(p.sets.length + i, x.label)}
            >
              <Behind s={x} plan={undefined} last={p.last[p.sets.length + i]} />
              <span className="plan only" style={{ height: yOf(x.pct) }}>
                <b className="ld">{x.load ?? x.label}</b>
                {x.load && x.reps != null && <span className="rp">{x.reps}</span>}
              </span>
            </Col>
          ))}
        </div>
        {/* the e1RM over time: the time chart's Strength line holds it (VIS-115, rule 03) */}
        {!d.trend && (
          <span className="k-cubeover">
            <span className="nm">{d.words.e1rm}</span>
            <Best p={p} />
            <Over p={p} />
          </span>
        )}
      </div>
      <Run d={d} parts={[p]} />
    </>
  );
}

/**
 * Each exercise a small tile, sideways (two rows from six, §281): its best today and its change
 * as the score's chevrons, its e1RM over time, today's sets as micro bars against the planned
 * ones (dashed).
 */
function Parts({ d, on, pick }: CutProps) {
  return (
    <div className={"k-cubetiles" + (d.parts.length >= 6 ? " two" : "")}>
      {d.parts.map((p) => (
        <button
          key={p.key}
          type="button"
          className={"k-cubetile" + hue(p.hue) + (on(p) ? "" : " dim")}
          onClick={() => pick(p.key)}
        >
          <span className="nm">{p.name}</span>
          <Best p={p} />
          <Over p={p} />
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
      ))}
    </div>
  );
}

/**
 * The activity's sessions over time (his §289: «3 e 4… unirli, cumulando le barre per gruppo
 * muscolare»): each a column stacked by the muscle of its exercises, today lit, the trend dashed;
 * under them each muscle a chip — its sets in 7 days against its band. A picked exercise or
 * muscle keeps only its share of each column, scaled to it, its number on every column.
 */
function Time({
  d,
  lit,
  grp,
  pickGroup,
}: {
  d: CubeData;
  lit: CubePart | undefined;
  grp: string | null;
  pickGroup: (g: string) => void;
}) {
  const fams = [...new Set(d.parts.map((p) => p.hue ?? ""))];
  const share = (x: CubeSession, keep: (p: CubePart) => boolean) =>
    d.parts.filter(keep).reduce((a, p) => a + (x.parts?.[p.key] ?? 0), 0);
  const focus: ((p: CubePart) => boolean) | null = lit
    ? (p) => p.key === lit.key
    : grp
      ? (p) => p.groups[0] === grp
      : null;
  const fHue = lit?.hue ?? d.groups.find((g) => g.name === grp)?.hue;
  const val = (x: CubeSession) => (focus ? share(x, focus) : x.work);
  // zoomed: only the sessions that hold the pick, so its columns get the room (§289)
  const s = focus ? d.sessions.filter((x) => x.today || val(x) > 0) : d.sessions;
  const vals = s.map(val);
  const max = Math.max(...vals, 1);
  const lo = Math.min(...vals);
  // a number where it fits: every column up to 12, else today, the highest and the lowest
  const iMax = vals.indexOf(max);
  const iLo = vals.indexOf(lo);
  const says = (x: CubeSession, v: number, i: number) =>
    v >= 50 && (x.today || (focus && (s.length <= 12 || i === iMax || i === iLo)));
  const [a, b] = vals.length > 1 ? fit(vals) : [0, 0];
  const yv = (v: number) => 100 - (v / max) * 100;
  const ch = change(vals);
  return (
    <div className="k-cubetime">
      <span className="k-line between">
        <span className="k-cap">
          {(lit?.name ?? grp ?? d.words.timeCap) + " · " + d.words.ton}
        </span>
        <b className={"v" + tone(ch)}>{F.signed(Math.round(ch * 100), "%")}</b>
      </span>
      <span className={"cols" + (focus ? " zoom" : "")}>
        {s.map((x, i) => (
          <span
            key={i}
            className={"col" + (x.today ? " today" : "")}
            style={{ "--i": i, "--h": cssShare(val(x) / max) } as CSSProperties}
          >
            {focus || !x.parts ? (
              <i
                className={"seg" + hue(focus ? fHue : undefined)}
                style={{ height: cssShare(val(x) / max) }}
              />
            ) : (
              fams.map((f) => {
                const w = share(x, (p) => (p.hue ?? "") === f);
                return w > 0 ? (
                  <i
                    key={f}
                    className={"seg" + hue(f)}
                    style={{ height: cssShare(w / max) }}
                  />
                ) : null;
              })
            )}
            {says(x, val(x), i) && <b className="n">{k(val(x))}</b>}
          </span>
        ))}
        {vals.length > 1 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1={yv(a)} x2="100" y2={yv(b)} />
          </svg>
        )}
      </span>
      <div className="k-hrow k-cubemus" role="group" aria-label={d.words.weekCap}>
        {d.groups.map((g) => {
          const top = g.band[1] * 1.25;
          const state =
            g.sets < g.band[0] ? " low" : g.sets > g.band[1] ? " high" : " ok";
          return (
            <button
              key={g.name}
              type="button"
              className={"k-cubemu" + hue(g.hue) + state}
              aria-pressed={grp === g.name}
              onClick={() => pickGroup(g.name)}
            >
              <span className="nm">{g.name}</span>
              <b>{g.sets}</b>
              <span
                className="band"
                aria-hidden="true"
                style={
                  {
                    "--lo": cssShare(g.band[0] / top),
                    "--hi": cssShare(g.band[1] / top),
                    "--v": cssShare(Math.min(g.sets, top) / top),
                  } as CSSProperties
                }
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
