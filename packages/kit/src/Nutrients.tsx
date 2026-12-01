"use client";
/**
 * Nutrients, level L1 (kit.md §4): the boards' markup, drawn from
 * `nutrientsL1` (nutrient-rows.ts). A macro row opens on the box's transition into its kinds,
 * where it came from and its notes. `NutrientsL0`: a meal box's four thin bars.
 * L2 (a meal's window, `data.foods`): the foods as chips; one tapped is
 * highlighted in every bar and in «da dove», each kind says where it came from.
 * Pass plain data (server pages may render it).
 */
import { NumUnit } from "./NumUnit";
import { useState, type CSSProperties } from "react";
import { MisuraCell, MisuraNumber } from "./MisuraNumber";
import { Glyph } from "./Glyph";
import { Verdict } from "./Verdict";
import { FitLine } from "./FitLine";
import {
  HEAT_WORDS,
  NAME,
  nutrientsL0,
  nutrientsL1,
  type NutrientsData,
} from "./nutrient-rows";
import { energyL1 } from "./energy-rows";
import { Condensed } from "./Condensed";
import { Fascia } from "./Fascia";
import { WORDS } from "./words";

/**
 * `part`: «main» the kcal, the foods and the four macros; «rest» the limits and the vitamins
 * and minerals (a day that keeps them behind a door, VIS-40); «all» by default.
 */
export function Nutrients({
  data,
  part = "all",
  lit,
  chips = true,
  onTap,
  inline = false,
  by = "foods",
  focus,
  picked,
  onPick,
  edit,
  cells,
  openFirst,
}: {
  data: NutrientsData;
  part?: "all" | "main" | "rest";
  /** The part lit by its place, the rest dimmed (a meal in its day, §143); overrides a tap. */
  lit?: string | null;
  /** false: no row of parts to tap (the meal box lights its part itself). */
  chips?: boolean;
  /** A tap on the bars goes to the next level (drill down · roll up, VIS-70; §143). */
  onTap?: () => void;
  /** The four macros side by side on one row, each its icon, number and track (his §145). */
  inline?: boolean;
  /** The bars split by «foods» or by «kinds» of nutrient (VIS-106, his §169–§170). */
  by?: "foods" | "kinds";
  /** Only this macro's kinds and sources (a box's «Nutrienti» band, his §172). */
  focus?: string | null;
  /** Inline: the macro cell picked (its kinds shown below), and a tap on a cell picks it. */
  picked?: string | null;
  onPick?: (key: string) => void;
  /**
   * Inline, beside the voto (his §189, §191): the cells lit (the rest dimmed; null: all) and the
   * cells that take a whole row each, in order, under one another. Without it the picked cell is
   * the one wide.
   */
  cells?: { lit: string[] | null; wide: string[] };
  /** A row open from the start («micro»: the box's «Micro» band shows them at once, §174). */
  openFirst?: string;
  /**
   * Inline, the misure he edits (a cibo's, a marca's per 100; his §197): the picked cell's number
   * becomes a field, leaving it saves (PAT-13). Keyed as the cells («kcal», a macro's key).
   */
  edit?: { save: (key: string, value: number) => Promise<string | null> };
}) {
  const main = part !== "rest";
  const rest = part !== "main";
  const [open, setOpen] = useState<string | null>(openFirst ?? null);
  const [sel, setSel] = useState<string | null>(null);
  const { kcal, foods, macros, limits, micros } = nutrientsL1(
    data,
    lit !== undefined ? lit : sel,
    by,
  );
  const means = limits.some((l) => l.strip?.mean);
  // each cell's number, edited where it is on a long press (his §197, §241 (e)), when the caller lets him
  const editor = (k: string, v: number | undefined, name: string) =>
    edit && v !== undefined
      ? { value: v, label: name, save: (n: number) => edit.save(k, n) }
      : null;
  const energy = inline || focus === KCAL ? energyL1(data, by, lit ?? null) : null;
  // The wide cells (his §191): each on its own row, first, in order; the rest share one row,
  // the kcal a little wider so its number never wraps (§187). The picked one is in its colour,
  // the others wide because of a picked criterion in a neutral light.
  // the kcal first, a thin whole row holding its parts, as the voto's total (W-40 zone 4)
  const wide = [
    ...(inline && onPick && energy ? [KCAL] : []),
    ...(cells?.wide ?? (picked ? [picked] : [])).filter((k) => k !== KCAL),
  ];
  // zuccheri under carboidrati, saturi under grassi («/», W-40 zone 4); sale a cell of its own
  const under: Record<string, (typeof limits)[number] | undefined> = {
    carbs: limits.find((l) => l.key === "sugars"),
    fat: limits.find((l) => l.key === "sat"),
  };
  const salt = limits.find((l) => l.key === "salt");
  // the «—» says «not judged» beside judged tiles; where nothing is judged it says nothing (Q-192)
  const judged = !!energy?.level || macros.some((m) => m.level);
  const mark = (level: Parameters<typeof Verdict>[0]["level"]) =>
    judged ? <Verdict level={level} /> : null;
  // by kinds («Nutrienti» picked, his 1 Dec): the kcal line is the macros' own pieces — each
  // macro its share of the kcal, cut as its tile cuts it, in its colours; by foods, the foods'
  const kcalSegs =
    by === "kinds" && energy
      ? macros.flatMap((m) => {
          const share = parseFloat(energy.byMacro.find((x) => x.key === m.key)?.w ?? "0");
          const sum = m.segs.reduce((a, s) => a + parseFloat(s.w), 0);
          return sum > 0 && share > 0
            ? m.segs.map((s) => ({
                w: ((parseFloat(s.w) / sum) * share).toFixed(2) + "%",
                bg: s.bg,
              }))
            : [];
        })
      : (energy?.segs ?? []);
  const keys = [
    ...(onPick && energy ? [KCAL] : []),
    ...macros.map((m) => m.key as string),
    ...(onPick && micros ? [MICRO] : []),
  ];
  const restCols = keys
    .filter((k) => !wide.includes(k))
    .map((k) => (k === KCAL ? "minmax(0, 1.3fr)" : "minmax(0, 1fr)"))
    .join(" ");
  const state = (k: string) =>
    (picked === k ? " picked" : "") +
    (wide.includes(k) ? " wide" : "") +
    (cells?.lit && !cells.lit.includes(k) && picked !== k ? " dim" : "");
  const place = (k: string): CSSProperties =>
    wide.includes(k) ? { order: wide.indexOf(k) - 10 } : {};
  return (
    <div className="k-stack g3">
      {main && kcal && !inline && focus === undefined && (
        <div className="k-stack">
          <span className="k-line base between">
            <span className="k-line base">
              <Glyph of={{ nutrient: "kcal" }} size="m" />
              <span className="k-num d2">{kcal.v}</span>
              {kcal.withPlan && (
                <span className="k-num d2 k-plan">→ {kcal.withPlan}</span>
              )}
              {kcal.t && <span className="k-meta k-nowrap">/ {kcal.t}</span>}
            </span>
          </span>
          <KcalTrack kcal={kcal} />
        </div>
      )}
      {main && chips && foods.length > 1 && (
        <div
          className="k-chips"
          aria-label="Ingredienti: tocca per evidenziarne il contributo"
        >
          {foods.map((f, n) => (
            <button
              // The same food can come twice (a role's meals together): the key keeps its place.
              key={f.key + ":" + n}
              type="button"
              className="k-chip k-nfood"
              aria-pressed={f.pressed}
              onClick={() => setSel(f.pressed ? null : f.key)}
            >
              <span className="k-sw" style={{ opacity: f.tone }} />
              <span className="k-clip">{f.name}</span>
              <span className="k-meta">{f.amount}</span>
            </button>
          ))}
        </div>
      )}
      {focus !== undefined &&
        (() => {
          if (focus === MICRO)
            return micros ? (
              <MicroColumns micros={micros} limits={limits} save={edit?.save} />
            ) : null;
          if (focus === KCAL) return energy ? <EnergyColumns e={energy} /> : null;
          const m = macros.find((x) => x.key === focus);
          return m ? <MacroColumns m={m} save={edit?.save} /> : null;
        })()}
      {main && inline && (
        <div
          className={"k-ninline" + (onPick ? " rows" : "")}
          // in a box's rows (onPick) the columns are the box's three; else the rest share one row
          {...(wide.length > 0 && !onPick
            ? { style: { gridTemplateColumns: restCols } }
            : {})}
        >
          {/* the kcal first, a cell like the macros' (his §178): picked, where they come from */}
          {onPick && energy && (
            <MisuraCell
              className={"k-mcell kcal" + state(KCAL)}
              style={place(KCAL)}
              pressed={picked === KCAL}
              aria={energy.aria}
              onClick={() => onPick(KCAL)}
              editor={editor(KCAL, data.kcal?.v, WORDS.energy)}
              glyph={<Glyph of={{ nutrient: "kcal" }} size="s" />}
              num={<NumUnit v={energy.short} className="b3" />}
              verdict={mark(energy.level)}
            >
              <More word={energy.level ? HEAT_WORDS[energy.level] : null} />
              <span className="k-track" aria-hidden="true">
                {kcalSegs.map((x, i) => (
                  <span
                    key={i}
                    className="k-seg"
                    style={{ width: x.w, background: x.bg }}
                  />
                ))}
              </span>
            </MisuraCell>
          )}
          {macros.map((m) => (
            <MisuraCell
              key={m.key}
              className={"k-mcell" + state(m.key)}
              style={{ "--mc": m.color, ...place(m.key) } as CSSProperties}
              {...(onPick
                ? { onClick: () => onPick(m.key), pressed: picked === m.key }
                : onTap
                  ? { onClick: onTap }
                  : {})}
              aria={m.aria}
              editor={editor(
                m.key,
                data.macros.find((x) => x.key === m.key)?.v,
                NAME[m.key],
              )}
              glyph={<Glyph of={{ nutrient: m.key }} size="s" />}
              num={
                <>
                  <NumUnit v={m.short} className="b3" />
                  {inline && under[m.key] && (
                    <span className="k-meta k-nowrap">
                      / <NumUnit v={under[m.key]!.v + " g"} className="b4" />
                    </span>
                  )}
                </>
              }
              verdict={mark(m.level)}
            >
              <More
                word={m.level ? HEAT_WORDS[m.level] : null}
                share={energy?.byMacro.find((x) => x.key === m.key)?.w}
              />
              <MacroTrack m={m} full />
            </MisuraCell>
          ))}
          {/* the fifth cell: vitamins and minerals, picked like a macro (his §173–§174) */}
          {onPick && micros && (
            <button
              type="button"
              className={"k-mcell micro" + state(MICRO)}
              style={place(MICRO)}
              aria-pressed={picked === MICRO}
              aria-label={WORDS.micro + ": " + micros.summary}
              onClick={() => onPick(MICRO)}
            >
              <FitLine className="k-line g1">
                <Glyph of={{ nutrient: "micro" }} size="s" />
                {/* «1/12 coperti»: never a number without its word (VIS-11, Q-192) */}
                {coverage(micros.summary) && (
                  <NumUnit v={coverage(micros.summary) + " coperti"} className="b3" />
                )}
                {mark(null)}
              </FitLine>

              <span className="k-track" aria-hidden="true">
                <span
                  className="k-seg micro"
                  style={{ width: coveredPct(micros.summary) }}
                />
              </span>
            </button>
          )}
          {/* the sixth cell: sale, a limit, in the row with the macros (W-40 zone 4) */}
          {onPick && salt && (
            <div
              className={"k-mcell salt" + state("salt")}
              style={place("salt")}
              aria-label={salt.aria}
            >
              <FitLine className="k-line g1">
                <Glyph of={{ nutrient: "salt" }} size="s" />
                <NumUnit v={salt.v + " g"} className="b3" />
                {mark(null)}
              </FitLine>
              <span className="k-track" aria-hidden="true">
                <span
                  className="k-seg"
                  style={{ width: salt.w, background: salt.color }}
                />
              </span>
            </div>
          )}
        </div>
      )}
      {(main && !inline && focus === undefined ? macros : []).map((m) => {
        const isOpen = open === m.key;
        const more = m.kinds.length + m.sources.length + m.extras.length > 0;
        return (
          <div key={m.key} className="k-nrow">
            <button
              type="button"
              className="k-mrow"
              onClick={
                onTap ? onTap : more ? () => setOpen(isOpen ? null : m.key) : undefined
              }
              aria-expanded={!onTap && more ? isOpen : undefined}
            >
              <FitLine className="k-line between">
                <span className="k-line">
                  <span className="k-micon">
                    <Glyph of={{ nutrient: m.key }} size="m" />
                  </span>
                  <span className="k-label">{m.name}</span>
                </span>
                <span className="k-num b2">
                  {m.value}
                  {m.withPlan && <span className="k-plan"> → {m.withPlan}</span>}
                  {m.target && <span className="k-meta"> / {m.target}</span>}
                  {/* Its verdict's chevrons, as in a meal's row (his §146: «aggiungerei lo stesso le
                      freccette»); none where nothing judges it. */}
                  {m.level && (
                    <>
                      {" "}
                      <Verdict level={m.level} />
                    </>
                  )}
                </span>
              </FitLine>
              <MacroTrack m={m} label />
            </button>
            {more && (
              <div className={"k-reveal" + (isOpen ? " on" : "")}>
                <div>
                  <MacroKinds m={m} />
                </div>
              </div>
            )}
          </div>
        );
      })}
      {rest && focus === undefined && limits.length > 0 && (
        <div className="k-grid k-nlims" style={{ "--cols": 3 } as CSSProperties}>
          {limits.map((l) => (
            <span key={l.key} className="k-stack g1" role="img" aria-label={l.aria}>
              {/* Named as the macros are (the developer, 2026-10-25), the numbers under. */}
              <span className="k-line g1">
                <Glyph of={{ nutrient: l.key }} size="xs" />
                <span className="k-label k-nlim">{l.name}</span>
              </span>
              <span className="k-line g1">
                <span className="k-num b2">{l.v}</span>
                {l.withPlan && <span className="k-num b2 k-plan">→ {l.withPlan}</span>}
                <span className="k-help">/ {l.t}</span>
              </span>
              <span className={"k-bar" + (l.strip ? " zoned" : "")}>
                <i style={{ width: l.w, background: l.color }} />
                {l.pw && <i className="p" style={{ left: l.w, width: l.pw }} />}
                {l.strip && <Fascia strip={l.strip} />}
                {l.strip?.mean && <b style={{ left: l.strip.mean }} />}
              </span>
            </span>
          ))}
        </div>
      )}
      {rest && focus === undefined && means && (
        <span className="k-help k-heatkey" aria-hidden="true">
          <b /> media della settimana
        </span>
      )}
      {rest && focus === undefined && micros && (
        <div className="k-nrow">
          <button
            type="button"
            className="k-mrow"
            onClick={() => setOpen(open === "micro" ? null : "micro")}
            aria-expanded={open === "micro"}
          >
            <span className="k-line between">
              <span className="k-line">
                <span className="k-micon">
                  <Glyph of={{ nutrient: "micro" }} size="m" />
                </span>
                <span className="k-label">Vitamine e minerali</span>
              </span>
              <span className="k-meta">{micros.summary}</span>
            </span>
          </button>
          <div className={"k-reveal" + (open === "micro" ? " on" : "")}>
            <div>
              <div className="k-kinds g3 flat">
                {micros.groups.map((g) => {
                  // A micro is a macro's row (VIS-50/52, his 19 Nov «gli stessi criteri delle
                  // macro»): its name and amount / target, the full-width bar in its colour, the
                  // target's tick, the zones ruler with its amounts, the tip in its zone's colour.
                  const row = (i: (typeof g.items)[number]) => (
                    <div
                      key={i.name}
                      className="k-mrow k-mmicro"
                      role="img"
                      aria-label={i.aria}
                    >
                      <span className="k-line between">
                        <span className="k-label">{i.name}</span>
                        <span className="k-num b2">
                          {i.amount}
                          {i.target && <span className="k-meta"> / {i.target}</span>}
                        </span>
                      </span>
                      <span className={"k-track" + (i.strip ? " zoned" : "")}>
                        <span
                          className="k-seg"
                          style={{ width: i.w, background: i.color }}
                        />
                        {i.mark && <span className="k-mark" style={{ left: i.mark }} />}
                        {i.strip && <Fascia strip={i.strip} />}
                      </span>
                    </div>
                  );
                  const fine = g.items.filter((i) => i.ok);
                  return (
                    <div key={g.name} className="k-stack">
                      <span className="k-cap">{g.name}</span>
                      {/* rows for what is not fine; the fine ones on one line (PAT-40, his 19 Nov) */}
                      {g.items.filter((i) => !i.ok).map(row)}
                      {fine.length > 0 && (
                        <Condensed
                          label={WORDS.fine}
                          remember={"micro.ok." + g.name}
                          names={fine.map((i) => (
                            <>
                              <span
                                className="k-cid"
                                style={{ background: i.color }}
                                aria-hidden="true"
                              />{" "}
                              {i.name}
                            </>
                          ))}
                        >
                          <div className="k-stack">{fine.map(row)}</div>
                        </Condensed>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Level L0: a meal box's four thin bars, its kinds shaded (the boards' `k-l0`). */
export function NutrientsL0({ data }: { data: NutrientsData }) {
  return (
    <div className="k-l0">
      {nutrientsL0(data).map((m) => (
        <span key={m.key} className="r" role="img" aria-label={m.aria}>
          <Glyph of={{ nutrient: m.key }} size="xs" />
          <span className="k-track">
            {m.segs.map((s, i) => (
              <span key={i} className="k-seg" style={{ width: s.w, background: s.bg }} />
            ))}
          </span>
          <span className="k-num b3 k-right">{m.value}</span>
        </span>
      ))}
    </div>
  );
}

/** A macro's track: its segments (lit or dimmed), its target mark, its zones ruler (VIS-50, VIS-52). */
function MacroTrack({
  m,
  label = false,
  full = false,
}: {
  m: ReturnType<typeof nutrientsL1>["macros"][number];
  /** Its own label for a screen reader; else the cell around it says it. */
  label?: boolean;
  /** Always full: only the proportions of its parts, no target mark, no ruler (his §146). */
  full?: boolean;
}) {
  const sum = m.segs.reduce((a, s) => a + parseFloat(s.w), 0);
  const w = (x: string) =>
    full && sum > 0 ? ((parseFloat(x) / sum) * 100).toFixed(1) + "%" : x;
  return (
    <span
      className={"k-track" + (m.strip && !full ? " zoned" : "")}
      {...(label ? { role: "img", "aria-label": m.aria } : { "aria-hidden": true })}
    >
      {m.segs.map((s, i) => (
        <span
          key={i}
          className={"k-seg" + (s.planned ? " planned" : "")}
          style={{
            width: w(s.w),
            background: s.bg,
            opacity: s.planned ? 0.5 : s.dim ? 0.25 : 1,
          }}
        />
      ))}
      {!full && m.mark && <span className="k-mark" style={{ left: m.mark }} />}
      {!full && m.strip && <Fascia strip={m.strip} />}
    </span>
  );
}

/** The key of the kcal's cell among the macros' (his §178). */
export const KCAL = "kcal";
/** The key of the vitamins-and-minerals cell among the macros' (his §174). */
export const MICRO = "micro";
/** «6 su 11 coperti» → «6/11»; the share covered as a width. */
const coverage = (summary: string) =>
  /(\d+)\s*su\s*(\d+)/.exec(summary)?.slice(1, 3).join("/") ?? "";
const coveredPct = (summary: string) => {
  const m = /(\d+)\s*su\s*(\d+)/.exec(summary);
  return m && Number(m[2]) > 0
    ? ((Number(m[1]) / Number(m[2])) * 100).toFixed(1) + "%"
    : "0%";
};

/** A macro's kinds, where it came from and its notes — its row open, or the box's «Nutrienti» band. */
function MacroKinds({ m }: { m: ReturnType<typeof nutrientsL1>["macros"][number] }) {
  return (
    <div className="k-kinds">
      {m.kinds.map((k) => (
        <div key={k.name} className="k-stack g0">
          <div className="k-krow">
            <span className="k-body">
              <span className="k-sw" style={{ background: k.c }} />
              {k.name}
            </span>
            <span className={"k-bar" + (k.strip ? " zoned" : "")}>
              <i style={{ width: k.w, background: k.fill }} />
              {k.strip && <Fascia strip={k.strip} />}
            </span>
            <span className="k-num b3 k-right">{k.v}</span>
          </div>
          {k.from && <span className="k-help k-nfrom">{k.from}</span>}
        </div>
      ))}
      {m.sources.length > 0 && (
        <>
          <span className="k-cap">da dove</span>
          {m.sources.map((s, n) => (
            <div
              key={s.name + ":" + n}
              className="k-src"
              style={{ opacity: s.faint ? 0.6 : s.dim ? 0.3 : 1 }}
            >
              <span className="k-body k-clip">{s.name}</span>
              <span className="k-bar">
                <i style={{ width: s.w, background: m.color }} />
              </span>
              <span className="k-num b3 k-right">{s.g}</span>
            </div>
          ))}
        </>
      )}
      {m.extras.length > 0 && (
        <div className="k-chips">
          {m.extras.map((x) => (
            <span key={x.t} className="k-pill" style={{ color: x.c, borderColor: x.c }}>
              {x.t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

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
  /** Where its number comes from, small after its name (his §224). */
  origin?: string | undefined;
  /** Its number changed where it is (a cibo's, his §224). */
  edit?: {
    value: number;
    label: string;
    save: (n: number) => Promise<string | null>;
  } | null;
};
/** The focus views' save, keyed «kind:<macro>:<kind>» or «micro:<field>» (the caller maps). */
type Save = ((key: string, value: number) => Promise<string | null>) | undefined;

/**
 * One section of a band in three vertical tiles (his §174, §176): its label turned on its side,
 * the rows (name and bar), the numbers (read only). A macro's kinds, «da dove», a micros' group.
 */
function SideColumns({ side, rows }: { side: string; rows: ColumnRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="k-kcols" role="group" aria-label={side}>
      <span className="k-kside">
        <span>{side}</span>
      </span>
      <div className="k-kcells">
        {rows.map((r) => (
          <div key={r.key} className={"k-kcell" + (r.dim ? " dim" : "")}>
            <span className="k-kname k-clip">
              {r.name}
              {r.origin && <span className="k-korigin"> · {r.origin}</span>}
            </span>
            <span className="k-bar">
              <i style={{ width: r.w, background: r.c }} />
              {r.mark && <span className="k-mark" style={{ left: r.mark }} />}
            </span>
          </div>
        ))}
      </div>
      <div className="k-knums">
        {rows.map((r) =>
          r.edit ? (
            <span key={r.key} className="k-num b3">
              <MisuraNumber {...r.edit} shown={r.v} />
            </span>
          ) : (
            <span key={r.key} className="k-num b3">
              {r.v}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

/** A macro's kinds and where it came from (his §174): two sections of side columns. */
function MacroColumns({
  m,
  save,
}: {
  m: ReturnType<typeof nutrientsL1>["macros"][number];
  save?: Save;
}) {
  return (
    <div className="k-stack k-kcolumns">
      <SideColumns
        side={KINDS_SIDE[m.key] ?? ""}
        rows={m.kinds.map((k) => ({
          key: k.name,
          name: k.name,
          w: k.w,
          c: k.fill,
          v: k.v,
          origin: k.origin,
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
 * The vitamins and minerals as the macros' kinds are (his §176: «coerente con quel che abbiamo
 * fatto»): a section per group, its name on the side; no header line — the «Micro» cell says it.
 */
function MicroColumns({
  micros,
  limits = [],
  save,
}: {
  save?: Save;
  micros: NonNullable<ReturnType<typeof nutrientsL1>["micros"]>;
  /** The limits first, as their own section (his §183: «i limiti? sono nei micro?»). */
  limits?: ReturnType<typeof nutrientsL1>["limits"];
}) {
  return (
    <div className="k-stack k-kcolumns">
      <SideColumns
        side={WORDS.limits}
        rows={limits.map((l) => ({
          key: l.key,
          name: l.name,
          w: l.w,
          c: l.color,
          v: l.v + " / " + l.t,
        }))}
      />
      {micros.groups.map((g) => (
        <SideColumns
          key={g.name}
          side={g.name.toLowerCase()}
          rows={g.items.map((i) => ({
            key: i.name,
            name: i.name,
            w: i.w,
            c: i.color,
            v: i.v,
            mark: i.mark,
            origin: i.origin,
            edit:
              save && i.key
                ? {
                    value: i.raw,
                    label: i.name,
                    save: (n: number) => save("micro:" + i.key, n),
                  }
                : null,
          }))}
        />
      ))}
    </div>
  );
}

/**
 * The kcal track (VIS-50, VIS-52; W-14): eaten as a ramp through its zones, planned hatched, the
 * spend's band, mark and bracket, the target's mark, the zones ruler. One piece for the day's
 * card and for a pasto's band (PAT-108).
 */
function KcalTrack({
  kcal,
}: {
  kcal: NonNullable<ReturnType<typeof nutrientsL1>["kcal"]>;
}) {
  if (!kcal.bar) return null;
  return (
    <span
      className={"k-track" + (kcal.strip ? " zoned" : "") + (kcal.spend ? " spent" : "")}
      role="img"
      aria-label={kcal.aria}
    >
      <span
        className="k-seg kcal"
        style={{
          width: kcal.bar.w,
          ...(kcal.ramp
            ? { backgroundImage: kcal.ramp.image, backgroundSize: kcal.ramp.size }
            : {}),
        }}
      />
      <span className="k-seg kcal planned" style={{ width: kcal.bar.pw }} />
      {kcal.spend && (
        <>
          <span
            className="k-spendband"
            style={{ left: kcal.spend.band.left, width: kcal.spend.band.w }}
          />
          <span className="k-spendmark" style={{ left: kcal.spend.at }} />
          {kcal.spend.sofar && (
            <span className="k-sofar" style={{ left: kcal.spend.sofar }} />
          )}
          <span
            className="k-kgap"
            style={{
              left: kcal.spend.gap.left,
              width: kcal.spend.gap.w,
              color: kcal.spend.gap.tone,
            }}
          />
          <span
            className="k-gapn"
            style={{ left: kcal.spend.gap.mid, color: kcal.spend.gap.tone }}
          >
            {kcal.spend.gap.text}
          </span>
        </>
      )}
      {kcal.mark && <span className="k-mark" style={{ left: kcal.mark }} />}
      {kcal.strip && <Fascia strip={kcal.strip} />}
    </span>
  );
}

/** The kcal picked (his §178): where they come from, by macro and by ingredient, in kcal. */
function EnergyColumns({ e }: { e: NonNullable<ReturnType<typeof energyL1>> }) {
  return (
    <div className="k-stack k-kcolumns">
      <SideColumns side={WORDS.byMacro} rows={e.byMacro} />
      <SideColumns side={WORDS.fromWhere} rows={e.byFood} />
    </div>
  );
}

/**
 * What a picked cell adds once it takes the whole row (his §184): its name, its verdict's word,
 * its share of the kcal. Hidden in a cell that is not picked (CSS).
 */
function More({ word, share }: { word: string | null; share?: string | undefined }) {
  // no name: the icon says it (his §219: «elimina la scritta "proteine"… dagli altri macro o misure»)
  if (!share && !word) return null;
  return (
    <span className="k-mmore">
      {share && (
        <span className="k-meta">{WORDS.ofKcal(Math.round(parseFloat(share)))}</span>
      )}
      {word && <span className="k-meta">{word}</span>}
    </span>
  );
}
