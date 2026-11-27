/**
 * The day's balance on the kcal bar (his W-14, 27 Nov; Q-61 (a); bars-study §22.1 «Balance»):
 * the spend's ± as a light band and its dashed landmark, «finora» a dot on the fill, and a
 * bracket over the bar from what is eaten (and planned) to the spend, its number on it in the
 * colour of the bar's judgement (deficit «−», surplus «+»). Positions on the bar's one scale.
 * Pure.
 */
import { F } from "./format";

/** What the day spends: at its end, its ±, and so far (today only). */
export type Spend = { end: number; sd: number; sofar?: number | null };

const pct = (v: number, of: number) => ((v / of) * 100).toFixed(1) + "%";
const ten = (v: number) => Math.round(v / 10) * 10;

export function kcalBalance(
  sp: Spend,
  intake: number,
  scale: number,
  tip: string | null,
) {
  const gap = ten(intake - sp.end);
  const lo = Math.max(0, sp.end - sp.sd);
  const from = Math.min(intake, sp.end);
  return {
    band: { left: pct(lo, scale), w: pct(Math.min(scale, sp.end + sp.sd) - lo, scale) },
    at: pct(Math.min(sp.end, scale), scale),
    sofar:
      sp.sofar != null && sp.sofar > 0 ? pct(Math.min(sp.sofar, scale), scale) : null,
    gap: {
      left: pct(from, scale),
      w: pct(Math.abs(Math.min(scale, intake) - Math.min(scale, sp.end)), scale),
      // its number at the bracket's middle, kept inside the bar
      mid:
        Math.min(
          86,
          Math.max(14, ((from + Math.abs(intake - sp.end) / 2) / scale) * 100),
        ).toFixed(1) + "%",
      text: (gap < 0 ? "−" : gap > 0 ? "+" : "") + F.num(Math.abs(gap), "kcal"),
      // a deficit while the day is still going is not judged yet (FD-34): neutral until it ends
      tone: gap < 0 && sp.sofar != null ? "var(--ink)" : (tip ?? "var(--ink)"),
    },
  };
}

/** The same in words, for a screen reader. */
export function balanceAria(sp: Spend, intake: number): string {
  const gap = ten(intake - sp.end);
  return (
    ", consumo stimato " +
    F.num(ten(sp.end), "kcal") +
    " ± " +
    F.num(ten(sp.sd), "kcal") +
    (sp.sofar != null ? ", finora " + F.num(ten(sp.sofar), "kcal") : "") +
    (gap < 0
      ? ", deficit " + F.num(-gap, "kcal")
      : gap > 0
        ? ", surplus " + F.num(gap, "kcal")
        : ", in pari")
  );
}
