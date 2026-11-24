/**
 * The day's energy, goal, cost and creatine: the last level of the day's card (his §267 (b),
 * VIS-70), what the «Energia» door of the old «Nutrienti e dettagli» box held (PRD-19: nothing he
 * had is lost). Moved out of the day page as it was.
 */
import { Box, Glyph } from "@lifeos/kit";
import type { PricedDay } from "@/core/energy";
import { creatineWords, type CreatineState } from "@/core/food/creatine";
import { dayBurnLine, dayPieces, type Tune } from "./burn";

export function DayEnergy(p: {
  line: string | null;
  priced: PricedDay | null;
  nowMinute: number | null;
  plannedBurn: Parameters<typeof dayBurnLine>[2];
  tune: Tune | null;
  eatenCost: string | null;
  plannedCost: string | null;
  wholeCost: string | null;
  /** Creatine's stores, only when it was not taken today (then its box says it). */
  creatine: CreatineState | null;
}) {
  const { line, priced, tune, eatenCost, plannedCost, wholeCost, creatine } = p;
  if (!priced && !line && !eatenCost && !plannedCost && !creatine) return null;
  return (
    <div className="k-stack g3">
      {line && (
        <a className="k-line k-plain" href="/oggi/andamento/obiettivi">
          <Glyph of={{ fam: "goal" }} size="m" />
          <span className="k-body">{line}</span>
        </a>
      )}
      {priced && (
        <div className="k-stack g2" aria-label="Energia del giorno">
          <p className="k-body">
            {dayBurnLine(
              priced,
              p.nowMinute === null ? null : p.nowMinute / 1440,
              p.plannedBurn,
              tune,
            )}
          </p>
          {dayPieces(priced, tune).map((e) => (
            <Box key={e.title} density="row" rail={false} entry={e} />
          ))}
          <a className="k-btn link" href="/oggi/andamento">
            La settimana in Andamento ›
          </a>
        </div>
      )}
      {(eatenCost || plannedCost) && (
        <p className="k-line g1 k-meta" aria-label="Costo del giorno">
          <Glyph of={{ fam: "money" }} size="s" />
          <span>
            {[
              "Costo " + (eatenCost ?? "—"),
              plannedCost ? "ancora da mangiare " + plannedCost : "",
              wholeCost ? "a fine giornata " + wholeCost : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </p>
      )}
      {creatine && (
        <p className="k-line g1 k-meta" aria-label="Creatina">
          <Glyph of={{ fam: "drink", kind: "supplement" }} size="s" />
          <span>Creatina · {creatineWords(creatine)}</span>
        </p>
      )}
    </div>
  );
}
