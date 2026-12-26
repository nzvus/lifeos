"use client";
/**
 * MicroSky — vitamins, minerals and sale in every card (W-47 task 7; his Q-236 of 2 Dec: «mi
 * piacciono di più gli Skyline che magari si scorrono orizzontalmente… etichetta quando
 * toccato»; VIS-50). At rest one tile of vertical bars (the study's family C, Apple Health's
 * bars), on the time charts' head (`ChartHead`, Q-250 (a)); the row scrolls sideways when its
 * bars do not fit (rule 05). Tapped, family B «Etichetta» grows under it: each micro's name,
 * amount and % of the need (% VNR, Reg. 1169/2011). The readings are `micro-sky.ts`'s.
 *
 * In a food a micro is edited by a hold (W-251; his 22 Dec: «i micro da PC non riesco a
 * modificarli… nemmeno se tengo premuto o se tocco il numero»): on a bar — the one nearest the
 * finger, whatever its width — the label opens with that micro's amount being typed; on a line of
 * the label, anywhere on it. A tap on the amount types it too. Where nothing can be typed (a
 * meal's or a day's sum, a food seen after a prep) the hold says so in the tile's own head line.
 */
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChartHead } from "./ChartHead";
import { useGrown } from "./grown";
import { sourceWord, type SourceFor } from "./number-source";
import { Glyph } from "./Glyph";
import { useHold } from "./hold";
import { measureEditor } from "./MeasureNumber";
import {
  microSky,
  restingSky,
  DAY_SCALE,
  type SkyBar,
  type SkyReading,
} from "./micro-sky";
import { numberEditor, useValueEdit } from "./value-edit";
import { WORDS } from "./words";
import type { NutrientsData } from "./nutrient-rows";
import { usePartLight } from "./part-light";

export function MicroSky({
  micros,
  limits,
  reading,
  save,
  open: openFirst = false,
  foods,
  waiting = false,
  asks = false,
  whole = reading === "day",
  source,
}: {
  /** Where each number comes from, by its field («micro:zn»): said and changed in its row. */
  source?: SourceFor;
  /** Asked for (a food typed whole, W-56): none known, the chart is one line, opened by a tap. */
  asks?: boolean;
  /** Not per 100 g (`AboutTiles`). */
  whole?: boolean;
  micros: NutrientsData["micros"];
  limits?: NutrientsData["limits"];
  reading: SkyReading;
  /** A food's measures, changed in place (the key is «micro:<field>», as the columns had it). */
  save?: ((key: string, value: number) => Promise<string | null>) | undefined;
  /** The label open from the start (the gallery). */
  open?: boolean;
  /**
   * The box's foods with their micros: the one lit with its preps on is shown alone, each bar's
   * dashed top what its preps took off, its factor beside its amount (Q-334 A).
   */
  foods?: NutrientsData["foods"];
  /** Still read: every column that comes, at rest under the shimmer, so nothing moves when the
   *  values land (PAT-71, W-251, PAT-103). */
  waiting?: boolean;
}) {
  const [open, setOpen] = useState(openFirst);
  // more to see sideways: the edge fades (his 2 Dec «poco spazio qui al lato? o perché si può
  // scorrere?»: a cut bar flush with the edge read as missing padding)
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    look();
    el.addEventListener("scroll", look, { passive: true });
    // laid out late (a box opening): look again when its size settles
    const ro = new ResizeObserver(look);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", look);
      ro.disconnect();
    };
    // the bars come after their waiting tile: looked at anew
  }, [waiting]);
  const grown = useGrown();
  const inside = grown.inside;
  // the micro a hold on its bar opened the label on, its amount then typed at once
  const [held, setHeld] = useState<string | null>(null);
  // why a hold types nothing here, said in the head's own line for as long as it takes to read
  const [why, setWhy] = useState<string | null>(null);
  useEffect(() => {
    if (!why) return;
    const t = setTimeout(() => setWhy(null), 4000);
    return () => clearTimeout(t);
  }, [why]);
  const under = useRef<string | null>(null);
  // the lit ingredient with its preps: its own micros, its factors (Q-334 A)
  const lit = usePartLight()?.factors ?? null;
  const food = lit ? foods?.find((f) => f.key === lit.of && f.micros) : undefined;
  // a food's own box lit by a prep: the whole is the part, each micro scaled (Q-336 (a))
  const self = !food && lit?.self ? lit : null;
  const shown = food
    ? alone(micros, limits, food.micros!)
    : self
      ? scaled(micros, limits, self.by)
      : { micros, limits };
  const { bars, summary } = microSky(shown.micros, shown.limits, reading);
  // a bar's factor: sale follows sodium («na»)
  // none where it has none of it: a factor of nothing says nothing
  const factorOf = (key: string) => {
    const b = bars.find((x) => x.key === key);
    // «0 g» shown: nothing to keep
    return (food || self) &&
      lit &&
      b &&
      b.h > 0 &&
      !/^(≥\u00a0)?0(\u00a0|\s|$)/.test(b.amount)
      ? (lit.by[key === "salt" ? "na" : key] ?? null)
      : null;
  };
  const no = save && self ? WORDS.micros.prep : WORDS.micros.sum;
  /** What a line types: its amount, or — seen after a prep — the prep's factor. */
  const typed = (b: SkyBar) => {
    const f = factorOf(b.key);
    if (save && b.edit && !self) {
      const { field, raw, grouped } = b.edit;
      const of = {
        value: raw,
        label: b.name,
        grouped,
        save: (n: number) => save(field, n),
      };
      return { of: "amount" as const, editor: measureEditor(of)! };
    }
    const to = lit?.save;
    if (!to || !f) return null;
    return {
      of: "factor" as const,
      editor: numberEditor({
        value: f.kept / 100,
        digits: 2,
        aria: b.name + ": fattore: " + WORDS.verbs.edit,
        save: (n) => to(b.key === "salt" ? "na" : b.key, Math.round(n * 1000) / 10),
      }),
    };
  };
  const hold = useHold(() => {
    const b = bars.find((x) => x.key === under.current);
    if (!b) return;
    if (!typed(b)) return setWhy(no);
    setHeld(b.key);
    setOpen(true);
  });
  if (waiting)
    return (
      <div className="k-msky" aria-busy="true">
        <ChartHead glyph={{ nutrient: "micro" }}>
          <span className="k-chead-say">
            <span>% del fabbisogno</span>
          </span>
        </ChartHead>
        <div
          className={"k-msky-scroll k-skel" + (more ? " more" : "")}
          ref={box}
          aria-hidden="true"
        >
          <div className="k-msky-bars">
            {restingSky(micros, limits, reading).map((b) => (
              <span key={b.key} className={"k-msky-col" + (b.gap ? " gap" : "")}>
                <span className="k-msky-bar" />
                <span className="k-msky-sym">{b.sym}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  if (bars.length === 0) return null;
  const day = reading === "day";
  // the box stays short: the atom's line, as the price's «+ €» under it; one known, the chart
  if (asks && save && !open && bars.every((b) => b.unknown))
    return (
      <button
        type="button"
        className="k-sfact k-missing"
        aria-expanded={false}
        aria-label="Apri l'etichetta dei micro"
        onClick={() => {
          setOpen(true);
          // this key goes: the chart's own, which shuts it, takes the focus
          requestAnimationFrame(() =>
            box.current?.querySelector("button")?.focus({ preventScroll: true }),
          );
        }}
      >
        <Glyph of={{ nutrient: "micro" }} size="xs" />
        <b>{WORDS.micros.ask}</b>
      </button>
    );
  return (
    <div className={"k-msky" + (day ? " day" : "")}>
      <ChartHead glyph={{ nutrient: "micro" }}>
        <span className="k-chead-say">
          {/* lit: whose columns these are (W-93: «riguardano solo l'elemento selezionato… o tutto il pasto?») */}
          <span role="status">
            {why
              ? why
              : food
                ? food.name + " · come mangiato"
                : (self?.self ?? summary ?? "% del fabbisogno")}
          </span>
        </span>
      </ChartHead>
      {/* the scroller is a plain box: a button does not scroll on touch (his 2 Dec «si deve poter
          scorrere»); the button inside it is the tap that opens the label */}
      <div className={"k-msky-scroll" + (more ? " more" : "")} ref={box}>
        <button
          type="button"
          className="k-msky-bars"
          aria-expanded={open}
          aria-label={(open ? "Chiudi" : "Apri") + " l'etichetta dei micro"}
          {...hold.handlers}
          onPointerDown={(e) => {
            under.current = nearest(e.currentTarget, e.clientX);
            hold.handlers.onPointerDown?.(e);
          }}
          onClick={() => {
            setHeld(null);
            setOpen((x) => !x);
          }}
          style={{ "--goal": 1 / DAY_SCALE } as CSSProperties}
        >
          {bars.map((b) => (
            <span
              key={b.key}
              data-k={b.key}
              className={
                "k-msky-col" +
                (b.limit ? " limit" : "") +
                (b.gap ? " gap" : "") +
                (b.unknown ? " k-missing" : "")
              }
              role="img"
              aria-label={b.aria}
            >
              <span className="k-msky-bar">
                {factorOf(b.key) && (
                  // what its preps took off: the height as bought, dashed (Q-334 A)
                  <i
                    className="was"
                    style={
                      {
                        "--w": Math.min(1, b.h / (factorOf(b.key)!.kept / 100)),
                        "--c": b.color,
                      } as CSSProperties
                    }
                  />
                )}
                {b.band && (
                  <i
                    className="band"
                    style={{ "--lo": b.band.lo, "--hi": b.band.hi } as CSSProperties}
                  />
                )}
                {b.mean !== null && (
                  <i className="mean" style={{ "--m": b.mean } as CSSProperties} />
                )}
                {/* where the planned take it, hatched over the done (VIS-22, FD-34) */}
                {b.plan !== null && (
                  <i
                    className="pl"
                    style={{ "--h": b.plan, "--c": b.color } as CSSProperties}
                  />
                )}
                {/* not stored: dashed, no fill at all, so it never reads as a 0 (W-171, PAT-103) */}
                {!b.unknown && (
                  <i
                    className={"fill" + (b.limit ? " limit" : "")}
                    style={{ "--h": b.h, "--c": b.color } as CSSProperties}
                  />
                )}
              </span>
              <span className="k-msky-sym">{b.sym}</span>
            </span>
          ))}
        </button>
      </div>
      {open && (
        <div className="k-msky-label">
          {bars.map((b) => {
            const on = grown.key === b.key;
            const from = source?.(b.edit?.field ?? "micro:" + b.key);
            // grown, the marked choice says where it comes from: its head only what none says
            const origin = on ? (sourceWord(from) ?? null) : (from?.word ?? b.origin);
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
                    ownFactor={!!lit?.save}
                    start={held === b.key}
                    about={on}
                    onAbout={() => grown.toggle(b.key)}
                    onNo={() => setWhy(no)}
                  />
                </div>
                {on && inside && (
                  // across the label, under its line: the micro beside it keeps its place
                  <inside.GrownPart grown={grown} label={b.name}>
                    <inside.AboutTiles of={"nutrient:" + b.key} whole={whole} />
                    <inside.SourceTiles from={from} headSays onShut={grown.shut} />
                  </inside.GrownPart>
                )}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The bar nearest the finger: a column is 20 px, the hold is for the tile's whole width. */
function nearest(bars: Element, x: number): string | null {
  let best: string | null = null;
  let far = Infinity;
  for (const c of bars.querySelectorAll<HTMLElement>("[data-k]")) {
    const r = c.getBoundingClientRect();
    const d = Math.abs(x - (r.left + r.right) / 2);
    if (d < far) [far, best] = [d, c.dataset.k!];
  }
  return best;
}

type Factor = NonNullable<
  NonNullable<ReturnType<typeof usePartLight>>["factors"]
>["by"][string];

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
  typed: { of: "amount" | "factor"; editor: ReturnType<typeof numberEditor> } | null;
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
      {...(typed ? press : none.handlers)}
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

/** The whole's micros after its preps: each scaled by what they keep of it; sale by sodium's. */
function scaled(
  micros: NutrientsData["micros"],
  limits: NutrientsData["limits"],
  by: Readonly<Record<string, { kept: number }>>,
): { micros: NutrientsData["micros"]; limits: NutrientsData["limits"] } {
  const k = (key: string) => (by[key]?.kept ?? 100) / 100;
  return {
    micros: micros && {
      ...micros,
      groups: micros.groups.map((g) => ({
        ...g,
        items: g.items.map((i) => (i.key && by[i.key] ? { ...i, v: i.v * k(i.key) } : i)),
      })),
    },
    limits: limits?.map((l) =>
      l.key === "salt" && by["na"] ? { ...l, v: l.v * k("na") } : l,
    ),
  };
}

/** The micros of one food (its amounts as eaten), in the groups and targets of the whole; sale from its sodium. */
function alone(
  micros: NutrientsData["micros"],
  limits: NutrientsData["limits"],
  own: Record<string, number>,
): { micros: NutrientsData["micros"]; limits: NutrientsData["limits"] } {
  return {
    micros: micros && {
      ...micros,
      groups: micros.groups
        .map((g) => ({
          ...g,
          items: g.items.flatMap((i) =>
            // none of it in this food: no cell (a lit potato has no vitamin D)
            i.key && (own[i.key] ?? 0) > 0
              ? [{ ...i, v: own[i.key]!, atLeast: false }]
              : [],
          ),
        }))
        .filter((g) => g.items.length > 0),
    },
    // sale = sodium × 2,5 (Reg. UE 1169/2011)
    limits: limits?.flatMap((l) =>
      l.key === "salt" && own["na"] !== undefined
        ? [
            {
              key: l.key,
              ...(l.name ? { name: l.name } : {}),
              t: l.t,
              v: (own["na"] * 2.5) / 1000,
            },
          ]
        : [],
    ),
  };
}
