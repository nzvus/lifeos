"use client";
/**
 * The «Nutrienti» half's columns of a box (his §172–§174): a macro's kinds and sources, the
 * micros, the energy's pieces — moved out of `Nutrients.tsx` unchanged (its size, W-40).
 */
import { usePartLight } from "./part-light";
import { useEffect, useRef, useState } from "react";
import { AboutTile } from "./About";
import { rowBefore } from "./shut-outside";
import { Glyph } from "./Glyph";
import { MeasureNumber } from "./MeasureNumber";
import { KINDS, nutrientsL1 } from "./nutrient-rows";
import { energyL1 } from "./energy-rows";
import { WORDS } from "./words";
/** Each macro's kinds named on the band's side (his §174, Claude's pick): what its kinds tell. */
const KINDS_SIDE: Record<string, string> = {
  protein: "qualità",
  carbs: "tipo",
  fat: "acidi grassi",
  fiber: "tipo",
};

type ColumnRow = {
  key: string;
  name: string;
  w: string;
  c: string;
  v: string;
  dim?: boolean;
  /** Its need's tick on the bar (a micro's target), when it has one. */
  mark?: string | null;
  /** A judged kind's good zone, its edges as ticks (a floor, a cap, or both). */
  marks?: string[];
  /** Its icon (a macro's kind, W-53 (3)): `icons.json` nutrients «macro:kind». */
  icon?: string | undefined;
  /** Its «cos'è» key (`<family>:<key>`): a tap on the cell shows the text under the section. */
  about?: string | undefined;
  /** Where its number comes from, small after its name (his §224). */
  origin?: string | undefined;
  /** The note held to type a number in it (a food's share of resistant starch, Q-338 (a)). */
  originEdit?: {
    value: number;
    label: string;
    own?: boolean | undefined;
    save: (n: number) => Promise<string | null>;
  } | null;
  /** Its number changed where it is (a food's, his §224). */
  edit?: {
    value: number;
    label: string;
    save: (n: number) => Promise<string | null>;
  } | null;
};
/** The focus views' save, keyed «kind:<macro>:<kind>» or «micro:<field>» (the caller maps). */
type Save = ((key: string, value: number) => Promise<string | null>) | undefined;

/** A row's name: its icon, the name, where its number comes from. */
function Name({ r }: { r: ColumnRow }) {
  return (
    <>
      {r.icon && <Glyph of={{ nutrient: r.icon }} size="xs" />}
      {r.name}
      {r.originEdit ? (
        <span className={"k-korigin" + (r.originEdit.own ? " own" : "")}>
          {" · "}
          <MeasureNumber
            value={r.originEdit.value}
            shown={r.origin}
            label={r.originEdit.label}
            save={r.originEdit.save}
            tap
          />
        </span>
      ) : (
        r.origin && <span className="k-korigin"> · {r.origin}</span>
      )}
    </>
  );
}

/**
 * One section of a band in three vertical tiles (his §174, §176): its label turned on its side,
 * the rows (name and bar), the numbers (read only). A macro's kinds, «da dove», a micros' group.
 */
function SideColumns({ side, rows }: { side: string; rows: ColumnRow[] }) {
  const [about, setAbout] = useState<string | null>(null);
  if (rows.length === 0) return null;
  const opened = rows.find((r) => r.about && r.key === about);
  const cols = useRef<HTMLDivElement>(null);
  // in the day card's scroller the text can open below its fold: bring it in (nearest, no jump)
  useEffect(() => {
    if (about) cols.current?.nextElementSibling?.scrollIntoView?.({ block: "nearest" });
  }, [about]);
  return (
    <>
      <div className="k-kcols" role="group" aria-label={side} ref={cols}>
        <span className="k-kside">
          <span>{side}</span>
        </span>
        <div className="k-kcells">
          {rows.map((r) => (
            <div
              key={r.key}
              className={"k-kcell" + (r.dim ? " dim" : "") + (r === opened ? " on" : "")}
            >
              {/* a kind's whole cell is the tap for its «cos'è» (Q-304 (a), as a micro's line) */}
              {/* a note held to type: the name is plain while it is (no field in a button) */}
              {r.about && !r.originEdit ? (
                <button
                  type="button"
                  className="k-kname k-clip"
                  aria-expanded={r === opened}
                  onClick={() => setAbout((k) => (k === r.key ? null : r.key))}
                >
                  <Name r={r} />
                </button>
              ) : (
                <span className="k-kname k-clip">
                  <Name r={r} />
                </span>
              )}
              <span className="k-bar">
                <i style={{ width: r.w, background: r.c }} />
                {r.mark && <span className="k-mark" style={{ left: r.mark }} />}
                {r.marks?.map((x) => (
                  <span key={x} className="k-mark" style={{ left: x }} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="k-knums">
          {rows.map((r) =>
            r.edit ? (
              <span key={r.key} className="k-num b3">
                <MeasureNumber {...r.edit} shown={r.v} tap />
              </span>
            ) : (
              <span key={r.key} className="k-num b3">
                {r.v}
              </span>
            ),
          )}
        </div>
      </div>
      {/* the tapped kind's text under its section, across it; the text names it (no title) */}
      {opened?.about && (
        <AboutTile
          of={opened.about}
          tone={opened.c}
          shut={{ run: () => setAbout(null), keep: rowBefore() }}
        />
      )}
    </>
  );
}

/** A macro's kinds and where it came from (his §174): two sections of side columns. */
export function MacroColumns({
  m,
  save,
}: {
  m: ReturnType<typeof nutrientsL1>["macros"][number];
  save?: Save;
}) {
  // a food's box lit by a prep that moves starch: its share held to type (Q-338 (a))
  const share = usePartLight()?.factors?.share;
  // typed here: the kinds with no number too, after the known, «—» until they have one (FD-06)
  const empty = save
    ? KINDS[m.key].filter(([k]) => k !== "none" && !m.kinds.some((x) => x.key === k))
    : [];
  return (
    <div className="k-stack k-kcolumns">
      <SideColumns
        side={KINDS_SIDE[m.key] ?? ""}
        rows={[
          ...m.kinds,
          ...empty.map(([key, name]) => ({
            ...{ key, name, w: "0%", fill: m.color },
            // said to be 0, it is known
            ...(m.zeros?.includes(key) ? { raw: 0, v: "0" } : { raw: NaN, v: "—" }),
            ...{ origin: undefined, marks: [] },
          })),
        ].map((k) => ({
          key: k.name,
          name: k.name,
          w: k.w,
          c: k.fill,
          v: k.v,
          origin: k.origin,
          originEdit:
            m.key === "fiber" && k.key === "resistant" && share?.save
              ? {
                  value: share.kept,
                  label: k.name + ": % dell'amido",
                  own: share.own,
                  save: share.save,
                }
              : null,
          icon: k.key !== "none" ? m.key + ":" + k.key : undefined,
          about: k.key !== "none" ? "nutrient:" + m.key + "_" + k.key : undefined,
          marks: k.marks,
          edit:
            save && k.key !== "none"
              ? {
                  value: k.raw,
                  label: k.name,
                  save: (n: number) => save("kind:" + m.key + ":" + k.key, n),
                }
              : null,
        }))}
      />
      <SideColumns
        side={WORDS.fromWhere}
        rows={m.sources.map((x, n) => ({
          key: x.name + ":" + n,
          name: x.name,
          w: x.w,
          c: m.color,
          v: x.g,
          dim: !!x.dim,
        }))}
      />
    </div>
  );
}

/**
 * The kcal track (VIS-50, VIS-52; W-14): eaten as a ramp through its zones, planned hatched, the
 * spend's band, mark and bracket, the target's mark, the zones ruler. One piece for the day's
 * card and for a meal's band (PAT-108).
 */
/** The kcal picked (his §178): where they come from, by macro and by ingredient, in kcal. */
export function EnergyColumns({ e }: { e: NonNullable<ReturnType<typeof energyL1>> }) {
  return (
    <div className="k-stack k-kcolumns">
      <SideColumns side={WORDS.byMacro} rows={e.byMacro} />
      <SideColumns side={WORDS.fromWhere} rows={e.byFood} />
    </div>
  );
}
