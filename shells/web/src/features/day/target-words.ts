/** features/day/target-words.ts — where the day's targets come from, in words (FD-20, FD-21), out of nutrients.ts. Pure. */
import type { FoodTargets } from "@lifeos/core/day";
import { RECOMP_MAX_DEFICIT } from "@lifeos/core/engines/targets";
import { F } from "@lifeos/kit";

/**
 * Where the day's targets come from, in words (dossiers/targets.md §5: every
 * number traceable): «dispendio ≈ 2.533 ± 224 kcal − 322 per il ritmo
 * dell'obiettivo (−0,5 %/sett.)»; without a weight goal, the deficit of Goals (FD-21).
 */
export function targetWords(t: FoodTargets | null): string {
  if (t === null)
    return "obiettivi da calcolare: servono pesate e sesso, anno e altezza nelle impostazioni";
  if (t.from === "day") return "obiettivi fissati per questo giorno";
  const b = t.basis;
  if (!b?.expenditureKcal) return "obiettivi della settimana dal " + F.date(t.since);
  const deficit = b.deficitKcal ?? 0;
  const why =
    deficit === 0
      ? ""
      : (deficit > 0 ? " − " : " + ") +
        F.num(Math.abs(deficit), "kcal") +
        (b.deficitFrom === "pace"
          ? " per il ritmo dell'obiettivo" +
            (b.ratePctWeek != null ? " (" + F.n(b.ratePctWeek, 2) + " %/sett.)" : "")
          : " di deficit dai tuoi obiettivi");
  return (
    "dispendio " +
    F.approx(b.expenditureKcal, "kcal") +
    (b.sigmaKcal ? " ± " + F.num(b.sigmaKcal, "") : "") +
    why +
    shareWords(t.kcal, b.weekKcal) +
    (b.least
      ? " · non sotto " + F.num(b.least, "kcal")
      : b.floored
        ? " · non sotto il metabolismo basale"
        : "") +
    (b.expenditureKcal - (b.weekKcal ?? t.kcal) > RECOMP_MAX_DEFICIT
      ? " · con oltre " +
        F.num(RECOMP_MAX_DEFICIT, "kcal") +
        " di deficit al giorno aspettati di tenere il muscolo, non di costruirne"
      : "") +
    " · dal " +
    F.date(t.since)
  );
}

/** BD-31: the day's share of its week, so the words add up to the number shown. */
function shareWords(kcal: number, week: number | undefined): string {
  if (week === undefined || kcal === week) return "";
  const d = kcal - week;
  return d > 0
    ? " + " + F.num(d, "kcal") + ": sessione in questo giorno"
    : " − " + F.num(-d, "kcal") + ": vanno ai giorni con sessione";
}
