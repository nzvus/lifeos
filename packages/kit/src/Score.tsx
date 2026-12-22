"use client";
/**
 * Score (VIS-113, VIS-114; PAT-51, PAT-52, VIS-43, VIS-102, VIS-107) — one element for every
 * score: food, meal, exercise, session, the day (his 30 Nov «se riformuliamo l'elemento del
 * voto, va riformulato ovunque»; W-41, Q-155…Q-175, the look of round 17).
 *
 * Shut: the bars strip (width = weight, height = score) and the number tile, filled from the
 * bottom by a wave to its percentage. A tap opens it: the chart on top — the fan from 5
 * criteria (angle = weight, reach = score), else the bars — on one zoom of the scale for every
 * score (0–40 the inner quarter, 40–70 the next 30 %, 70–100 the outer 45 %); under it a side
 * column (fan · the number · bars) as tall as the criteria's grid, the grid at its right, by
 * points lost, scrolling past 5 rows. A tap on a row, a wedge or a bar rings it, dims the rest
 * and opens its «Come valutiamo» tile in place; the number shuts it again.
 */
import { useId, useState, type CSSProperties } from "react";
import { ICONS } from "./icons.generated";
import { useWidth } from "./width";
import { ScoreAsk } from "./ScoreAsk";
import { BARS_ICON, FAN_ICON } from "./score-icons";
import { F, MET as MET100, PART as PART100 } from "./format";

/** The bands on 0–1, the scale every score here is on. */
const MET = MET100 / 100;
const PART = PART100 / 100;

export type CriteriaData = {
  value: number | null;
  parts: {
    name: string;
    /** Its key in the model (a criterion's, «density»), for the filter between strumenti. */
    key?: string;
    /** A short name for its row (§189: «densità»). */
    short?: string;
    /** Its place in its model, for its colour: the same on «Come valutiamo» when a criterion
     * is missing here (Q-318 (a)); none: its place in this list. */
    place?: number;
    /** Its icon in the kit's registry («nmicro»), drawn in its sector and its row. */
    icon?: string;
    score: number;
    weight: number;
    /** Not known, in a thing with no voto (Q-636 (a)): a dashed empty column, never a grade. */
    unknown?: true;
    /** Each part's share of this criterion's input, by the part's key (MOD-61, VIS-107). */
    split?: Record<string, number>;
    /** What «Come valutiamo» says of it, shown when picked (his §195). */
    why?: string;
    /** What it is judged against, in words («rispetto alla tua media…»; MOD-43, his §298). */
    against?: string;
    /** The same as kinds (MOD-43 `Reference`). */
    refs?: readonly string[];
    /** His usual range on this criterion, 0–1 (a history reference's bracket, MOD-43). */
    refBand?: readonly [number, number];
  }[];
  /** Criteria that do not count here, each with why: «valore (manca il prezzo)». */
  missing: string[];
  /** Its «Come valutiamo» page, the model's criteria and their sources. */
  how?: string;
  /** Another score of the same thing to read it against (VIS-113: hatched where higher). */
  compare?: { label: string; value: number; scores: Record<string, number> };
};

/** How the criteria read beside the measures (his §181, §189, §191). */
export type CriteriaFilter = {
  /** The criteria lit (the rest dimmed); null: all. */
  lit: string[] | null;
  /** Kept for the measures's link: the criteria a measure picked feeds, most weight first. */
  wide: string[];
  /** The criterion picked: ringed, its «Come valutiamo» tile open. */
  picked: string | null;
  /** The part lit (an ingredient touched, A4): its pieces stay, the others dim. */
  part?: string | null;
  onPick: (key: string) => void;
};

/** From this many criteria the open chart is the fan, else the bars (Q-168). */
export const FAN_FROM = 5;
const ROWS = 5;
const ROW_H = 28;
const GAP = 3;
/** A cut bar's pieces, largest first: no two neighbours alike, none too faint to see (Q-637 (a)). */
const TONES = [1, 0.8, 0.64, 0.5];
const toneOf = (m: number) => TONES[m] ?? TONES[m % 2 ? 3 : 2]!;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** The one zoom of the scale (Q-173, «equalizzati»). */
export const zoom = (s: number) =>
  s < PART
    ? 0.25 * (s / PART)
    : s < MET
      ? 0.25 + 0.3 * ((s - PART) / (MET - PART))
      : 0.55 + 0.45 * ((s - MET) / (1 - MET));
/**
 * How far the open chart reaches (his 1 Dec: «quando il fan ha un diametro più piccolo viene un
 * po' più zoomato»): to the 70 when nothing — no criterion, no comparison — passes it, else to
 * 100. The bands keep their places on the zoom (Q-173); only the empty top is cut.
 */
const topOf = (parts: { score: number; k: string }[], c?: CriteriaData["compare"]) =>
  zoom(
    Math.max(...parts.map((q) => q.score), ...Object.values(c?.scores ?? {})) > MET
      ? 1
      : MET,
  );
const band = (s: number) =>
  s >= MET ? "var(--heat-good)" : s >= PART ? "var(--heat-fair)" : "var(--heat-bad)";
const crit = (i: number) => `var(--crit-${(i % 6) + 1})`;
const f2 = (x: number) => x.toFixed(2);
const lostOf = (q: { weight: number; score: number }) => q.weight * 100 * (1 - q.score);
const iconOf = (name?: string) => (name ? ICONS.g[name] : undefined);

type Part = CriteriaData["parts"][number] & { k: string; i: number };
const BANDS: [number, number, string][] = [
  [0, PART, "var(--heat-bad)"],
  [PART, MET, "var(--heat-fair)"],
  [MET, 1, "var(--heat-good)"],
];

/** A criterion's icon drawn at (x, y), `sz` px. */
function Icon({
  d,
  x,
  y,
  sz,
  on,
  i,
}: {
  d: string | undefined;
  x: number;
  y: number;
  sz: number;
  on: boolean;
  i: number;
}) {
  if (!d) return null;
  return (
    <g
      transform={`translate(${f2(x - sz / 2)} ${f2(y - sz / 2)}) scale(${f2(sz / 24)})`}
      className={"k-voto-ico" + (on ? " on" : "")}
      style={on ? undefined : ({ "--c": crit(i) } as CSSProperties)}
    >
      <path d={d} />
    </g>
  );
}

function Grads({
  id,
  radial,
  cx = 0,
  cy = 0,
  r = 0,
}: {
  id: string;
  radial: boolean;
  cx?: number;
  cy?: number;
  r?: number;
}) {
  return (
    <>
      {/* all six: a criterion's colour is its place in its model, past this list's length */}
      {Array.from({ length: 6 }, (_, i) =>
        radial ? (
          <radialGradient
            key={i}
            id={`${id}g${i}`}
            gradientUnits="userSpaceOnUse"
            cx={cx}
            cy={cy}
            r={r}
          >
            <stop offset="0" stopColor={crit(i)} stopOpacity=".55" />
            <stop offset="1" stopColor={`color-mix(in srgb,${crit(i)} 80%,white)`} />
          </radialGradient>
        ) : (
          <linearGradient key={i} id={`${id}g${i}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={crit(i)} stopOpacity=".6" />
            <stop offset="1" stopColor={`color-mix(in srgb,${crit(i)} 80%,white)`} />
          </linearGradient>
        ),
      )}
      <pattern
        id={`${id}h`}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="1.4" height="5" className="k-voto-hatch" />
      </pattern>
    </>
  );
}

/** The fan (VIS-113): angle = weight, reach = score on the zoom; the bands faint behind. */
function Fan({
  parts,
  picked,
  compare,
  W,
  onPick,
}: {
  parts: Part[];
  picked: string | null;
  compare?: CriteriaData["compare"];
  W: number;
  onPick?: (k: string) => void;
}) {
  const id = useId().replace(/:/g, "");
  const R = Math.min(140, Math.floor(W / 2) - 6);
  const hole = 12;
  const cx = W / 2;
  const cy = R + 6;
  const H = cy + 4;
  const A0 = -Math.PI / 2;
  const A1 = Math.PI / 2;
  const P = (r: number, a: number) =>
    [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const;
  const top = topOf(parts, compare);
  const reach = (s: number) => hole + (R - hole) * Math.min(1, zoom(clamp(s)) / top);
  const ring = (r0: number, r1: number, a0: number, a1: number) => {
    const [x0, y0] = P(r1, a0);
    const [x1, y1] = P(r1, a1);
    const [x2, y2] = P(r0, a1);
    const [x3, y3] = P(r0, a0);
    return `M${f2(x0)} ${f2(y0)} A${f2(r1)} ${f2(r1)} 0 0 1 ${f2(x1)} ${f2(y1)} L${f2(x2)} ${f2(y2)} A${f2(r0)} ${f2(r0)} 0 0 0 ${f2(x3)} ${f2(y3)}Z`;
  };
  const arc = (r: number, a0: number, a1: number) => {
    const [x0, y0] = P(r, a0);
    const [x1, y1] = P(r, a1);
    return `M${f2(x0)} ${f2(y0)} A${f2(r)} ${f2(r)} 0 0 1 ${f2(x1)} ${f2(y1)}`;
  };
  const tot = parts.reduce((s, q) => s + q.weight, 0) || 1;
  const gap = 0.016;
  let a = A0;
  return (
    <svg
      className="k-voto-fan"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
    >
      <defs>
        <Grads id={id} radial cx={cx} cy={cy} r={R} />
      </defs>
      {BANDS.map(([lo, hi, c]) => (
        <path
          key={lo}
          d={ring(reach(lo), reach(hi), A0, A1)}
          fill={c}
          fillOpacity=".05"
        />
      ))}
      {parts.map((q) => {
        const sp = (q.weight / tot) * Math.PI;
        const a0 = a + gap;
        const a1 = a + sp - gap;
        const mid = a + sp / 2;
        a += sp;
        const pk = picked === q.k;
        const off = pk ? 8 : 0;
        const rf = reach(q.score);
        const s = compare?.scores[q.k];
        // the icon inside its own sector: on the fill where it fits, else in its empty part
        const sz = 15;
        const fits = (r: number) => (a1 - a0) * r > sz + 6;
        let r = rf - 12;
        let on = true;
        if (!(rf - hole > sz + 10 && fits(r))) {
          r = Math.min(R - 12, Math.max(rf + 12, (sz + 6) / Math.max(a1 - a0, 0.01)));
          on = false;
        }
        const [ix, iy] = P(r, mid);
        return (
          <g
            key={q.k}
            className={"k-voto-wedge" + (picked && !pk ? " dim" : "")}
            transform={`translate(${f2(off * Math.sin(mid))} ${f2(-off * Math.cos(mid))})`}
            {...(onPick ? { onClick: () => onPick(q.k) } : {})}
          >
            {/* the whole sector answers a tap, not only its fill */}
            <path d={ring(hole, R, a0, a1)} className="k-voto-hit" />
            <path d={ring(hole, rf, a0, a1)} fill={`url(#${id}g${q.i % 6})`} />
            <path
              d={arc(rf - 1.2, a0, a1)}
              fill="none"
              stroke={band(q.score)}
              strokeWidth={q.score >= MET ? 3.5 : 2.5}
            />
            {s != null && s > q.score + 0.005 && (
              <>
                <path d={ring(rf, reach(s), a0, a1)} fill={`url(#${id}h)`} />
                <path d={arc(reach(s), a0, a1)} className="k-voto-more" />
              </>
            )}
            {s != null && s < q.score - 0.005 && (
              <path d={arc(reach(s), a0, a1)} className="k-voto-less" />
            )}
            {fits(r) && r <= R - 10 && (
              <Icon d={iconOf(q.icon)} x={ix} y={iy} sz={sz} on={on} i={q.i} />
            )}
          </g>
        );
      })}
      <path d={arc(reach(PART), A0, A1)} className="k-voto-l40" />
      <path d={arc(reach(MET), A0 + 0.01, A1 - 0.01)} className="k-voto-l70" />
    </svg>
  );
}

/** The bars (VIS-113): width = weight, height = score on the zoom; shut, the strip. */
export function ScoreBars({
  parts: raw,
  picked = null,
  compare,
  W,
  H,
  onPick,
  small = false,
}: {
  parts: CriteriaData["parts"];
  picked?: string | null;
  compare?: CriteriaData["compare"];
  W: number;
  H: number;
  onPick?: (k: string) => void;
  small?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const parts = raw.map((q, i) => ({ ...q, k: q.key ?? q.name, i: q.place ?? i }));
  const tot = parts.reduce((s, q) => s + q.weight, 0) || 1;
  // the shut strip keeps one scale for every row (a list reads across); open, the empty top cut
  const top = small ? 1 : topOf(parts, compare);
  const y = (s: number) => H - H * Math.min(1, zoom(clamp(s)) / top);
  // no voto (Q-636 (a)): no number lies over it, and a known 0 keeps its red foot in the drawing
  const unscored = parts.some((q) => q.unknown);
  let x = 0;
  return (
    <svg
      className={"k-voto-bars" + (small ? " small" : "") + (unscored ? " unscored" : "")}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <Grads id={id} radial={false} />
      </defs>
      {BANDS.map(([lo, hi, c]) => (
        <rect
          key={lo}
          x="0"
          y={f2(y(hi))}
          width={W}
          height={f2(y(lo) - y(hi))}
          fill={c}
          fillOpacity=".05"
        />
      ))}
      {parts.map((q) => {
        const w = (q.weight / tot) * W;
        const x0 = x;
        x += w;
        const s = compare?.scores[q.k];
        const top = unscored ? Math.min(y(q.score), H - 2) : y(q.score);
        if (q.unknown)
          return (
            <rect
              key={q.k}
              x={f2(x0 + 1)}
              y="0.6"
              width={f2(Math.max(w - 2, 1))}
              height={f2(H - 1.2)}
              rx="1"
              className="k-voto-unknown"
            />
          );
        return (
          <g
            key={q.k}
            className={"k-voto-wedge" + (picked && picked !== q.k ? " dim" : "")}
            {...(onPick ? { onClick: () => onPick(q.k) } : {})}
          >
            <rect x={f2(x0)} y="0" width={f2(w)} height={H} className="k-voto-hit" />
            <rect
              x={f2(x0 + 1.5)}
              y={f2(top)}
              width={f2(Math.max(w - 3, 1))}
              height={f2(H - top + 6)}
              rx={small ? 2 : 6}
              fill={`url(#${id}g${q.i % 6})`}
            />
            <rect
              x={f2(x0 + (small ? 1.5 : 4))}
              y={f2(top)}
              width={f2(Math.max(w - (small ? 3 : 8), 1))}
              height={q.score >= MET ? 3 : 2}
              rx="1.5"
              fill={band(q.score)}
            />
            {s != null && s > q.score + 0.005 && (
              <>
                <rect
                  x={f2(x0 + 1)}
                  y={f2(y(s))}
                  width={f2(w - 2)}
                  height={f2(top - y(s))}
                  fill={`url(#${id}h)`}
                />
                <rect
                  x={f2(x0 + 1)}
                  y={f2(y(s) - 1)}
                  width={f2(w - 2)}
                  height="2"
                  className="k-voto-morefill"
                />
              </>
            )}
            {s != null && s < q.score - 0.005 && (
              <rect
                x={f2(x0 + 1)}
                y={f2(y(s) - 1)}
                width={f2(w - 2)}
                height="2"
                className="k-voto-lessfill"
              />
            )}
            {!small && w > 16 && (
              <Icon
                d={iconOf(q.icon)}
                x={x0 + w / 2}
                y={H - 12}
                sz={Math.min(15, w - 6)}
                on={top < H - 22}
                i={q.i}
              />
            )}
          </g>
        );
      })}
      <line x1="0" x2={W} y1={f2(y(PART))} y2={f2(y(PART))} className="k-voto-l40" />
      <line x1="3" x2={W - 3} y1={f2(y(MET))} y2={f2(y(MET))} className="k-voto-l70" />
    </svg>
  );
}

/** The number tile, filled from the bottom by a wave to its percentage (Q-175). */
/**
 * What the hatch and the red edge mean, and against what (VIS-113, VIS-112): the cube's key
 * tiles spread over the width — better, worse (only those drawn), then the other named once with its score (rule 03).
 */
function CompareKey({
  parts,
  c,
}: {
  parts: Part[];
  c: NonNullable<CriteriaData["compare"]>;
}) {
  const d = parts.map((q) => (c.scores[q.k] ?? q.score) - q.score);
  const keys = [
    ...(d.some((x) => x > 0.005) ? [{ kind: "more", word: "meglio" }] : []),
    ...(d.some((x) => x < -0.005) ? [{ kind: "less", word: "peggio" }] : []),
    { kind: "num", word: c.label + " " + F.n(c.value, 0) },
  ];
  return (
    <div className="k-cubekeys k-voto-cmp" role="group">
      {keys.map((x) => (
        <span key={x.kind} className={"k-cubekeytile " + x.kind}>
          {x.kind !== "num" && <i aria-hidden="true" />}
          {x.word}
        </span>
      ))}
    </div>
  );
}

export function NumberTile({ value, big = false }: { value: number; big?: boolean }) {
  const yv = 100 - value;
  const wave = `M0 ${yv} C 7 ${yv - 4}, 13 ${yv - 4}, 20 ${yv} S 33 ${yv + 4}, 40 ${yv}`;
  return (
    <span
      className={"k-voto-num" + (big ? " big" : "")}
      style={{ "--band": band(value / 100) } as CSSProperties}
    >
      <svg viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={wave + " V100 H0Z"} className="fill" />
        <path d={wave} className="edge" />
      </svg>
      <b className="k-num">{value}</b>
    </span>
  );
}

export function Score({
  data,
  planned = false,
  filter,
  initialOpen = false,
  initialPick = null,
  initialView = "fan",
  list = false,
  onShut,
}: {
  data: CriteriaData;
  planned?: boolean;
  /** The meal's link with its measures (PlanBox); none: the score keeps its own pick. */
  filter?: CriteriaFilter;
  /** Open at first (the gallery's photo). */
  initialOpen?: boolean;
  /** The criterion picked at first (the gallery's photo). */
  initialPick?: string | null;
  initialView?: "fan" | "bars";
  /**
   * Its list alone, always open (an exercise, VIS-115; his Q-169 «quel grafico lo sostituisce
   * alle barre?» → yes): the thing's time chart stands where fan and bars would; here only the
   * number with its wave, as tall as the list, and the criteria.
   */
  list?: boolean;
  /** Shut by the caller, which draws its own shut form (the live head's score tile, PAT-63):
   * the score's own shut tap calls it instead. */
  onShut?: () => void;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [view, setView] = useState<"fan" | "bars">(initialView);
  const [own, setOwn] = useState<string | null>(initialPick);
  const [ref, W] = useWidth(294);
  // the «cos'è» row's height: the panel grows by it (Q-470 (V))
  const [askH, setAskH] = useState(0);
  const picked = filter ? filter.picked : own;
  const pick = (k: string) =>
    filter ? filter.onPick(k) : setOwn((p) => (p === k ? null : k));
  const parts: Part[] = data.parts.map((q, i) => ({
    ...q,
    k: q.key ?? q.name,
    i: q.place ?? i,
  }));
  const value = data.value ?? 0;
  const label = `voto ${data.value ?? "—"} su 100${planned ? ", previsto" : ""}`;

  if (!open && !list) {
    return (
      <div ref={ref} className={"k-voto shut" + (planned ? " planned" : "")}>
        <button
          type="button"
          className="k-voto-shut"
          data-f="voto"
          aria-expanded={false}
          aria-label={label + ": apri i criteri"}
          onClick={() => setOpen(true)}
        >
          <span className="k-voto-strip">
            <ScoreBars
              parts={data.parts}
              compare={data.compare}
              // a fixed drawing stretched by CSS: never redrawn when its width is measured
              W={226}
              H={48}
              small
            />
            {/* each criterion's icon over its bar, see-through (his 30 Nov on round 7: «icone
              anche nelle barre piccole»; lost in the build, his 1 Dec «dove sono?») — HTML over
              the stretched drawing, so the icons keep their shape */}
            <span className="k-voto-icos" aria-hidden="true">
              {(() => {
                const tot = data.parts.reduce((s, q) => s + q.weight, 0) || 1;
                let x = 0;
                return data.parts.map((q, i) => {
                  const w = (q.weight / tot) * 100;
                  const mid = x + w / 2;
                  x += w;
                  const d = iconOf(q.icon);
                  return d && w >= 8 ? (
                    <svg
                      key={(q.key ?? q.name) + i}
                      viewBox="0 0 24 24"
                      style={
                        { left: mid + "%", "--c": crit(q.place ?? i) } as CSSProperties
                      }
                    >
                      <path d={d} />
                    </svg>
                  ) : null;
                });
              })()}
            </span>
          </span>
          <NumberTile value={value} big />
        </button>
      </div>
    );
  }

  const fan = !list && parts.length >= FAN_FROM;
  const asFan = fan && view === "fan";
  const dimOf = (k: string) =>
    !!(picked && picked !== k) ||
    !!(filter?.lit && !filter.lit.includes(k) && picked !== k);
  const rows = [...parts].sort((a, b) => lostOf(b) - lostOf(a));
  const n = rows.length + data.missing.length;
  const vis = Math.min(ROWS, n);
  // no ground, no padding around the criteria (W-53, VIS-04): the rows alone
  const gridH = vis * ROW_H + (vis - 1) * GAP;
  const pq = parts.find((q) => q.k === picked);
  const tones = (q: Part) => {
    const pieces = q.split
      ? Object.entries(q.split)
          .filter(([, x]) => x > 0)
          .sort((a, b) => b[1] - a[1])
      : [];
    if (pieces.length < 2)
      return <i style={{ width: f2(q.score * 100) + "%", background: crit(q.i) }} />;
    const sum = pieces.reduce((s, [, x]) => s + x, 0) || 1;
    return pieces.map(([key, x], m) => (
      <i
        key={key}
        style={{
          width: f2((x / sum) * q.score * 100) + "%",
          background: crit(q.i),
          opacity: filter?.part && filter.part !== key ? 0.18 : toneOf(m),
        }}
      />
    ));
  };
  return (
    <div
      ref={ref}
      className={"k-voto open" + (planned ? " planned" : "")}
      role="group"
      aria-label={label}
    >
      {list ? null : asFan ? (
        <Fan parts={parts} picked={picked} compare={data.compare} W={W} onPick={pick} />
      ) : (
        <span className="k-voto-chart">
          <ScoreBars
            parts={data.parts}
            picked={picked}
            compare={data.compare}
            W={W}
            H={fan ? 150 : 110}
            onPick={pick}
          />
        </span>
      )}
      {!list && data.compare && <CompareKey parts={parts} c={data.compare} />}
      <div
        className="k-voto-body"
        style={{ height: gridH + (pq && askH ? askH + GAP : 0) }}
      >
        <div className="k-voto-side">
          {fan && (
            <button
              type="button"
              className="k-chip k-voto-view"
              aria-pressed={view === "fan"}
              aria-label="a ventaglio"
              onClick={() => setView("fan")}
            >
              {FAN_ICON}
            </button>
          )}
          {list ? (
            <NumberTile value={value} />
          ) : (
            <button
              type="button"
              className="k-voto-numbtn"
              aria-expanded="true"
              aria-label={label + ": chiudi"}
              onClick={() => (onShut ? onShut() : setOpen(false))}
            >
              <NumberTile value={value} />
            </button>
          )}
          {fan && (
            <button
              type="button"
              className="k-chip k-voto-view"
              aria-pressed={view === "bars"}
              aria-label="a barre"
              onClick={() => setView("bars")}
            >
              {BARS_ICON}
            </button>
          )}
        </div>
        <div className="k-voto-grid k-kcolumns">
          <div
            className={"k-kcols" + (pq ? " asked" : "")}
            role="group"
            aria-label="criteri"
          >
            <div className="k-kcells">
              {rows.map((q, row) => {
                const d = iconOf(q.icon);
                return (
                  <button
                    key={q.k}
                    type="button"
                    className={
                      "k-kcell" +
                      (picked === q.k ? " picked" : "") +
                      (dimOf(q.k) ? " dim" : "")
                    }
                    style={{ "--id": crit(q.i), order: row * 10 } as CSSProperties}
                    aria-pressed={picked === q.k}
                    aria-label={
                      `${q.name}: ${F.n(q.weight * 100 * q.score, 0)} su ${F.n(q.weight * 100, 0)}` +
                      (q.against ? ", " + q.against : "")
                    }
                    onClick={() => pick(q.k)}
                  >
                    <span className="k-kname k-clip">
                      {d && (
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path d={d} />
                        </svg>
                      )}
                      {q.short ?? q.name}
                    </span>
                    <span className="k-bar">{tones(q)}</span>
                  </button>
                );
              })}
              {data.missing.map((m, row) => {
                const i = m.indexOf(" (");
                const name = i < 0 ? m : m.slice(0, i);
                const why = i < 0 ? "" : m.slice(i + 2).replace(/\)$/, "");
                return (
                  <span
                    key={m}
                    className="k-kcell dim none"
                    style={{ order: (rows.length + row) * 10 }}
                    title={why}
                    aria-label={name + (why ? ": " + why : "")}
                  >
                    <span className="k-kname k-clip">{name}</span>
                    <span className="k-bar" />
                  </span>
                );
              })}
            </div>
            <div className="k-knums">
              {rows.map((q, row) => {
                const lost = lostOf(q);
                return (
                  <span
                    key={q.k}
                    className={"k-num b3 k-voto-pts" + (dimOf(q.k) ? " dim" : "")}
                    style={{ color: band(q.score), order: row * 10 + 1 }}
                  >
                    <span>{lost >= 0.5 ? "−" + F.n(lost, 0) : "✓"}</span>
                    <span className="of">/{F.n(q.weight * 100, 0)}</span>
                  </span>
                );
              })}
              {data.missing.map((m, row) => (
                <span
                  key={m}
                  className="k-num b3 k-voto-pts dim"
                  style={{ order: (rows.length + row) * 10 + 1 }}
                >
                  <span>–</span>
                  <span className="of" />
                </span>
              ))}
            </div>
            {pq && (
              // its «Come valutiamo» in place (PAT-51; Q-235 (a)): one line, a tap shows it whole,
              // «?» opens the page at this criterion — a row of the grid, under its criterion
              // (PAT-13 «an open piece», Q-470 (V))
              <ScoreAsk
                key={pq.k}
                order={rows.indexOf(pq) * 10 + 5}
                tone={crit(pq.i)}
                onHeight={setAskH}
                onShut={() => pick(pq.k)}
                of={pq}
                how={data.how}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
