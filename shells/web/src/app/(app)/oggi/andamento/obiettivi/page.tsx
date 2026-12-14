/**
 * Goals (V-09; the board Goals): the goals in force, each a row as the
 * board draws it (features/progress/goal-rows): the weight to reach (now →
 * target, by when, the pace it needs and the one of the last weeks, the
 * arrival, how far along, what today asks), a per-day count (this week's
 * days coloured), a week's hours (study); a goal nothing counts yet faded.
 * «+ Nuovo obiettivo» opens the editor.
 */
import { Box, F, PageHeader } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readDayTargets } from "@lifeos/core/day";
import { weekCostsReader } from "@lifeos/core/energy";
import { targetWords } from "@/features/day/nutrients";
import { addDays, logicalDay } from "@lifeos/core/engines/time";
import {
  readGoals,
  readMinutes,
  readNumbers,
  weightProgress,
  isFoodGoal,
  type Goal,
} from "@lifeos/core/goals";
import type { Db } from "@lifeos/core/db/db";
import { kindRegistry } from "@lifeos/core/kinds";
import type { Owner } from "@lifeos/core/identity/owner";
import { goalRow, weekDays, type GoalProgress } from "@/features/progress/goal-rows";

/** The kinds whose one field a per-day goal counts, by the goal's metric. */
const COUNTS: Record<string, [kind: string, field: string]> = {
  steps: ["steps", "steps"],
};
/** The hours a per-week goal adds up, by the goal's metric: an activity's category. */
const HOURS: Record<string, [kind: string, field: string, text: string]> = {
  study: ["activity", "category", "study"],
};

async function progressOf(
  db: Db,
  owner: Owner,
  g: Goal,
  today: string,
): Promise<GoalProgress> {
  if (g.source === "weight" && g.target === "reach" && g.value !== null) {
    const from = g.since < addDays(today, -28) ? g.since : addDays(today, -28);
    const ws = (await readNumbers(db, owner, "weigh_in", "weightKg", from, today)).map(
      (x) => ({
        day: x.day,
        kg: x.n,
      }),
    );
    return {
      type: "weight",
      p: weightProgress(ws, { value: g.value, since: g.since, by: g.by }, today),
    };
  }
  const count = COUNTS[g.source];
  if (count && g.metric["per"] === "day" && g.target === "at_least" && g.value !== null) {
    const [kind, field] = count;
    const ns = await readNumbers(db, owner, kind, field, addDays(today, -6), today);
    return { type: "days", days: weekDays(ns, today, g.metric["days"] === "weekdays") };
  }
  const hours = HOURS[g.source];
  if (
    hours &&
    g.metric["per"] === "week" &&
    g.target === "at_least" &&
    g.value !== null
  ) {
    const [kind, field, text] = hours;
    const t = new Date(today + "T00:00:00Z").getUTCDay();
    const monday = addDays(today, -((t + 6) % 7));
    return {
      type: "hours",
      minutes: await readMinutes(db, owner, kind, field, text, monday, today),
    };
  }
  return null;
}

export default async function GoalsPage() {
  const owner = await requireOwner();
  const db = await getDb();
  const today = logicalDay(new Date(), (await ownerClock()).clock);
  const goals = await readGoals(db, owner, today);
  const weight = goals.some((g) => g.source === "weight");
  const [all, targets] = await Promise.all([
    Promise.all(
      goals.map(async (g) => ({ g, p: await progressOf(db, owner, g, today) })),
    ),
    // What today asks: the weight goal's «da qui», and where the day's targets come from.
    readDayTargets(db, owner, today, weekCostsReader(db, owner, today)),
  ]);
  // A goal on a measure nothing he is offered logs is not listed (Q-85 (a); product.md §4
  // «goals with no data»): nothing counts it, or the kind that would is put away. Its row stays.
  const kinds = kindRegistry();
  const counted = (g: Goal, p: GoalProgress) =>
    isFoodGoal(g) || (p !== null && !kinds.get(HOURS[g.source]?.[0] ?? "").away);
  const shown = all.filter((s) => counted(s.g, s.p));
  return (
    <main className="k-page has-bd">
      <PageHeader
        title="Obiettivi"
        context={F.plural(shown.length, "obiettivo", "obiettivi")}
        back={{ label: "Andamento", href: "/oggi/andamento" }}
        of={{ fam: "goal" }}
      />
      <section className="k-section g3" aria-label="I tuoi obiettivi">
        {/* at the head, never after the list (VIS-110) */}
        <a className="k-btn secondary" href="/oggi/andamento/obiettivi/nuovo">
          + Nuovo obiettivo
        </a>
        {shown.length === 0 && <p className="k-help">Nessun obiettivo in corso.</p>}
        {shown.map(({ g, p }) => (
          <Box
            key={g.id}
            density="row"
            rail={false}
            entry={goalRow(
              g,
              p,
              weight && targets ? { kcal: targets.kcal, protein: targets.protein } : null,
            )}
          />
        ))}
        {/* Where today's kcal and grams come from: moved here from «Il giorno» (his 15 Nov: «il
            resto del testo… dovrebbe essere mostrato negli obiettivi no?»). */}
        <p className="k-help">Oggi: {targetWords(targets)}</p>
      </section>
    </main>
  );
}
