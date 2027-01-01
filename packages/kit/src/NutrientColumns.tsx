"use client";
/**
 * The «Nutrienti» half's columns of a box (his §172–§174): a macro's kinds and sources, the
 * micros, the energy's pieces — moved out of `Nutrients.tsx` unchanged (its size, W-40).
 */
import { usePartLight } from "./part-light";
import { Fragment, useState } from "react";
import { useGrown } from "./grown";
import { sourceWord, type NumberSource, type SourceFor } from "./number-source";
import { Glyph } from "./Glyph";
import type { Inside } from "./inside-late";
import { MoreKey } from "./List";
import { listWindow } from "./list";
import { MeasureNumber } from "./MeasureNumber";
import { KINDS, nutrientsL1, SOURCES_SHOWN } from "./nutrient-rows";
import { energyL1 } from "./energy-rows";
import { WORDS } from "./words";
/**
 * Each macro's kinds named on the band's side (his §174, Claude's pick): what its kinds tell, in a
 * word as long as one row is high, since a macro with one kind known has one row (W-273 (8)).
 */
const KINDS_SIDE: Record<string, string> = {
  protein: "qualità",
  carbs: "tipo",
  fat: "tipo",
  fiber: "tipo",
};

type ColumnRow = {
  key: string;
  name: string;
  w: string;
  c: string;
  v: string;
  dim?: boolean;
  /** A judged kind's good zone, its edges as ticks (a floor, a cap, or both). */
  marks?: string[];
  /** The kind those ticks are of: what the tap says of them (PAT-115). */
  kind?: Parameters<Inside["kindSaid"]>[0];
  /** Its icon (a macro's kind, W-53 (3)): `icons.json` nutrients «macro:kind». */
  icon?: string | undefined;
  /** Its «cos'è» key (`<family>:<key>`): a tap on the row grows it, the text inside (PAT-13). */
  about?: string | undefined;
  /** Where its number comes from, small after its name (his §224). */
  origin?: string | undefined;
  /** The same, changed there when the number is the thing's own (MOD-12). */
  from?: NumberSource | undefined;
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
function Name({ r, on = false }: { r: ColumnRow; on?: boolean }) {
  // grown, the marked choice says it (rule 03)
  const from = on && r.from?.choose ? sourceWord(r.from) : (r.from?.word ?? r.origin);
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
        from && <span className="k-korigin"> · {from}</span>
      )}
    </>
  );
}

/**
 * One section of a band in three vertical tiles (his §174, §176): its label turned on its side,
 * the rows (name and bar), the numbers (read only). A macro's kinds, «da dove», a micros' group.
 * A row whose name says what it is grows itself when tapped (PAT-13), as a micro's does.
 */
function SideColumns({ side, rows }: { side: string; rows: ColumnRow[] }) {
  const grown = useGrown();
  const inside = grown.inside;
  if (rows.length === 0) return null;
  const open = rows.some((r) => r.key === grown.key && r.about && !r.originEdit);
  return (
    <div className="k-kcols" role="group" aria-label={side}>
      <span
        className="k-kside"
        style={{ gridRow: "1 / span " + (rows.length + (open ? 1 : 0)) }}
      >
        <span>{side}</span>
      </span>
      {rows.map((r) => {
        // a note held to type: the name is plain while it is (no field in a button)
        const says = r.originEdit ? undefined : r.about;
        const on = !!says && grown.key === r.key;
        const said = on && inside && r.kind ? inside.kindSaid(r.kind) : null;
        return (
          <Fragment key={r.key}>
            <div
              className={"k-krow" + (on ? " k-grown" : "")}
              {...(says ? grown.tile(r.key) : {})}
            >
              <div className="k-kcells">
                <div className={"k-kcell" + (r.dim ? " dim" : "")}>
                  {/* a kind's whole cell is the tap for its «cos'è» (Q-304 (a), as a micro's line) */}
                  {says ? (
                    <button
                      type="button"
                      className="k-kname k-clip"
                      aria-expanded={on}
                      onClick={() => grown.toggle(r.key)}
                    >
                      <Name r={r} on={on} />
                    </button>
                  ) : (
                    <span className="k-kname k-clip">
                      <Name r={r} />
                    </span>
                  )}
                  <span className="k-bar">
                    <i style={{ width: r.w, background: r.c }} />
                    {r.marks?.map((x) => (
                      <span key={x} className="k-mark" style={{ left: x }} />
                    ))}
                  </span>
                </div>
              </div>
              <div className="k-knums">
                <span className="k-num b3">
                  {r.edit ? <MeasureNumber {...r.edit} shown={r.v} tap /> : r.v}
                </span>
              </div>
            </div>
            {on && inside && (
              <inside.GrownPart grown={grown} label={r.name}>
                {said && <inside.InfoTile {...said} explain={{ open: true }} />}
                <inside.AboutTiles of={says} />
                <inside.SourceTiles from={r.from} headSays onShut={grown.shut} />
              </inside.GrownPart>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/** «Da dove»: the first foods, the rest on the «+N» under them (W-207, PAT-40). */
function FromWhere({ rows }: { rows: ColumnRow[] }) {
  const [whole, setWhole] = useState(false);
  const { shown, rest: n } = listWindow(rows.length, 0, whole ? Infinity : SOURCES_SHOWN);
  return (
    <>
      <SideColumns side={WORDS.fromWhere} rows={rows.slice(0, shown)} />
      {n > 0 && (
        <MoreKey
          n={n}
          label={WORDS.showNext(n, n)}
          press={{ onClick: () => setWhole(true) }}
        />
      )}
    </>
  );
}

/** A macro's kinds and where it came from (his §174): two sections of side columns. */
export function MacroColumns({
  m,
  save,
  source,
}: {
  source?: SourceFor;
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
          from: source?.("kind:" + m.key + ":" + k.key),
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
          kind: k,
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
      <FromWhere
        // another macro's starts from its first foods
        key={"from:" + m.key}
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
