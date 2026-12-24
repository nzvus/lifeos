/**
 * V-01, Today (screens.md): one logical day, `/oggi` for today and
 * `/oggi/2026-10-15` for any other. The server reads and composes the day
 * (core/day), presents each item as a kit Box (features/day) and hands the
 * client plain rows and the row actions (./actions.ts); the client holds the
 * filters, the rail's mode and the toast.
 * So far: the day as a Box (Nutrients L1 against the targets in force),
 * the filters by domain and state, the timeline (water as one box in it,
 * drunk of the need with its score and +250/+500 ml) and the untimed items; meals,
 * weigh-ins and the night scored (features/day/score.ts); the day's own
 * score behind its box and on the week strip (features/day/day-score.ts,
 * dossiers/ranges.md). The week is read once, up to today: each day's
 * score is computed from it, never stored.
 */
import { startEntry } from "@/features/training/present";
import { notFound } from "next/navigation";
import {
  Box,
  DateNav,
  F,
  PageSwipe,
  PartsBand,
  AreaFilter,
  type Area,
  Key,
  Page,
  Say,
  Section,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { held } from "@/app/_server/held";
import { getDb } from "@/app/_server/runtime";
import { addDays, localParts, logicalDay } from "@lifeos/core/engines/time";
import { weatherChips } from "@/app/_server/weather";
import { WeatherCard } from "@/features/day/WeatherCard";
import { skyOf } from "@lifeos/core/engines/environment";
import { DayDock } from "@/features/day/DayDock";
import { PendingEntries } from "@/features/add/pending";
import { startGym } from "../palestra/actions";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { skipStep } from "./[[...day]]/plan-actions";
import { WATER_SAY } from "@/features/day/score";
import { DayView } from "@/features/day/DayView";
import { HeldDayCard, type CardField } from "@/features/day/HeldDayCard";
import {
  addWater,
  setDrinkMl,
  closeDay,
  removeEntry,
  revertChange,
  setTime,
  entryBand,
  logIntake,
  logSteps,
  saveDockPins,
} from "./[[...day]]/actions";
import { dayActions } from "./day-actions";
import { DayClose } from "@/features/day/DayClose";
import { AREA_HREF } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { loadDay } from "./day-load";
import { ADD_PICK } from "../aggiungi/add-acts";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One day's Diario (map D, ADR-0059): Today shows every area; Body, Food,
 * Mind and Money show only their own kinds, with the same week, times and
 * actions. The day's nutrition box, water, weather, the plan bar, «Salva come
 * modello» and the day's closing belong to Today (and Food for food and water).
 */
export async function DayPage({
  area = "oggi",
  params,
  searchParams,
}: {
  area?: Area;
  params: Promise<{ day?: string[] }>;
  /** `fatto=<id>`: a thing logged from ⊕, its toast with «Annulla», the token `undo`
   *  (capture.md §6, Q-544 (a)); `apri=<type>`: its row open and in sight (`band/door`). */
  searchParams: Promise<{
    fatto?: string | string[];
    undo?: string | string[];
    previsto?: string | string[];
    apri?: string | string[];
  }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { day: segments = [] } = await params;
  if (segments.length > 1 || (segments[0] !== undefined && !ISO.test(segments[0])))
    notFound();
  const known = await ownerClock();
  const { clock } = known;
  const now = new Date();
  const today = logicalDay(now, clock);
  const date = segments[0] ?? today;
  // The hour the weather card speaks of: now today, midday on another day.
  const wxHour =
    date === today ? Math.floor(localParts(now, clock.timeZone).minute / 60) : 12;
  const {
    fatto: done,
    undo,
    previsto: plannedParam,
    apri: openType,
  } = await searchParams;
  const [d, weather] = await Promise.all([
    // everything the day is drawn from, the device's too (`day-load.ts`)
    loadDay(db, owner, {
      date,
      now,
      area,
      known,
      write: true,
      arrivedId: typeof done === "string" ? done : undefined,
      openType,
    }),
    // The weather and the air of the day where the person lives (E11), when a city is set.
    Promise.resolve(known.place).then((p) =>
      p
        ? weatherChips(p, date, today, clock.timeZone, wxHour).then((w) =>
            w ? { p, w } : null,
          )
        : null,
    ),
  ]);
  const { nowMinute, rows, untimed, planned, energy } = d;
  // A thing logged from ⊕: its toast on arrival, with «Annulla» of its token.
  const arrived =
    d.arrivedTitle !== null
      ? {
          text: d.arrivedTitle + " · fatto",
          undo: typeof undo === "string" ? undo : null,
        }
      : plannedParam === "1"
        ? // MOD-15: saved as «fatto» at a time or on a day after now.
          { text: "Salvato come previsto: è dopo adesso" }
        : null;
  // a tap's answer brings these lists' marks alone when the phone holds them (DT-62); a kind's
  // score on the day (Q-291 (a)) beside them, so the things are the same on every day (task 6)
  const add = {
    ...d.adds,
    acts: ADD_PICK,
    voti: await held(d.voti),
    things: await held(d.adds.things),
  };
  const water = d.water
    ? {
        day: date,
        say: WATER_SAY,
        entry: d.water.entry,
        grown: d.water.grown,
        minute: d.water.minute,
        drinks: d.water.drinks,
        add: addWater.bind(null, date),
        setMl: setDrinkMl,
        remove: removeEntry,
        // a drink's time, «Annulla» of its removal, its hours (Q-511 (a))
        setTime,
        revert: revertChange,
        band: entryBand,
      }
    : null;
  const empty =
    rows.length === 0 && untimed.length === 0 && water === null && planned.length === 0;

  return (
    <Page>
      <PendingEntries>
        {/* The day is the title; the add is the dock open (Q-273 (a)); an area: its chips (PAT-95) */}
        <Section ground="none" first>
          <DateNav
            day={date}
            today={today}
            hrefBase={AREA_HREF[area] + "/"}
            // Every day opens here, a day to come too (his «yc» on §38, 1A): Piano holds
            // only what repeats.
            scores={d.scores}
            tags={d.tags}
            bars={d.bars}
            levelKey="oggi.settimana"
            rhythm={d.rhythm}
            nowMinute={nowMinute}
            page={{
              of: { place: "oggi" },
              context: area === "oggi" ? d.cycleLine : "",
              extra: area === "oggi" && (
                <DayPlanBar steps={d.steps} skip={skipStep.bind(null, date)} />
              ),
            }}
            // the weather lives in the day's card (his §267 (f)); an area keeps its filter
            under={
              area === "oggi" ? (
                // a day without the card (no food yet) keeps the weather here: nothing is lost
                !d.nutrients &&
                weather && (
                  <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                )
              ) : (
                <AreaFilter
                  area={area}
                  hrefs={areaHrefs("", date === today ? "" : "/" + date)}
                />
              )
            }
          />
        </Section>
        {d.routines.length > 0 && (
          <Section title="Allenati" holds="rows">
            {d.routines.map((r) => (
              <Key key={r.id} rank="whole" does={startGym.bind(null, r.id)}>
                <Box density="row" rail={false} entry={startEntry(r)} />
              </Key>
            ))}
            <Key rank="go" href="/palestra">
              Altre schede ›
            </Key>
          </Section>
        )}
        {d.nutrients && (
          <Section ground="none" label="Il giorno" id="oggi-giorno">
            {/* the day's card without levels (W-47 task 4; his round 3): what is tapped grows in
              place; the old levels' goal and cost are small facts, «Ricalcola» at the hours' head
              (Q-233 (a)) */}
            <HeldDayCard
              // its fields as a held list: a tap brings again only those changed (task 3)
              fields={await held<CardField>([
                ["title", "Il giorno"],
                ["now", nowMinute],
                ["score", d.score],
                ["energy", energy],
                ["hours", d.hours],
                ["nutrients", d.nutrients],
                ["facts", d.facts],
              ])}
              weather={
                weather
                  ? {
                      sky: skyOf(weather.w.code).icon,
                      temp:
                        weather.w.nowC === null ? "–" : Math.round(weather.w.nowC) + "°",
                      word: skyOf(weather.w.code).word || weather.p.name,
                      panel: (
                        <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                      ),
                    }
                  : undefined
              }
            />
          </Section>
        )}
        {d.nutrients && energy && (
          // Scrolled past, the card's score and eaten bar stay at the top, the meal in view lit
          // (his §146, §150; Q-481 (a))
          <PartsBand
            energy={energy}
            anchor="oggi-giorno"
            label="Il giorno"
            voto={d.score?.value ?? null}
          />
        )}
        <Section label="La giornata">
          {empty && date <= today ? (
            <Say as="empty">Niente in questa giornata.</Say>
          ) : (
            <DayView
              // another row asked for by the address: the day drawn anew, that one open
              key={d.opens}
              {...(d.opens ? { opens: d.opens } : {})}
              add={add}
              actions={dayActions}
              water={await held(water ? [water] : [])}
              cibi={await held(d.cibi)}
              brands={await held(Object.entries(d.brands))}
              fromPlan={planned}
              arrived={arrived}
              rows={await held(rows)}
              untimed={await held(untimed)}
              now={
                nowMinute === null
                  ? null
                  : { minute: nowMinute, label: F.time(nowMinute) }
              }
              clock={{
                date,
                gone: date < today,
                boundaryMin: d.boundaryMin,
                roleBounds: d.roleBounds,
                roles: d.roles,
              }}
            />
          )}
          {area === "oggi" && date <= today && (
            <DayClose closed={d.closed} close={closeDay.bind(null, date)} />
          )}
        </Section>
        {/* The dock (PAT-99), stuck above the bar; open, the add (Q-131 (a)) */}
        {d.dock && (
          <DayDock
            day={date}
            row={d.dockRow}
            whole={d.dockWhole}
            all={d.intakes}
            dock={d.dock}
            steps={d.stepsToday}
            guess={d.stepsGuessed}
            water={!!water}
            add={{ ...add, at: null }}
            actions={{
              logIntake,
              logSteps,
              addWater: addWater.bind(null, date),
              revert: revertChange,
              save: saveDockPins,
            }}
          />
        )}
        {/* a sideways swipe anywhere goes to the day before or after (his §267 (e), PAT-54);
          last, so it never sits between two cards (VIS-04) */}
        <PageSwipe
          prev={AREA_HREF[area] + "/" + addDays(date, -1)}
          next={AREA_HREF[area] + "/" + addDays(date, 1)}
          prevLabel={F.dayShort(addDays(date, -1))}
          nextLabel={F.dayShort(addDays(date, 1))}
        />
      </PendingEntries>
    </Page>
  );
}
