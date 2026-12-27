/**
 * features/progress/goals.ts — a goal in words (V-09): what it asks
 * ("almeno 8.000 passi al giorno, nei giorni feriali"), from its metric as
 * the converter kept it. Pure.
 */
import { F, typedNumber } from "@lifeos/kit";
import type { Goal } from "@lifeos/core/goals";
import { planPace, type GoalKind } from "@lifeos/core/engines/targets/pace";
import { ISO_DAY } from "@lifeos/core/shapes";

const PER: Record<string, string> = {
  day: "al giorno",
  week: "a settimana",
  month: "al mese",
};

/** The main goal's kinds, as he picks them (W-271). */
export const KIND_WORDS: Record<GoalKind, string> = {
  lose: "Perdere",
  gain: "Aumentare",
  maintain: "Mantenere",
  recomp: "Ricomposizione",
};
const kindOf = (g: Goal) =>
  KIND_WORDS[g.metric["goalKind"] as GoalKind] as string | undefined;

export function goalTitle(g: Goal): string {
  const what = typeof g.metric["what"] === "string" ? g.metric["what"] : null;
  if (g.source === "weight")
    return ["Peso", kindOf(g)?.toLowerCase()].filter(Boolean).join(": ");
  if (g.source === "weightRatePctWeek") return "Ritmo del peso";
  return what ? what[0]!.toUpperCase() + what.slice(1) : g.source;
}

export function goalText(g: Goal): string {
  const unit =
    g.source === "weight"
      ? "kg"
      : g.source === "weightRatePctWeek"
        ? "% a settimana"
        : "";
  const u = typeof g.metric["unit"] === "string" ? g.metric["unit"] : unit;
  const n = (x: number | null) => (x === null ? "?" : F.n(x, x % 1 === 0 ? 0 : 2));
  const amount =
    g.target === "range"
      ? "tra " + n(g.low) + " e " + n(g.high)
      : (g.target === "at_most"
          ? "al massimo "
          : g.target === "reach"
            ? g.metric["goalKind"] === "maintain"
              ? "restare a "
              : "arrivare a "
            : "almeno ") + n(g.value);
  const per = typeof g.metric["per"] === "string" ? PER[g.metric["per"]] : undefined;
  const days = g.metric["days"] === "weekdays" ? ", nei giorni feriali" : "";
  const by = g.by ? " entro il " + F.date(g.by) : "";
  return [amount, u, per].filter(Boolean).join(" ") + days + by;
}

/** The pace a weight goal asks, in kg and % of today's weight a week; null without a date or a value. */
export function neededPace(
  nowKg: number | null,
  value: string,
  by: string,
  today: string,
): { kgWeek: number; pctWeek: number } | null {
  const target = typedNumber(value);
  if (nowKg === null || target === null || target <= 0) return null;
  if (!ISO_DAY.test(by) || by <= today) return null;
  const weeks = (Date.parse(by) - Date.parse(today)) / (7 * 864e5);
  const kgWeek = (target - nowKg) / weeks;
  return { kgWeek, pctWeek: (kgWeek / nowKg) * 100 };
}

const RISK: Record<"lose" | "gain" | "recomp", string> = {
  lose: "È più dell’1 % a settimana: si rischia di perdere muscolo, meglio una data più lontana.",
  gain: "È più dello 0,5 % a settimana: il resto sarebbe grasso, meglio una data più lontana.",
  recomp: "È troppo per una ricomposizione, meglio una data più lontana.",
};

/** What the app says of a weight goal while it is typed: where he is, the pace it asks, and
 * whether that pace is a healthy one for what he wants (the engine's own ranges, FD-21). */
export function paceWords(a: {
  kind: string;
  nowKg: number | null;
  value: string;
  by: string;
  today: string;
}): string {
  const kind = (Object.keys(KIND_WORDS) as GoalKind[]).find((k) => k === a.kind);
  if (a.nowKg === null) return "Senza pesate recenti il ritmo si calcola dopo la prima.";
  const now = "Ora " + F.num(a.nowKg, "kg");
  const target = typedNumber(a.value);
  if (kind === "maintain")
    return now + ". Va bene un cambio fino allo 0,25 % a settimana, in su o in giù.";
  if (kind && target !== null && target > 0) {
    const plan = planPace(
      { kind, targetKg: target, targetDay: a.by || null },
      a.nowKg,
      a.today,
    );
    if (plan.status === "reached")
      return (
        now +
        (kind === "lose"
          ? ": per perdere serve un peso più basso."
          : ": per aumentare serve un peso più alto.")
      );
    const pace = neededPace(a.nowKg, a.value, a.by, a.today);
    if (pace && plan.status !== "steady")
      return (
        now +
        ": servono " +
        F.num(pace.kgWeek, "kg") +
        " a settimana (" +
        F.n(pace.pctWeek, 2) +
        " %). " +
        (plan.status === "fast"
          ? RISK[kind]
          : plan.status === "slow"
            ? "Un ritmo dolce: facile da tenere."
            : "Un ritmo sostenibile.")
      );
  }
  return now + ". Con una data, qui il ritmo che serve.";
}
