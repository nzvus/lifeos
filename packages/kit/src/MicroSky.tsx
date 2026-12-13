"use client";
/**
 * MicroSky — vitamins, minerals and sale in every card (W-47 task 7; his Q-236 of 2 Dec: «mi
 * piacciono di più gli Skyline che magari si scorrono orizzontalmente… etichetta quando
 * toccato»; VIS-50). At rest one tile of vertical bars (the study's family C, Apple Health's
 * bars), on the time charts' head (`ChartHead`, Q-250 (a)); the row scrolls sideways when its
 * bars do not fit (rule 05). Tapped, family B «Etichetta» grows under it: each micro's name,
 * amount and % of the need (% VNR, Reg. 1169/2011); in a cibo its amount is edited there on a
 * long press (Q-239 (a), `MisuraNumber`). The readings are `micro-sky.ts`'s.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChartHead } from "./ChartHead";
import { AboutTile } from "./About";
import { MeasureNumber } from "./MeasureNumber";
import { microSky, DAY_SCALE, type SkyReading } from "./micro-sky";
import type { NutrientsData } from "./nutrient-rows";
import { usePartLight } from "./part-light";

export function MicroSky({
  micros,
  limits,
  reading,
  save,
  open: openFirst = false,
  foods,
}: {
  micros: NutrientsData["micros"];
  limits?: NutrientsData["limits"];
  reading: SkyReading;
  /** A cibo's misure, changed in place (the key is «micro:<field>», as the columns had it). */
  save?: ((key: string, value: number) => Promise<string | null>) | undefined;
  /** The label open from the start (the gallery). */
  open?: boolean;
  /**
   * The box's foods with their micros: the one lit with its stati on is shown alone, each bar's
   * dashed top what its stati took off, its factor beside its amount (Q-334 A).
   */
  foods?: NutrientsData["foods"];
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
  }, []);
  const [about, setAbout] = useState<string | null>(null);
  // the lit ingredient with its stati: its own micros, its factors (Q-334 A)
  const lit = usePartLight()?.factors ?? null;
  const food = lit ? foods?.find((f) => f.key === lit.of && f.micros) : undefined;
  // a cibo's own box lit by a stato: the whole is the part, each micro scaled (Q-336 (a))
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
  if (bars.length === 0) return null;
  const day = reading === "day";
  return (
    <div className={"k-msky" + (day ? " day" : "")}>
      <ChartHead glyph={{ nutrient: "micro" }}>
        <span className="k-chead-say">
          {/* lit: whose columns these are (W-93: «riguardano solo l'elemento selezionato… o tutto il pasto?») */}
          <span>
            {food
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
          onClick={() => setOpen((x) => !x)}
          style={{ "--goal": 1 / DAY_SCALE } as CSSProperties}
        >
          {bars.map((b) => (
            <span
              key={b.key}
              className={"k-msky-col" + (b.limit ? " limit" : "") + (b.gap ? " gap" : "")}
              role="img"
              aria-label={b.aria}
            >
              <span className="k-msky-bar">
                {factorOf(b.key) && (
                  // what its stati took off: the height as bought, dashed (Q-334 A)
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
                {/* where the previsti take it, hatched over the fatto (VIS-22, FD-34) */}
                {b.plan !== null && (
                  <i
                    className="pl"
                    style={{ "--h": b.plan, "--c": b.color } as CSSProperties}
                  />
                )}
                {/* not stored: no fill at all, so it never reads as a 0 (W-171) */}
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
          {bars.flatMap((b) => [
            <span
              key={b.key}
              className={
                "k-msky-row" +
                (about === b.key ? " on" : "") +
                // a row he can change carries the fact tiles' corner (Q-490 (A), Q-391 (B))
                ((save && b.edit && !self) || (lit?.save && factorOf(b.key))
                  ? " k-editable"
                  : "")
              }
            >
              {/* the symbols, as the round's photo B drew them; the name is its label; a tap
                  says what it is under the label (Q-304 (a)), a tap on the amount types it
                  (Q-490 (A), PAT-13 R6) */}
              <button
                type="button"
                className="k-msky-name"
                aria-label={b.name}
                aria-expanded={about === b.key}
                onClick={() => setAbout((k) => (k === b.key ? null : b.key))}
              >
                {b.sym}
                {b.origin && <span className="k-korigin"> · {b.origin}</span>}
              </button>
              <span className="k-num b3">
                {/* a factor's band, in the amount's place while its field is open: the range
                    shown when he sets it, no new space (Q-334 A; on the cibo only, W-93) */}
                {lit?.save && factorOf(b.key)?.band && (
                  <span className="k-msky-band">{factorOf(b.key)!.band}</span>
                )}
                {/* lit by a stato the amount is as eaten: the label's amount is held unlit */}
                {save && b.edit && !self ? (
                  <MeasureNumber
                    value={b.edit.raw}
                    shown={b.amount}
                    label={b.name}
                    save={(n) => save(b.edit!.field, n)}
                    tap
                  />
                ) : (
                  <span>{b.amount}</span>
                )}
              </span>
              {factorOf(b.key) ? (
                // its factor in the share's place (the bar says the share), in the micro's
                // colour; in a pasto only shown — a food's own are changed on the food (W-93)
                <b
                  className={"k-msky-pct factor" + (factorOf(b.key)!.own ? " own" : "")}
                  style={{ "--c": b.color } as CSSProperties}
                >
                  {lit?.save ? (
                    // on the cibo's own box a hold types its own (Q-336 (a))
                    <MeasureNumber
                      value={factorOf(b.key)!.kept / 100}
                      digits={2}
                      shown={times(factorOf(b.key)!.kept)}
                      label={b.name + ": fattore"}
                      tap
                      save={(n) =>
                        lit.save!(
                          b.key === "salt" ? "na" : b.key,
                          Math.round(n * 1000) / 10,
                        )
                      }
                    />
                  ) : (
                    times(factorOf(b.key)!.kept)
                  )}
                </b>
              ) : (
                <b
                  className={"k-msky-pct" + (b.level ? " " + b.level : "")}
                  style={
                    day && b.level ? ({ "--c": b.color } as CSSProperties) : undefined
                  }
                >
                  {b.share ?? "—"}
                </b>
              )}
            </span>,
            // its «cos'è» under its line of the label, across it; its text names it (no title)
            ...(about === b.key
              ? [
                  <AboutTile
                    key={"about:" + b.key}
                    of={"nutrient:" + b.key}
                    tone={b.color}
                  />,
                ]
              : []),
          ])}
        </div>
      )}
    </div>
  );
}

/** «×0,75». */
const times = (kept: number) =>
  "×" +
  (kept / 100).toLocaleString("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** The whole's micros after its stati: each scaled by what they keep of it; sale by sodium's. */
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
