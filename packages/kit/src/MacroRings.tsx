"use client";
/**
 * MacroRings — the four macros as four square tiles, a ring in each (W-46, his 2 Dec: Q-208 E with
 * his changes, round 5b approved by his «yc» on Q-209 (a); VIS-50, VIS-52). In each: the ring its
 * parts (kinds, or foods / meals, each lit as the score's bars, 2,5 px apart), the range a thin green
 * arc outside, the macro's icon large and translucent behind, the number on it in its zone's
 * colour, the tile lit from the top in that colour (brighter, the number glowing, when reached);
 * under each a thin tile with its range. `lit`: one part picked, the rest dimmed. In a box
 * (Q-213 (a)): a tile tapped picks its macro (`onPick`, its kinds open under), held edits its
 * number where it is (`editor`, PAT-13); a hold that starts on the red arc edits that limit
 * (sugars, saturi; `limitEditor`, W-52 (1), Q-239 (a): every value edited where it is drawn).
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { ICONS } from "./icons.generated";
import { NumUnit } from "./NumUnit";
import { F } from "./format";
import { useWidth } from "./width";
import { EditTile, measureEditor, type MeasureEditor } from "./MeasureNumber";
import type { Grown } from "./grown";
import { useValueEdit } from "./value-edit";
import type { NutrientsData } from "./nutrient-rows";
import {
  GAP_PX,
  LIMIT_WORD,
  SW,
  WORD,
  arcPath,
  macroRings,
  onRing,
  partClass,
  range,
  type Ring,
} from "./macro-rings";
import { r2 } from "./numbers";

/** A nutrient's icon centred at (x, y), `sz` px, from the kit's icon paths. */
function Ico({
  k,
  x,
  y,
  sz,
  c,
}: {
  k: string;
  x: number;
  y: number;
  sz: number;
  c: string;
}) {
  const name = (ICONS.nutrients as Record<string, [string, string]>)[k]?.[1];
  const d = name ? (ICONS.g as Record<string, string>)[name] : undefined;
  if (!d) return null;
  return (
    <g transform={`translate(${r2(x - sz / 2)} ${r2(y - sz / 2)}) scale(${r2(sz / 24)})`}>
      <path
        d={d}
        fill="none"
        stroke={c}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Each part's light: deeper inside, brighter outside (the score's bars, `Score.tsx` Grads). */
function Lights({ r, id, c, R }: { r: Ring; id: string; c: number; R: number }) {
  return (
    <defs>
      {r.parts.map((q, j) => (
        <radialGradient
          key={j}
          id={`${id}${j}`}
          gradientUnits="userSpaceOnUse"
          cx={c}
          cy={c}
          r={R + SW / 2}
        >
          <stop offset={(R - SW / 2) / (R + SW / 2)} stopColor={q.c} stopOpacity=".7" />
          <stop offset="1" stopColor={`color-mix(in srgb,${q.c} 80%,white)`} />
        </radialGradient>
      ))}
      <pattern
        id={`${id}h`}
        width="4"
        height="4"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(135)"
      >
        <rect width="2" height="4" className="k-ring-hatch" />
      </pattern>
    </defs>
  );
}

/**
 * A ring's square: drawn alone, or in a box a button that picks its macro and, held, turns its
 * number into a field over it (`useValueEdit`). Held from the red arc (`[data-limit]`), the field is the limit's.
 */
function Square({
  className,
  field,
  style,
  aria,
  pressed,
  expanded,
  onClick,
  editor,
  limitEditor,
  no,
  art,
  num,
  asks = false,
}: {
  /** Not known yet and asked for: a tap types it. */
  asks?: boolean;
  className: string;
  /** The macro it shows, for a preview's marks (`Preview`). */
  field: string;
  style: CSSProperties;
  aria: string;
  pressed?: boolean | undefined;
  expanded?: boolean | undefined;
  onClick?: (() => void) | undefined;
  editor: MeasureEditor;
  limitEditor: MeasureEditor;
  no?: string | null | undefined;
  art: ReactNode;
  num: ReactNode;
}) {
  // which number the hold edits: where the finger landed (the arc, or anywhere else)
  const [onArc, setOnArc] = useState(false);
  const limit = limitEditor && (onArc || !editor);
  const edit = useValueEdit(measureEditor(limit ? limitEditor : editor), {
    of: ".k-num",
    // the limit is typed over the macro's number, which is not its own
    quiet: !!limit,
    tap: asks,
    no,
  });
  if (!onClick && !editor && !limitEditor)
    return (
      <div className={className} style={style} data-f={field}>
        {art}
        {num}
      </div>
    );
  return (
    <EditTile
      {...{ edit, className, field, style, aria, pressed, expanded, onClick }}
      holds={!!(editor || limitEditor)}
      onPart={(at) => setOnArc(!!at.closest("[data-limit]"))}
    >
      {art}
      {num}
    </EditTile>
  );
}

export function MacroRings({
  data,
  by = "kinds",
  lit = null,
  id = "mr",
  picked,
  onPick,
  editor,
  limitEditor,
  no,
  only = null,
  asks = false,
  grown,
}: {
  /** The one that grows where it stands (PAT-13): its part is the caller's, right under the row. */
  grown?: Grown;
  /** The ones not known are asked for: the same ring, dashed and empty; a tap types them. */
  asks?: boolean;
  data: NutrientsData;
  /** The parts: the macro's kinds, or the foods (a box's ingredients, the day's meals). */
  by?: "kinds" | "foods";
  /** A part picked (a kind's or a food's key): it stays lit, the rest dimmed. */
  lit?: string | null;
  /** Unique on the page: the gradients' ids. */
  id?: string;
  /** In a box: the macro picked (its kinds open under), and a tap on a tile picks it. */
  picked?: string | null;
  onPick?: (key: string) => void;
  /** In a box, the measures he edits (a food's, a brand's per 100): a tile held edits its number. */
  editor?: (key: string) => MeasureEditor;
  /** In a box, the limit riding a ring (sugars, saturi per 100): held from its red arc. */
  limitEditor?: (key: "sugars" | "sat") => MeasureEditor;
  /** Not his to type (a sum): what a hold says (W-251). */
  no?: string | null;
  /** The tiles lit beside the score (its criterion picked, his §189): the others dimmed. */
  only?: string[] | null;
}) {
  const [ref, W] = useWidth(300);
  const rings = macroRings(data, by, lit);
  const gap = 4;
  // the tile's own size is kit.css's `--cell`, the same sum: the server's page has it already
  const cell = Math.max(40, Math.floor((W - gap * (rings.length - 1)) / rings.length));
  const R = cell / 2 - 10;
  const c = cell / 2;
  const cut = GAP_PX / (2 * Math.PI * R);
  const ranged = rings.some((r) => r.lo != null);
  return (
    <div ref={ref} className="k-rings" role="list">
      {rings.map((r) => {
        const gid = id + r.key;
        const aria =
          WORD[r.key] +
          " " +
          (r.unknown
            ? "non noto"
            : (r.atLeast ? "almeno " : "") + F.num(Math.round(r.v), "g")) +
          (r.lo != null ? ", ottimo " + range(r) + " g" : "") +
          (r.ahead > 0 ? ", con il previsto" : "") +
          (r.limit
            ? `, ${LIMIT_WORD[r.limit.key]} ${r.limit.atLeast ? "almeno " : ""}${F.num(Math.round(r.limit.v), "g")} su ${F.num(Math.round(r.limit.t), "g")}` +
              (r.limit.mean !== undefined
                ? `, media della settimana ${F.num(Math.round(r.limit.mean), "g")}`
                : "")
            : "");
        const limEd = r.limit && limitEditor ? limitEditor(r.limit.key) : null;
        const live = !!onPick || !!editor?.(r.key) || !!limEd;
        return (
          <div
            key={r.key}
            className={
              "k-ring" +
              (only && !only.includes(r.key) && picked !== r.key ? " dim" : "") +
              (grown?.key === r.key ? " k-grown" : "")
            }
            {...grown?.tile(r.key)}
            role="listitem"
            {...(live ? {} : { "aria-label": aria })}
          >
            <Square
              className={
                "k-ring-sq" + (r.reached ? " ok" : "") + (r.unknown ? " k-missing" : "")
              }
              asks={asks && !!r.unknown}
              field={r.key}
              style={{ "--band": r.tone, "--mc": r.color } as CSSProperties}
              aria={aria}
              pressed={onPick ? picked === r.key : undefined}
              expanded={grown && grown.key === r.key}
              onClick={onPick ? () => onPick(r.key) : undefined}
              editor={editor?.(r.key) ?? null}
              limitEditor={limEd}
              no={no}
              art={
                <svg
                  viewBox={`0 0 ${cell} ${cell}`}
                  className="k-ring-svg"
                  aria-hidden="true"
                >
                  <Lights r={r} id={gid} c={c} R={R} />
                  <Ico
                    k={r.key}
                    x={c}
                    y={c}
                    sz={R * 1.25}
                    c={`color-mix(in srgb, ${r.color} 30%, transparent)`}
                  />
                  <circle className="k-ring-track" cx={c} cy={c} r={R} strokeWidth={SW} />
                  {r.lo != null && (
                    <path
                      className="k-ring-range"
                      d={arcPath(
                        c,
                        c,
                        R + SW / 2 + 3,
                        r.lo / r.scale,
                        (r.hi ?? r.scale) / r.scale,
                      )}
                    />
                  )}
                  {r.limit && (
                    <>
                      {/* the limit's room, faint, and what is eaten of it, red (Q-243 (a)) */}
                      <path
                        className="k-ring-limit"
                        d={arcPath(
                          c,
                          c,
                          R + SW / 2 + 3,
                          0,
                          Math.min(1, r.limit.t / r.scale),
                        )}
                      />
                      {r.limit.v > 0 && (
                        <path
                          className={
                            "k-ring-limit on" + (r.limit.v > r.limit.t ? " over" : "")
                          }
                          d={arcPath(
                            c,
                            c,
                            R + SW / 2 + 3,
                            0,
                            Math.min(1, r.limit.v / r.scale),
                          )}
                        />
                      )}
                      {/* held from here, the limit is edited (W-52 (1)): a finger-wide,
                          unseen stroke over the arc's whole room */}
                      {limEd && (
                        <path
                          className="k-ring-limhit"
                          data-limit={r.limit.key}
                          d={arcPath(
                            c,
                            c,
                            R + SW / 2 + 3,
                            0,
                            Math.max(0.25, Math.min(1, r.limit.t / r.scale)),
                          )}
                        />
                      )}
                      {/* the week's mean (FD-36, Q-254 (a)): a tick across the arc, as on sale's bar */}
                      {r.limit.mean !== undefined &&
                        (() => {
                          const f = Math.min(1, r.limit.mean / r.scale);
                          const [x0, y0] = onRing(c, c, R + SW / 2, f);
                          const [x1, y1] = onRing(c, c, R + SW / 2 + 6, f);
                          return (
                            <line
                              className="k-ring-mean"
                              x1={x0}
                              y1={y0}
                              x2={x1}
                              y2={y1}
                            />
                          );
                        })()}
                    </>
                  )}
                  {r.parts.map((q, j) => {
                    const d = arcPath(
                      c,
                      c,
                      R,
                      q.g0 / r.scale + (j ? cut / 2 : 0),
                      Math.max(q.g0 / r.scale, q.g1 / r.scale - cut / 2),
                    );
                    return (
                      <g key={q.key + j}>
                        <path
                          className={partClass(q)}
                          d={d}
                          stroke={`url(#${gid}${j})`}
                          strokeWidth={SW}
                        />
                        {/* still to eat: the planned's hatch over it (VIS-22, Q-242 (a)) */}
                        {q.planned && (
                          <path
                            className="k-ring-part hatch"
                            d={d}
                            stroke={`url(#${gid}h)`}
                            strokeWidth={SW}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              }
              num={
                // with something planned, a small «→» over the number (FD-34, Q-242 (a))
                <NumUnit
                  v={r.unknown ? (asks ? "+ g" : "—") : F.num(Math.round(r.v), "g")}
                  className={
                    "k-ring-v" +
                    (r.ahead > 0 ? " ahead" : "") +
                    (r.atLeast && !r.unknown ? " least" : "")
                  }
                />
              }
            />
            {/* the range row only where some macro has one: never an empty tile (rule 04) */}
            {ranged && (
              <div className="k-ring-rg" aria-hidden="true">
                {r.lo != null && (
                  <>
                    <span>{range(r)}</span>
                    {/* a no-break space: a flex row trims a plain one */}
                    <small>{"\u00a0g"}</small>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
