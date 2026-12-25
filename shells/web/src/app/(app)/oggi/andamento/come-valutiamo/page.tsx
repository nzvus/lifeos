/**
 * «Come valutiamo» (V-16, the board Scores): `/oggi/andamento/come-valutiamo`,
 * one E7 model at a time (`?modello=`): what it judges, the latest thing it
 * scored as a box and as the big skyline (each column a part, as wide as its
 * weight, as full as its score; the dashed line at 70), then each part with
 * its weight, the range it may move in and why it is there, and the
 * sources. The weights move within their ranges (`WeightsForm`), kept
 * dated in prefs (core/account/weights); every score reads them.
 * The subject is the last weigh-in, night or water of the week, or the day's
 * it was opened from (`?giorno=`, the water box's «?»); a meal,
 * a session and the day open their score where they are (Today, the gym).
 */
import { QualitySection } from "../quality-section";
import {
  Box,
  F,
  PageHeader,
  type BoxEntry,
  Choices,
  Skyline,
  Page,
  Say,
  Section,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { dayMinute, loadDaysAnd, type Day } from "@lifeos/core/day";
import { foodIds } from "@lifeos/core/day/food-ids";
import { addDays, logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import { readFoodWater } from "@lifeos/core/food/catalog";
import { readGoals, readNumbers, SLEEP_KINDS, spansOf } from "@lifeos/core/goals";
import {
  nightOf,
  sleepOfDay,
  sleepScore,
  waterMade,
  waterOf,
  weighScore,
  type ScoreContext,
} from "@/features/day/score";
import { MODELS, modelPage } from "@/features/progress/models";
import { WeightsForm } from "@/features/progress/WeightsForm";
import { resetWeights, saveWeightsForm } from "./actions";
import { ctxReader, weighedFor } from "@/features/progress/ctx";
import { partOf } from "@lifeos/core/kinds/signals";
import { ISO_DAY } from "@lifeos/core/shapes";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const waterPart = partOf("water_day");
const weighPart = partOf("weight_trend");

const SUBJECT_WHERE: Record<string, string> = {
  food: "Il voto di un pasto si apre toccando il pasto su Oggi.",
  session:
    "Il voto di una sessione si vede in palestra mentre ti alleni, e sul suo riquadro nella giornata quando è finita.",
  day: "Il voto del giorno è nel riquadro del giorno su Oggi.",
};

export default async function ScoresPage({
  searchParams,
}: {
  searchParams: Promise<{ modello?: string | string[]; giorno?: string | string[] }>;
}) {
  const { modello: modelParam, giorno: dayParam } = await searchParams;
  const asked = typeof dayParam === "string" && ISO_DAY.test(dayParam) ? dayParam : null;
  const model = MODELS.find((m) => m.id === modelParam) ?? MODELS[0]!;
  const page = modelPage(model);
  // The person's weights for this model and version, when set (V-16).
  const set = (await ownerClock()).weights[model.id];
  const mine = set && set.version === model.version ? set : null;
  const subject = SUBJECT_WHERE[model.id] ? null : await latestSubject(model.id, asked);
  const of = { fam: page.fam, ...(page.sub ? { sub: page.sub } : {}) };
  const score = subject?.score;
  return (
    <Page>
      <PageHeader
        title="Come valutiamo"
        context={page.name + " · dal " + F.date(page.since)}
        back={{ label: "Andamento", href: "/oggi/andamento" }}
        of={{ place: "andamento" }}
      />
      <Section label="Il modello">
        {/* one sideways row, never wrapping (everything-in-place; his §264) */}
        <Choices
          look="row"
          label="Modelli di voto"
          options={MODELS.map((m) => ({
            key: m.id,
            label: modelPage(m).name,
            href: "/oggi/andamento/come-valutiamo?modello=" + m.id,
            on: m.id === model.id,
          }))}
        />
        <Say as="text" inline>
          {page.intro}
        </Say>
        {subject ? (
          <>
            <Box density="row" rail={false} entry={subject} />
            {score && score.parts.length > 0 && (
              <Skyline
                fam={page.fam}
                {...(page.sub ? { sub: page.sub } : {})}
                parts={score.parts}
              />
            )}
            <Say as="note">
              Lo stesso skyline dei riquadri, in grande: ogni colonna è un criterio, larga
              quanto il suo peso, piena quanto il suo voto. Il tratteggio è il 70: sopra,
              raggiunto.
            </Say>
          </>
        ) : (
          <Say as="note">
            {SUBJECT_WHERE[model.id] ??
              "Niente da mostrare negli ultimi 7 giorni: il voto compare con la prossima voce."}
          </Say>
        )}
      </Section>
      <Section title="I criteri e il loro peso" label="I criteri">
        <WeightsForm
          key={model.id + (mine?.since ?? "")}
          of={of}
          since={mine?.since ?? null}
          parts={page.parts.map((p) => ({
            key: p.key,
            name: p.name,
            why: p.why,
            min: p.min,
            max: p.max,
            def: p.weight,
            value: mine?.values[p.key] ?? p.weight,
            locked: p.locked,
            now:
              score?.parts.find(
                (q) => q.name.toLowerCase().split(" · ")[0] === p.name.toLowerCase(),
              )?.score ?? null,
          }))}
          save={saveWeightsForm.bind(null, model.id)}
          reset={resetWeights.bind(null, model.id)}
        />
      </Section>
      <Section title="Le fonti" holds="words">
        <Say as="text" inline>
          {page.sources}
        </Say>
      </Section>
      <QualitySection />
    </Page>
  );
}

/** What one model reads to find its subject on a day (PAT-04's form: one map by model). */
type Pick = (
  its: readonly Day["timed"][number][],
  ctx: ScoreContext,
  when: string,
  /** The day was asked for: its box is shown though nothing was logged. */
  asked: boolean,
) => BoxEntry | null;

/**
 * Each model whose subject is found here: what it reads beyond the days (the weighings and
 * the goals, or the nights) and how it picks and scores its subject on one day.
 */
const SUBJECT: Record<
  string,
  { weighings?: true; nights?: true; foods?: true; pick: Pick }
> = {
  weighing: {
    weighings: true,
    pick: (its, ctx, when) => {
      const w = its.find(
        (i) => weighPart(i) && i.status === "done" && i.values["weightKg"],
      );
      const s = w && weighScore(w, its, ctx);
      return w && s
        ? {
            fam: "body",
            sub: "weight",
            title: "La pesata di " + when,
            value: F.num(Number(w.values["weightKg"]), "kg"),
            score: s,
          }
        : null;
    },
  },
  sleep: {
    nights: true,
    pick: (its, ctx, when) => {
      const n = nightOf(its, ctx);
      const s = n && sleepScore(n, its, ctx);
      return n && s
        ? {
            fam: "sleep",
            sub: "wake",
            title: "La notte di " + when,
            value: F.hm(sleepOfDay(its, ctx).totalMin),
            score: s,
          }
        : null;
    },
  },
  water: {
    foods: true,
    // the waking hours, as on Oggi: the same voto
    nights: true,
    pick: (its, ctx, when, asked) => {
      if (!asked && !its.some((i) => waterPart(i) && i.status === "done")) return null;
      const w = waterOf(its, ctx);
      const made = waterMade(w).map((t) => ({ t, of: { fam: "drink" } }));
      return w.box.score
        ? {
            ...w.box,
            title: "L’acqua di " + when,
            pills: [...made, ...(w.box.pills ?? [])],
          }
        : null;
    },
  },
};

/** The latest weigh-in, night or water of the last 7 days, or the asked day's, scored as on Today. */
async function latestSubject(
  model: string,
  asked: IsoDate | null,
): Promise<BoxEntry | null> {
  const of = SUBJECT[model];
  if (!of) return null;
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const today = logicalDay(new Date(), known.clock);
  const day = asked && asked < today ? asked : null;
  const to = day ?? today;
  const from = day ?? addDays(today, -6);
  // the sleep pieces ride on the week's one request (`also`, as `readWaterWeek`; read-door 5d)
  const [read, weighings, goals] = await Promise.all([
    loadDaysAnd(
      db,
      owner,
      from,
      to,
      known,
      of.nights
        ? {
            types: SLEEP_KINDS,
            from: addDays(from, -8),
            to: addDays(to, 1),
            status: ["done"],
          }
        : undefined,
    ),
    of.weighings
      ? readNumbers(db, owner, "weigh_in", "weightKg", addDays(from, -27), to)
      : Promise.resolve([]),
    of.weighings ? readGoals(db, owner, today) : Promise.resolve([]),
  ]);
  const { days } = read;
  const nights = spansOf(read.also);
  const foods = of.foods
    ? await readFoodWater(db, owner, days.flatMap(foodIds))
    : new Map<string, Record<string, string>>();
  const { series, goal } = weighedFor(weighings, goals);
  const nowMinute = dayMinute(new Date(), today, known.clock);
  // his sex comes with the clock's row (`readClock`), as on Oggi: no second read of settings
  const ctxOf = ctxReader({
    ...{ known, today, nowMinute, series, goal, nights, foods },
    sex: known.sex,
  });
  const when = (d: Day) =>
    d.day === today ? "oggi" : d.day === addDays(today, -1) ? "ieri" : F.day(d.day);
  for (const d of [...days].reverse()) {
    const box = of.pick(
      [...d.timed, ...d.untimed],
      ctxOf(d.day),
      when(d),
      asked !== null,
    );
    if (box) return box;
  }
  return null;
}
