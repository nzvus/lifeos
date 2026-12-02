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
import { useState, type CSSProperties } from "react";
import { ChartHead } from "./ChartHead";
import { MisuraNumber } from "./MisuraNumber";
import { microSky, DAY_SCALE, type SkyReading } from "./micro-sky";
import type { NutrientsData } from "./nutrient-rows";

export function MicroSky({
  micros,
  limits,
  reading,
  save,
  open: openFirst = false,
}: {
  micros: NutrientsData["micros"];
  limits?: NutrientsData["limits"];
  reading: SkyReading;
  /** A cibo's misure, changed in place (the key is «micro:<field>», as the columns had it). */
  save?: ((key: string, value: number) => Promise<string | null>) | undefined;
  /** The label open from the start (the gallery). */
  open?: boolean;
}) {
  const [open, setOpen] = useState(openFirst);
  const { bars, summary } = microSky(micros, limits, reading);
  if (bars.length === 0) return null;
  const day = reading === "day";
  return (
    <div className={"k-msky" + (day ? " day" : "")}>
      <ChartHead glyph={{ nutrient: "micro" }}>
        <span className="k-chead-say">
          <span>{summary ?? "% del fabbisogno"}</span>
        </span>
      </ChartHead>
      {/* the scroller is a plain box: a button does not scroll on touch (his 2 Dec «si deve poter
          scorrere»); the button inside it is the tap that opens the label */}
      <div className="k-msky-scroll">
        <button
          type="button"
          className="k-msky-bars"
          aria-expanded={open}
          aria-label={(open ? "Chiudi" : "Apri") + " l'etichetta dei micro"}
          onClick={() => setOpen((x) => !x)}
          style={{ "--goal": 1 / DAY_SCALE } as CSSProperties}
        >
          {bars.map((b) => (
            <span key={b.key} className="k-msky-col" role="img" aria-label={b.aria}>
              <span className="k-msky-bar">
                {b.band && (
                  <i
                    className="band"
                    style={{ "--lo": b.band.lo, "--hi": b.band.hi } as CSSProperties}
                  />
                )}
                {b.mean !== null && (
                  <i className="mean" style={{ "--m": b.mean } as CSSProperties} />
                )}
                <i
                  className={"fill" + (b.limit ? " limit" : "")}
                  style={{ "--h": b.h, "--c": b.color } as CSSProperties}
                />
              </span>
              <span className="k-msky-sym">{b.sym}</span>
            </span>
          ))}
        </button>
      </div>
      {open && (
        <div className="k-msky-label">
          {bars.map((b) => (
            <span key={b.key} className="k-msky-row">
              {/* the symbols, as the round's photo B drew them; the name is its label */}
              <b aria-label={b.name}>
                {b.sym}
                {b.origin && <span className="k-korigin"> · {b.origin}</span>}
              </b>
              <span className="k-num b3">
                {save && b.edit ? (
                  <MisuraNumber
                    value={b.edit.raw}
                    shown={b.amount}
                    label={b.name}
                    save={(n) => save("micro:" + b.edit!.key, n)}
                  />
                ) : (
                  b.amount
                )}
              </span>
              <b
                className={"k-msky-pct" + (b.level ? " " + b.level : "")}
                style={day && b.level ? ({ "--c": b.color } as CSSProperties) : undefined}
              >
                {b.share ?? "—"}
              </b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
