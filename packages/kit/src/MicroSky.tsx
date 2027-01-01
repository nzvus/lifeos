"use client";
/**
 * MicroSky — vitamins, minerals and sale in every card (W-47 task 7; his Q-236 of 2 Dec: «mi
 * piacciono di più gli Skyline che magari si scorrono orizzontalmente… etichetta quando
 * toccato»; VIS-50). At rest one tile of vertical bars (the study's family C, Apple Health's
 * bars), on the time charts' head (`ChartHead`, Q-250 (a)); the row scrolls sideways when its
 * bars do not fit (rule 05). Tapped, its own ground runs down into family B «Etichetta» (PAT-13,
 * W-273 (5)): each micro's name, amount and % of the need (% VNR, Reg. 1169/2011): `MicroLabel`,
 * which comes late (W-237). The readings are `micro-sky.ts`'s.
 *
 * In a food a micro is edited by a hold (W-251; his 22 Dec: «i micro da PC non riesco a
 * modificarli… nemmeno se tengo premuto o se tocco il numero»): on a bar — the one nearest the
 * finger, whatever its width — the label opens with that micro's amount being typed; on a line of
 * the label, anywhere on it. A tap on the amount types it too. Where nothing can be typed (a
 * meal's or a day's sum, a food seen after a prep) the hold says so in the tile's own head line.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChartHead } from "./ChartHead";
import { useGrown } from "./grown";
import type { SourceFor } from "./number-source";
import { Glyph } from "./Glyph";
import { useHold } from "./hold";
import { microSky, restingSky, DAY_SCALE, type SkyReading } from "./micro-sky";
import { WORDS } from "./words";
import type { NutrientsData } from "./nutrient-rows";
import { usePartLight } from "./part-light";

/** The one part the chart grows into. */
const LABEL = "etichetta dei micro";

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
  /** The label grown from the start (the gallery). */
  open?: boolean;
  /**
   * The box's foods with their micros: the one lit with its preps on is shown alone, each bar's
   * thin edge over it what its preps took off, its factor beside its amount (Q-334 A).
   */
  foods?: NutrientsData["foods"];
  /** Still read: every column that comes, at rest under the shimmer, so nothing moves when the
   *  values land (PAT-71, W-251, PAT-103). */
  waiting?: boolean;
}) {
  const grown = useGrown(openFirst ? LABEL : null);
  const { inside } = grown;
  const open = grown.key !== null;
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
  // the micro a hold on its bar opened the label on, its amount then typed at once
  const [held, setHeld] = useState<string | null>(null);
  // the bar a tap fell on: the part says its signs first (PAT-115)
  const [touched, setTouched] = useState<string | null>(null);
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
  // what a line types (`MicroLabel`): its amount, or — seen after a prep — the prep's factor
  const amount = save && !self ? save : undefined;
  const hold = useHold(() => {
    const b = bars.find((x) => x.key === under.current);
    if (!b) return;
    if (!(amount && b.edit) && !(lit?.save && factorOf(b.key))) return setWhy(no);
    setHeld(b.key);
    setTouched(null);
    if (!open) grown.toggle(LABEL);
  }, column);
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
        aria-label={"Apri l'" + LABEL}
        onClick={() => {
          grown.toggle(LABEL);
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
          scorrere»); the button inside it is the tap that opens the label. Its ground, grown, is
          the tile's around it: the edge that fades fades the bars alone */}
      <div
        className={"k-msky-tile" + (open && inside ? " k-grown" : "")}
        {...grown.tile(LABEL)}
      >
        <div className={"k-msky-scroll" + (more ? " more" : "")} ref={box}>
          <button
            type="button"
            className="k-msky-bars"
            aria-expanded={open}
            aria-label={(open ? "Chiudi" : "Apri") + " l'" + LABEL}
            {...hold}
            onPointerDown={(e) => {
              under.current = column(e.currentTarget, e.clientX)?.dataset.k ?? null;
              hold.onPointerDown?.(e);
            }}
            onClick={() => {
              setHeld(null);
              // the tap that shuts it changes nothing in what goes; a key's press fell on no bar
              if (!open) setTouched(under.current);
              under.current = null;
              grown.toggle(LABEL);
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
                    // what its preps took off: the height as bought, a thin edge (Q-334 A)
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
                  {/* not stored: a faint edge, no fill at all, so it never reads as a 0 (W-171, PAT-103) */}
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
      </div>
      {open && inside && (
        <inside.GrownPart grown={grown} label={LABEL}>
          <inside.MicroLabel
            bars={bars}
            day={day}
            whole={whole}
            factorOf={factorOf}
            held={held}
            touched={touched}
            onNo={() => setWhy(no)}
            {...(amount ? { save: amount } : {})}
            {...(lit?.save ? { saveFactor: lit.save } : {})}
            {...(source ? { source } : {})}
          />
        </inside.GrownPart>
      )}
    </div>
  );
}

/** The bar nearest the finger: a column is 20 px, the hold is for the tile's whole width. */
function column(bars: Element, x: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let far = Infinity;
  for (const c of bars.querySelectorAll<HTMLElement>("[data-k]")) {
    const r = c.getBoundingClientRect();
    const d = Math.abs(x - (r.left + r.right) / 2);
    if (d < far) [far, best] = [d, c];
  }
  return best;
}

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
