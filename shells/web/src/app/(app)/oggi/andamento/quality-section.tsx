/**
 * «Qualità dei dati» (V-06, E9) as a section of «Come valutiamo»: the last 30 days up to
 * yesterday — weigh-ins, steps, nights, meals — each with how many days have it, what is
 * missing, what looks wrong (each opening its entry) and, for meals, the estimates.
 */
import { Box, F, Group, Key, Say, Section } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { PER_SIDE_FACTORS, quality, UNIT_FACTORS } from "@lifeos/core/engines/quality";
import { addDays, logicalDay } from "@lifeos/core/engines/time";
import { readQualityKinds } from "@lifeos/core/quality/read";
import { MissingDays } from "@/features/progress/MissingDays";
import { qualityBox } from "@/features/progress/quality";

const DAYS = 30;

/** «Con quali dati», at the end of «Come valutiamo» (his 15 Nov «yc»: one page for how he is
 * judged and with which data; «Qualità dei dati» was reached from one door only). */
export async function QualitySection() {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const to = addDays(logicalDay(new Date(), clock), -1);
  const from = addDays(to, -(DAYS - 1));
  // the four kinds of one frame in one request to the door (read-door 5d, PAT-114)
  const [weigh = [], steps = [], nights = [], meals = []] = await readQualityKinds(
    db,
    owner,
    [
      { kind: "weigh_in", field: "weightKg" },
      { kind: "steps", field: "steps" },
      { kind: "sleep", field: null },
      { kind: "meal", field: null },
    ],
    from,
    to,
    clock.timeZone,
  );
  const window = { from, to };
  const daily = () => true;
  const dayOf = (list: { id: string; day: string }[]) => (id: string) =>
    list.find((e) => e.id === id)?.day ?? null;
  const boxes = [
    qualityBox({
      fam: "body",
      title: "Pesate",
      days: DAYS,
      report: quality({
        entries: weigh,
        window,
        expected: daily,
        range: { min: 30, max: 250 },
        factors: UNIT_FACTORS,
      }),
      show: (v) => F.num(v, "kg"),
      dayOf: dayOf(weigh),
    }),
    qualityBox({
      fam: "habit",
      title: "Passi",
      days: DAYS,
      report: quality({
        entries: steps,
        window,
        expected: daily,
        range: { min: 0, max: 60000 },
        factors: PER_SIDE_FACTORS.filter((f) => f !== 2),
      }),
      show: (v) => F.n(v, 0),
      dayOf: dayOf(steps),
    }),
    qualityBox({
      fam: "sleep",
      title: "Notti",
      days: DAYS,
      report: quality({ entries: nights, window, expected: daily }),
      show: (v) => String(v),
      dayOf: dayOf(nights),
    }),
    qualityBox({
      fam: "food",
      title: "Pasti",
      days: DAYS,
      // One entry a day is enough to have the day; the duplicates check is for the values.
      report: (() => {
        const q = quality({ entries: meals, window, expected: daily });
        return { ...q, issues: q.issues.filter((i) => i.type === "missing") };
      })(),
      show: (v) => String(v),
      dayOf: dayOf(meals),
      estimates: true,
    }),
  ];
  return (
    <Section
      id="qualita"
      title="Con quali dati"
      aside={"dal " + F.date(from) + " al " + F.date(to)}
    >
      <Say as="help">
        Più i dati sono completi e giusti, più i consumi, i voti e i legami sono
        affidabili. Ogni cosa strana si apre per correggerla.
      </Say>
      {boxes.map((b) => (
        <Group key={b.entry.title} holds="words">
          <Box density="row" rail={false} entry={b.entry} />
          {b.lines.map((l, i) =>
            l.href ? (
              <Key key={i} rank="go" href={l.href}>
                {l.text} ›
              </Key>
            ) : l.days ? (
              <MissingDays key={i} text={l.text} days={l.days} />
            ) : (
              <Say key={i} as="help" inline>
                {l.text}
              </Say>
            ),
          )}
        </Group>
      ))}
    </Section>
  );
}
