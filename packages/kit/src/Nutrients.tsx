"use client";
/**
 * Nutrients, level L1 (kit.md §4): the boards' markup, drawn from
 * `nutrientsL1` (nutrient-rows.ts). A macro row opens on the box's transition into its kinds,
 * where it came from and its notes. The four macros at a glance: `MacroRings` — in a box's rows
 * too (W-46 round 7b, his Q-211, Q-213 (a)): the kcal one thin line under the title, the rings,
 * then micro, sugars, saturi and sale 2 by 2.
 * L2 (a meal's window, `data.foods`): the foods as chips; one tapped is
 * highlighted in every bar and in «da dove», each kind says where it came from.
 * Pass plain data (server pages may render it).
 */
import { NumUnit } from "./NumUnit";
import { useState, type CSSProperties } from "react";
import { MoreKey } from "./List";
import { listWindow } from "./list";
import { MeasureCell } from "./MeasureNumber";
import { usePartLight } from "./part-light";
import { MacroRings } from "./MacroRings";
import { Glyph } from "./Glyph";
import { Verdict } from "./Verdict";
import { FitLine } from "./FitLine";
import {
  HEAT_WORDS,
  KCAL_PER_G,
  MACRO_COLOR,
  NAME,
  nutrientsL1,
  SOURCES_SHOWN,
  withMoves,
} from "./nutrient-rows";
import { useGrown } from "./grown";
import { energyL1 } from "./energy-rows";
import { Band } from "./Band";
import { WORDS } from "./words";
import { MicroSky } from "./MicroSky";
import type { SourcedData, SourceFor } from "./number-source";

/**
 * `part`: «main» the kcal, the foods and the four macros; «rest» the limits and the vitamins
 * and minerals (a day that keeps them behind a door, VIS-40); «all» by default.
 */
export function Nutrients({
  data: given,
  part = "all",
  lit,
  chips = true,
  onTap,
  inline = false,
  by = "foods",
  focus,
  picked,
  onPick,
  edit: editGiven,
  partial = false,
  cells,
  openFirst,
  asks = false,
  whole = false,
  source,
}: {
  /** Where each number comes from, by its cell's key: in its open tile, changed there (MOD-12). */
  source?: SourceFor | undefined;
  /** Its numbers are a portion's, not per 100 g (`AboutTile`). */
  whole?: boolean;
  /**
   * A meal whose ingredients are not known: its kcal and macros still missing are drawn dashed and
   * empty, typed where they stand.
   */
  asks?: boolean;
  /** With `from`, where each of its numbers comes from (`withSource`): `source` wins over it. */
  data: SourcedData;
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
   * Inline, beside the score (his §189, §191): the cells lit (the rest dimmed; null: all) and the
   * cells that take a whole row each, in order, under one another. Without it the picked cell is
   * the one wide.
   */
  cells?: { lit: string[] | null; wide: string[] };
  /** A row, or a ring, open from the start («micro»: the box's «Micro» band shows them at once, §174). */
  openFirst?: string;
  /**
   * Inline, the measures he edits (a food's, a brand's per 100; his §197): the picked cell's number
   * becomes a field, leaving it saves (PAT-13). Keyed as the cells («kcal», a macro's key).
   */
  edit?: { save: (key: string, value: number) => Promise<string | null> };
  /** The micros are still read: their tile waits at its own height (W-251). */
  partial?: boolean;
}) {
  // a food's own box lit by a prep that moves grams: its macros as after it (Q-337 (a)); its
  // label's numbers are held unlit only (as the micros' amounts)
  const lit0 = usePartLight()?.factors;
  const moved = lit0?.self && lit0.moves?.length ? lit0 : null;
  const data = moved ? withMoves(given, moved.moves!, moved.movesNote) : given;
  const edit = moved ? undefined : editGiven;
  const from = moved ? undefined : (source ?? given.from);
  // a box's rows (W-46 round 7b): the macros as the rings, the kcal a line over them
  const rings = inline && !!onPick;
  const grown = useGrown(rings ? openFirst : null, focus ?? null);
  const inside = grown.inside;
  // a tap grows the measure where it stands (PAT-13) and picks it: the two stay together, though a
  // tap outside shuts it and leaves it picked, for the half that shows its kinds
  const tap = (k: string) => {
    if ((picked === k) === (grown.key === k)) onPick?.(k);
    grown.toggle(k);
  };
  const partOf = (k: string) =>
    inside && (
      <inside.MeasurePart key={k} {...{ grown, data, k, whole }} from={from?.(k)} />
    );
  const main = part !== "rest";
  const rest = part !== "main";
  const [open, setOpen] = useState<string | null>(openFirst ?? null);
  const [sel, setSel] = useState<string | null>(null);
  const { kcal, foods, macros, limits, micros } = nutrientsL1(
    data,
    lit !== undefined ? lit : sel,
    by,
  );
  // each cell's number, edited where it is on a long press (his §197, §241 (e)), when the caller lets him
  const editor = (k: string, v: number | undefined, name: string) =>
    edit && v !== undefined
      ? {
          value: v,
          label: name,
          // a label's grams are typed to three decimals, its kcal never
          grouped: k === KCAL,
          save: (n: number) => edit.save(k, n),
        }
      : null;
  // a box whose numbers are not his to type: a hold says why (W-251)
  const no = edit || partial ? null : moved ? WORDS.micros.prep : WORDS.summed;
  const energy = inline || focus === KCAL ? energyL1(data, by, lit ?? null) : null;
  // not known, and not the macros' either: its cell stays, dashed and empty (PAT-103)
  const kcalMissing = data.kcal === undefined && (asks || !energy);
  // The wide cells (his §191): each on its own row, first, in order; the rest share one row,
  // the kcal a little wider so its number never wraps (§187). The picked one is in its colour,
  // the others wide because of a picked criterion in a neutral light.
  // the kcal first, a thin whole row holding its parts, as the score's total (W-40 zone 4)
  const wide = [
    ...(inline && onPick && (energy || kcalMissing) ? [KCAL] : []),
    ...(cells?.wide ?? (picked ? [picked] : [])).filter((k) => k !== KCAL),
  ];
  // sugars under carbs, saturi under fat («/», W-40 zone 4); sale a cell of its own
  const under: Record<string, (typeof limits)[number] | undefined> = {
    carbs: limits.find((l) => l.key === "sugars"),
    fat: limits.find((l) => l.key === "sat"),
  };
  const salt = limits.find((l) => l.key === "salt");
  /** A limit's value per 100 as stored, for its field (the rows hold it formatted). */
  const rawLimit = (k: string) => {
    const l = data.limits?.find((x) => x.key === k);
    // not stored: its field opens empty, never at a 0
    return l?.unknown ? NaN : (l?.v ?? 0);
  };
  // the field a limit's number is saved to: the one it draws (W-52 (1)) — sugars named
  // «liberi» are the carbs' free kind, an estimate, never the label's total sugars
  const limitField = (k: string) =>
    k === "sugars" && data.limits?.find((l) => l.key === k)?.name
      ? "kind:carbs:free"
      : (LIMIT_FIELD[k] ?? k);
  // the «—» says «not judged» beside judged tiles; where nothing is judged it says nothing (Q-192)
  const judged = !!energy?.level || macros.some((m) => m.level);
  const mark = (level: Parameters<typeof Verdict>[0]["level"]) =>
    judged && !asks ? <Verdict level={level} /> : null;
  // by kinds («Nutrienti» picked, his 1 Dec): the kcal line is the macros' own pieces — each
  // macro its share of the kcal, cut as its tile cuts it, in its colours; by foods, the foods'
  const allSegs =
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
  // some macros still asked for: the known ones fill their own share, the rest of the bar waits
  const kcalV = data.kcal?.v ?? 0;
  const known = data.macros.reduce((a, m) => a + m.v * (KCAL_PER_G[m.key] ?? 0), 0);
  const waits = asks && kcalV > known && data.macros.some((m) => m.unknown);
  const kcalSegs = waits
    ? allSegs.map((s) => ({
        ...s,
        w: ((parseFloat(s.w) * known) / kcalV).toFixed(2) + "%",
      }))
    : allSegs;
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
  // the kcal first, a cell like the macros' (his §178): picked, where they come from
  const kcalCell = onPick && (energy || asks || kcalMissing) && (
    <MeasureCell
      className={
        "k-mcell kcal" +
        state(KCAL) +
        (asks ? " asks" : "") +
        (kcalMissing ? " k-missing" : "")
      }
      field={KCAL}
      style={place(KCAL)}
      pressed={picked === KCAL}
      expanded={rings ? grown.key === KCAL : undefined}
      aria={
        kcalMissing
          ? WORDS.energy + ": non noto"
          : (energy?.aria ?? WORDS.energy + ": 0 kcal")
      }
      onClick={() => (rings ? tap : onPick)(KCAL)}
      tap={asks && kcalMissing}
      editor={editor(KCAL, kcalMissing ? NaN : data.kcal?.v, WORDS.energy)}
      no={no}
      glyph={<Glyph of={{ nutrient: "kcal" }} size="s" />}
      num={
        <NumUnit
          v={kcalMissing ? (asks ? "+ kcal" : "—") : (energy?.short ?? "0 kcal")}
          className="b3"
        />
      }
      verdict={energy && !kcalMissing ? mark(energy.level) : null}
    >
      <More word={energy?.level ? HEAT_WORDS[energy.level] : null} />
      <span className="k-track" aria-hidden="true">
        {kcalSegs.map((x, i) => (
          <span key={i} className="k-seg" style={{ width: x.w, background: x.bg }} />
        ))}
      </span>
    </MeasureCell>
  );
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
          // a food's micros: its share of the day's need, tapped its label (Q-236 (a))
          if (focus === MICRO)
            return (
              <MicroSky
                micros={data.micros}
                limits={data.limits}
                reading="food"
                save={edit?.save}
                foods={data.foods}
                waiting={partial}
                whole={whole}
                {...(from ? { source: from } : {})}
              />
            );
          // only a tap picks the others: their pieces come late (W-237)
          if (!focus || !inside) return null;
          const { EnergyColumns, MacroColumns, MeasureAbout } = inside;
          const said = { of: "nutrient:" + focus, whole, from: from?.(focus) };
          // the picked measure says what it is first (Q-304 (a)), as the score's picked criterion
          if (focus === KCAL)
            return energy ? (
              <EnergyColumns e={energy} />
            ) : kcalMissing ? (
              <MeasureAbout {...said} title={WORDS.kcal} />
            ) : null;
          const m = macros.find((x) => x.key === focus);
          // what it is, is under its ring (W-273): here only when nothing else is known
          return !m ? null : edit || m.kinds.length + m.sources.length > 0 ? (
            <MacroColumns m={m} save={edit?.save} {...(from ? { source: from } : {})} />
          ) : (
            <MeasureAbout {...said} title={NAME[m.key]} tone={MACRO_COLOR[m.key]} />
          );
        })()}
      {main && rings && kcalCell && (
        <div
          className={"k-nkcal" + (grown.key === KCAL ? " k-grown" : "")}
          {...grown.tile(KCAL)}
        >
          {kcalCell}
        </div>
      )}
      {grown.key === KCAL && partOf(KCAL)}
      {main && rings && (
        <MacroRings
          data={data}
          by={by}
          lit={lit ?? null}
          id={"box" + (by === "kinds" ? "k" : "f")}
          picked={picked ?? null}
          onPick={tap}
          grown={grown}
          editor={(k) => {
            const m = data.macros.find((x) => x.key === k);
            // asked for, its field starts empty, never at a 0
            const v = asks && m?.unknown ? NaN : m?.v;
            return editor(k, v, NAME[k as keyof typeof NAME] ?? k);
          }}
          limitEditor={(k) => {
            const l = limits.find((x) => x.key === k);
            return l ? editor(limitField(k), rawLimit(k), l.name) : null;
          }}
          only={cells?.lit ?? null}
          no={no}
          asks={asks}
        />
      )}
      {grown.key && grown.key !== KCAL && partOf(grown.key)}
      {/* his 2 Dec «uniformare… micro e limiti»: with the rings, a box draws the day's skyline
          (vitamins, minerals, sale) in place of the micro tile and the three limit tiles —
          sugars and saturi are already the rings' arcs (rule 03) */}
      {main && inline && onPick && rings && (
        <MicroSky
          micros={data.micros}
          limits={data.limits}
          reading="food"
          save={edit?.save}
          foods={data.foods}
          waiting={partial}
          asks={asks}
          whole={whole}
          {...(from ? { source: from } : {})}
        />
      )}
      {main && inline && !(onPick && rings) && (
        <div
          className={"k-ninline" + (onPick ? " rows" : "")}
          // in a box's rows (onPick) the columns are the box's three — two when four tiles are
          // left, so none sits alone in a row (rule 04); else the rest share one row
          {...(wide.length > 0 && !onPick
            ? { style: { gridTemplateColumns: restCols } }
            : rings
              ? { style: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } }
              : {})}
        >
          {!rings && kcalCell}
          {(rings ? [] : macros).map((m) => (
            <MeasureCell
              key={m.key}
              className={"k-mcell" + state(m.key)}
              field={m.key}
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
              under={
                inline && under[m.key] && edit
                  ? {
                      value: rawLimit(under[m.key]!.key),
                      shown: <NumUnit v={under[m.key]!.v + " g"} className="b4" />,
                      label: under[m.key]!.name,
                      save: (n: number) => edit.save(limitField(under[m.key]!.key), n),
                    }
                  : null
              }
              num={
                <>
                  <NumUnit v={m.short} className="b3" />
                  {inline && under[m.key] && (
                    <span className="k-meta k-nowrap k-under">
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
            </MeasureCell>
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
          {/* sugars, saturi and sale, limits, cells of their own beside micro (W-40 zone 4;
              round 7b, Q-211 (a): with the rings, sugars and saturi leave the macros' «/») */}
          {onPick &&
            [under["carbs"], under["fat"], salt].map(
              (l) =>
                l && (
                  <MeasureCell
                    key={l.key}
                    className={"k-mcell salt" + state(l.key)}
                    style={place(l.key)}
                    aria={l.aria}
                    editor={
                      edit
                        ? {
                            value: rawLimit(l.key),
                            label: l.name,
                            save: (n: number) => edit.save(limitField(l.key), n),
                          }
                        : null
                    }
                    glyph={<Glyph of={{ nutrient: l.key }} size="s" />}
                    num={<NumUnit v={l.v === "—" ? l.v : l.v + " g"} className="b3" />}
                    verdict={mark(null)}
                  >
                    <span className="k-track" aria-hidden="true">
                      <span
                        className="k-seg"
                        style={{ width: l.w, background: l.color }}
                      />
                    </span>
                  </MeasureCell>
                ),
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
                  {/* shut, its «da dove» starts again from the first ones */}
                  <MacroKinds key={String(isOpen)} m={m} open={isOpen} />
                </div>
              </div>
            )}
          </div>
        );
      })}
      {/* the rest of a whole: vitamins, minerals and sale as one skyline (Q-236 (a), Q-249 (a):
          sugars and saturi are the rings' arcs) */}
      {rest && focus === undefined && (
        <MicroSky micros={data.micros} limits={data.limits} reading="day" />
      )}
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
      {!full && m.strip && <Band strip={m.strip} />}
    </span>
  );
}

/** The key of the kcal's cell among the macros' (his §178). */
export const KCAL = "kcal";
/** A limit's field per 100, for its edit in place (the cell keys are the limits' own). */
const LIMIT_FIELD: Record<string, string> = {
  sugars: "sugars",
  sat: "saturatedFat",
  salt: "salt",
};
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
function MacroKinds({
  m,
  open,
}: {
  m: ReturnType<typeof nutrientsL1>["macros"][number];
  open: boolean;
}) {
  const [whole, setWhole] = useState(false);
  const { shown, rest: n } = listWindow(
    m.sources.length,
    0,
    whole ? Infinity : SOURCES_SHOWN,
  );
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
              {k.strip && <Band strip={k.strip} />}
            </span>
            <span className="k-num b3 k-right">{k.v}</span>
          </div>
          {k.from && <span className="k-help k-nfrom">{k.from}</span>}
        </div>
      ))}
      {m.sources.length > 0 && (
        <>
          <span className="k-cap">da dove</span>
          {m.sources.slice(0, shown).map((s, i) => (
            <div
              key={s.name + ":" + i}
              className="k-src"
              style={{ opacity: s.dim ? 0.3 : 1 }}
            >
              <span className="k-body k-clip">{s.name}</span>
              <span className="k-bar">
                <i style={{ width: s.w, background: m.color }} />
              </span>
              <span className="k-num b3 k-right">{s.g}</span>
            </div>
          ))}
          {/* a shut row's key is no stop of the keyboard */}
          {open && n > 0 && (
            <MoreKey
              n={n}
              label={WORDS.showNext(n, n)}
              press={{ onClick: () => setWhole(true) }}
            />
          )}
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
      {kcal.strip && <Band strip={kcal.strip} />}
    </span>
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
