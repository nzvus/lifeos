"use client";
/**
 * MicroLabel — the label under the micros' skyline (`MicroSky`; Q-236 (a)): a line for each, its
 * name, amount and share; tapped, the line itself grows (PAT-13). Only a tap or a hold on the
 * skyline draws it, so it comes late (`inside.ts`, W-237).
 */
import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AboutTiles, GrownPart, SourceTiles } from "./GrownPart";
import { useGrown } from "./grown";
import { useHold } from "./hold";
import { InfoTile } from "./InfoTile";
import { measureEditor } from "./MeasureNumber";
import type { SkyBar } from "./micro-sky";
import { sourceWord, type SourceFor } from "./number-source";
import { microSaid } from "./nutrient-says";
import type { usePartLight } from "./part-light";
import { numberEditor, useValueEdit } from "./value-edit";
import { WORDS } from "./words";

type Save = (key: string, value: number) => Promise<string | null>;
type Typed = {
  of: "amount" | "factor";
  editor: ReturnType<typeof numberEditor>;
} | null;
type Factor = NonNullable<
  NonNullable<ReturnType<typeof usePartLight>>["factors"]
>["by"][string];

export function MicroLabel({
  bars,
  day,
  whole,
  factorOf,
  held,
  touched = null,
  onNo,
  save,
  saveFactor,
  source,
}: {
  bars: readonly SkyBar[];
  day: boolean;
  /** Not per 100 g (`AboutTiles`). */
  whole: boolean;
  /** What the preps on keep of a micro (Q-334 A). */
  factorOf: (key: string) => Factor | null;
  /** The micro a hold on its bar opened the label on, its amount then typed at once. */
  held: string | null;
  /** The bar the tap fell on: what its signs mean stands first, in the same touch (PAT-115). */
  touched?: string | null;
  /** Held where nothing can be typed. */
  onNo: () => void;
  /** Saves an amount, by its field; none: seen after a prep, or not this thing's own. */
  save?: Save;
  /** Saves a prep's factor (W-93). */
  saveFactor?: NonNullable<
    NonNullable<ReturnType<typeof usePartLight>>["factors"]
  >["save"];
  source?: SourceFor;
}) {
  const grown = useGrown();
  /** What a line types: its amount, or — seen after a prep — the prep's factor. */
  const typed = (b: SkyBar): Typed => {
    const f = factorOf(b.key);
    if (save && b.edit) {
      const { field, raw, grouped } = b.edit;
      const of = {
        value: raw,
        label: b.name,
        grouped,
        save: (n: number) => save(field, n),
      };
      return { of: "amount" as const, editor: measureEditor(of)! };
    }
    if (!saveFactor || !f) return null;
    return {
      of: "factor" as const,
      editor: numberEditor({
        value: f.kept / 100,
        digits: 2,
        aria: b.name + ": fattore: " + WORDS.verbs.edit,
        save: (n) =>
          saveFactor(b.key === "salt" ? "na" : b.key, Math.round(n * 1000) / 10),
      }),
    };
  };
  const said = (b: SkyBar | undefined) => {
    const s = b && microSaid(b, day, factorOf(b.key)?.kept);
    return s && <InfoTile {...s} explain={{ open: true }} />;
  };
  return (
    <>
      {said(bars.find((b) => b.key === touched))}
      <div className="k-msky-label">
        {bars.map((b) => {
          const on = grown.key === b.key;
          const from = source?.(b.edit?.field ?? "micro:" + b.key);
          // grown, the marked choice says where it comes from: its head only what none says; a number
          // not this thing's own has no choices, its head goes on saying it
          const origin =
            on && from?.choose ? (sourceWord(from) ?? null) : (from?.word ?? b.origin);
          return (
            <Fragment key={b.key}>
              <div
                className={"k-msky-cell" + (on ? " k-grown" : "")}
                {...grown.tile(b.key)}
              >
                <MicroLine
                  // held anew, the line is typed anew
                  key={held === b.key ? "held" : "line"}
                  b={b}
                  origin={origin}
                  day={day}
                  factor={factorOf(b.key)}
                  typed={typed(b)}
                  ownFactor={!!saveFactor}
                  start={held === b.key}
                  about={on}
                  onAbout={() => grown.toggle(b.key)}
                  onNo={onNo}
                />
              </div>
              {on && (
                // across the label, under its line: the micro beside it keeps its place
                <GrownPart grown={grown} label={b.name}>
                  {/* said once: the touched bar's stands first */}
                  {b.key !== touched && said(b)}
                  <AboutTiles of={"nutrient:" + b.key} whole={whole} />
                  <SourceTiles from={from} headSays onShut={grown.shut} />
                </GrownPart>
              )}
            </Fragment>
          );
        })}
      </div>
    </>
  );
}

/**
 * A micro's line of the label: a tap says what it is, a hold anywhere on it types its number, a
 * tap on the number too (Q-490 (A), PAT-13 R6).
 */
function MicroLine({
  b,
  origin,
  day,
  factor,
  typed,
  ownFactor,
  start,
  about,
  onAbout,
  onNo,
}: {
  b: SkyBar;
  origin: string | null;
  day: boolean;
  factor: Factor | null;
  typed: Typed;
  /** The factor is changed here, on the food (W-93). */
  ownFactor: boolean;
  start: boolean;
  about: boolean;
  onAbout: () => void;
  /** Held where nothing can be typed. */
  onNo: () => void;
}) {
  const edit = useValueEdit(typed?.editor ?? null, {
    of: ".k-misnum",
    open: start,
  });
  const none = useHold(typed ? undefined : onNo);
  // the row's tap is its «cos'è», its symbol's: only the hold is the edit's
  const press = { ...edit.press(), onClick: undefined };
  const line = useRef<HTMLElement | null>(null);
  // opened by a hold on its bar, its line may be under the fold: brought in by the least
  useEffect(() => {
    if (start) line.current?.scrollIntoView?.({ block: "nearest" });
  }, [start]);
  const number = (text: ReactNode) => (
    <button
      type="button"
      className="k-misnum k-tap"
      aria-label={typed!.editor.aria}
      onClick={() => edit.begin()}
    >
      {text}
    </button>
  );
  return (
    <span
      ref={(el) => {
        edit.host(el);
        line.current = el;
      }}
      className={
        "k-msky-row" +
        // a row he can change carries the fact tiles' corner (Q-490 (A), Q-391 (B))
        (typed ? " k-editable" : "")
      }
      {...(typed ? press : none)}
    >
      {/* the symbols, as the round's photo B drew them; the name is its label; a tap
          says what it is, in the row itself (Q-304 (a), PAT-13) */}
      <button
        type="button"
        className="k-msky-name"
        aria-label={b.name}
        aria-expanded={about}
        onClick={() => !edit.editing && onAbout()}
      >
        {b.sym}
        {origin && <span className="k-korigin"> · {origin}</span>}
      </button>
      <span className="k-num b3">
        {/* a factor's band, in the amount's place while its field is open: the range
            shown when he sets it, no new space (Q-334 A; on the food only, W-93) */}
        {ownFactor && factor?.band && <span className="k-msky-band">{factor.band}</span>}
        {typed?.of === "amount" ? number(b.amount) : <span>{b.amount}</span>}
      </span>
      {factor ? (
        // its factor in the share's place (the bar says the share), in the micro's
        // colour; in a meal only shown — a food's own are changed on the food (W-93)
        <b
          className={"k-msky-pct factor" + (factor.own ? " own" : "")}
          style={{ "--c": b.color } as CSSProperties}
        >
          {typed?.of === "factor" ? number(times(factor.kept)) : times(factor.kept)}
        </b>
      ) : (
        <b
          className={"k-msky-pct" + (b.level ? " " + b.level : "")}
          style={day && b.level ? ({ "--c": b.color } as CSSProperties) : undefined}
        >
          {b.share ?? "—"}
        </b>
      )}
      {edit.field}
    </span>
  );
}

/** «×0,75». */
const times = (kept: number) =>
  "×" +
  (kept / 100).toLocaleString("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
