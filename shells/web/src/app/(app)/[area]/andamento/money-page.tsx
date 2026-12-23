/**
 * «Soldi» (V-11, the board Money): a month (`?mese=YYYY-MM`, this one when
 * missing) — spent and earned, the pace against the month before at the
 * same day, spending by category (a sub-category in its parent), then the
 * movements day by day with each day's total. ⊕ → Shopping adds one.
 * It is Money · Progress itself (map D, architecture.md §10: `/soldi/andamento`).
 */
import {
  addDays,
  AreaFilter,
  Box,
  F,
  List,
  PageHeader,
  Group,
  Key,
  Page,
  Say,
  Section,
  Stats,
  tint,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@lifeos/core/engines/time";
import { readCategories, readMovements } from "@lifeos/core/money";
import { monthMoney } from "@lifeos/core/money/month";
import { categoryName } from "@/features/money/words";
import { placeHead } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";

const MONTH = /^\d{4}-\d{2}$/;
const eur = (cents: number) => F.num(Math.abs(cents) / 100, "€");

export async function MoneyPage({
  searchParams,
}: {
  searchParams: Promise<{ mese?: string | string[] }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const { mese: monthParam } = await searchParams;
  const month =
    typeof monthParam === "string" &&
    MONTH.test(monthParam) &&
    monthParam <= today.slice(0, 7)
      ? monthParam
      : today.slice(0, 7);
  const first = month + "-01";
  const last = addDays(addDays(first, 32).slice(0, 7) + "-01", -1);
  const upTo = last < today ? last : today;
  const prevFirst = addDays(first, -1).slice(0, 7) + "-01";
  const [now, before, cats] = await Promise.all([
    readMovements(db, owner, first, upTo),
    readMovements(db, owner, prevFirst, addDays(first, -1)),
    readCategories(db, owner),
  ]);
  const m = monthMoney(now, before.length ? before : null, cats, upTo);
  const nameOf = new Map(cats.map((c) => [c.id, categoryName(c.name)]));
  const pace =
    m.beforeCents && m.beforeCents > 0
      ? Math.round(((m.spentCents - m.beforeCents) / m.beforeCents) * 100)
      : null;
  const link = (mm: string) =>
    "/soldi/andamento" + (mm === today.slice(0, 7) ? "" : "?mese=" + mm);
  return (
    <Page>
      <PageHeader
        title={placeHead("andamento").title}
        context={
          F.month(first) + " " + first.slice(0, 4) + " · uscite ed entrate, il mese"
        }
        action={{ label: "+ Spesa", href: "/aggiungi/spesa?area=soldi" }}
        of={placeHead("andamento").of}
      />
      <AreaFilter area="soldi" hrefs={areaHrefs("andamento")} />
      <Section ground="none">
        <Group flow="ends">
          <Key rank="go" href={link(prevFirst.slice(0, 7))}>
            ‹ {F.month(prevFirst)}
          </Key>
          {month < today.slice(0, 7) && (
            <Key rank="go" href={link(addDays(last, 1).slice(0, 7))}>
              {F.month(addDays(last, 1))} ›
            </Key>
          )}
        </Group>
        <Stats
          of={[
            {
              label: "Spesi",
              shown: eur(m.spentCents),
              against: upTo === last ? "nel mese" : "al " + F.date(upTo),
            },
            {
              label: "Ritmo",
              shown: pace === null ? "—" : F.signed(pace, "%"),
              against:
                pace === null
                  ? "serve il mese prima"
                  : "rispetto a " + F.month(prevFirst) + " allo stesso giorno",
            },
            { label: "Entrate", shown: eur(m.earnedCents), against: "nel mese" },
          ]}
        />
      </Section>
      {m.byCategory.length > 0 && (
        <Section title="Il mese per categoria" holds="rows">
          <List label="Il mese per categoria">
            {m.byCategory.map((c) => (
              <Box
                key={c.id ?? "none"}
                density="row"
                rail={false}
                entry={{
                  fam: "money",
                  title: c.id ? (nameOf.get(c.id) ?? "Categoria") : "Senza categoria",
                  value: eur(c.cents),
                  meta:
                    F.n((c.cents / Math.max(1, m.spentCents)) * 100, 0) +
                    " % della spesa",
                  strip: [
                    {
                      w: Math.max(
                        2,
                        Math.round((c.cents / Math.max(1, m.spentCents)) * 100),
                      ),
                      c: tint("muscle-shoulders"),
                    },
                  ],
                }}
              />
            ))}
          </List>
        </Section>
      )}
      <Section title="Uscite ed entrate" holds="rows">
        {m.days.length === 0 && (
          <Say as="help">
            Niente uscite né entrate nel mese: si aggiungono da ⊕ → Spesa.
          </Say>
        )}
        {/* Days, not rows, are windowed: a day's movements stay together (UI-41). */}
        <List label="Uscite ed entrate per giorno" gap={3}>
          {m.days.map((d) => (
            <Group key={d.day}>
              <Group flow="ends">
                <Say as="cap">{F.Day(d.day)}</Say>
                <Say as="note">{(d.cents < 0 ? "−" : "+") + eur(d.cents)}</Say>
              </Group>
              {d.movements.map((x) => (
                <Box
                  key={x.id}
                  density="row"
                  rail={false}
                  entry={{
                    fam: "money",
                    title:
                      x.note ||
                      x.shop ||
                      (x.categoryId ? nameOf.get(x.categoryId) : "") ||
                      (x.cents < 0 ? "Uscita" : "Entrata"),
                    value: (x.cents < 0 ? "−" : "+") + eur(x.cents),
                    meta: [
                      x.categoryId ? nameOf.get(x.categoryId) : "",
                      x.note && x.shop ? x.shop : "",
                      x.method === "cash" ? "contanti" : "",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                    href: "/voce/" + x.id,
                    hrefLabel: x.cents < 0 ? "Modifica l’uscita" : "Modifica l’entrata",
                  }}
                />
              ))}
            </Group>
          ))}
        </List>
      </Section>
    </Page>
  );
}
