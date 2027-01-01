/**
 * One day of Oggi, drawn (screens.md V-01, map D): from the loader's answer (`day-load.ts`), the
 * lists the page holds, the weather or none, and the actions. One piece for the server's page
 * (`day-page.tsx`) and the device's (`(device)/locale`, W-237 A2): it asks nothing, waits for
 * nothing and knows neither, so both draw the same day. It runs in the browser too: no `next/*`,
 * no server action imported here — they come as `acts`.
 */
import type { ReactNode } from "react";
import { startEntry } from "@/features/training/present";
import {
  AreaFilter,
  Box,
  DateNav,
  F,
  Glyph,
  Key,
  Page,
  PageSwipe,
  PartsBand,
  Say,
  Section,
  type Held,
} from "@lifeos/kit";
import { addDays } from "@lifeos/core/engines/time";
import { skyOf } from "@lifeos/core/engines/environment";
import type { WaterSay } from "@lifeos/app/day/water";
import { WeatherCard } from "@/features/day/WeatherCard";
import type { DayWeather } from "@/features/day/weather-kept";
import { DayDock } from "@/features/day/DayDock";
import { PendingEntries } from "@/features/add/pending";
import { apart } from "@/features/add/votes";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { DayView, type DayActions } from "@/features/day/DayView";
import { HeldDayCard, type CardField } from "@/features/day/HeldDayCard";
import { SayDay } from "@/features/day/SayDay";
import { loggedMeals } from "@/features/day/said-day";
import type { Water } from "@/features/day/WaterRow";
import type { DayActs } from "@/features/day/day-acts";
import { AREA_HREF } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { common } from "@/i18n/common";
import type { DayRead } from "./day-load";

/**
 * The day's lists a page holds (DT-62): whole here, handed to `DayDrawn` each as `Held` — by the
 * server less what the phone has (`_server/held.ts`), by the device as they are (`heldHere`).
 */
export function dayLists(d: DayRead, acts: DayActs, say: WaterSay) {
  const water: Water[] = d.water
    ? [
        {
          day: d.date,
          drawnToday: d.date === d.today,
          say,
          entry: d.water.entry,
          grown: d.water.grown,
          minute: d.water.minute,
          drinks: d.water.drinks,
          add: acts.addWater.bind(null, d.date),
          setMl: acts.setDrinkMl,
          remove: acts.removeEntry,
          // a drink's time, «Annulla» of its removal, its hours (Q-511 (a))
          setTime: acts.setTime,
          revert: acts.revert,
          band: acts.band,
        },
      ]
    : [];
  // the card's fields as a held list: a tap brings again only those changed (task 3)
  const fields: CardField[] = d.nutrients
    ? [
        ["title", "Il giorno"],
        ["now", d.nowMinute],
        ["score", d.score],
        ["energy", d.energy],
        ["hours", d.hours],
        ["nutrients", d.nutrients],
        ["facts", d.facts],
      ]
    : [];
  // their scores apart: a session moves the numbers of half of them (`votes.ts`)
  const { things, words, votes } = apart(d.adds.things);
  return {
    // a tap's answer brings these lists' marks alone when the phone holds them (DT-62); a kind's
    // score on the day (Q-291 (a)) beside them, so the things are the same on every day (task 6)
    voti: d.voti,
    things,
    words,
    votes,
    fields,
    water,
    brands: Object.entries(d.brands),
    rows: d.rows,
    untimed: d.untimed,
  };
}
type Lists = ReturnType<typeof dayLists>;
export type HeldLists = { [K in keyof Lists]: Held<Lists[K][number]> };

export function DayDrawn({
  d,
  lists,
  actions,
  acts,
  weather,
  arrived,
  band,
  waits = 0,
}: {
  d: DayRead;
  lists: HeldLists;
  /** What an entry does in place: these alone go to the browser with the list of the day. */
  actions: DayActions;
  /** The rest: the water, the dock, the add, the day's closing and its ciclo. */
  acts: DayActs;
  /** The day's weather where the person lives; «awaited»: only its room; null: none. */
  weather: DayWeather | "awaited" | null;
  /** A thing logged from ⊕: its toast on arrival, with «Annulla» of its token. */
  arrived: { text: string; undo?: string | null } | null;
  /** In the phone app alone: why the band brings nothing, and its file's choice (BD-44). */
  band: ReactNode;
  /** The device's: how many changes made on it still wait to be sent; none, no sign (W-237). */
  waits?: number;
}) {
  const { date, today, area, nowMinute, rows, untimed, planned, energy } = d;
  const water = d.water !== null;
  const { things, words, votes } = lists;
  const add = {
    ...d.adds,
    drawnToday: date === today,
    acts: acts.add,
    voti: lists.voti,
    things,
    words,
    votes,
  };
  const empty =
    rows.length === 0 && untimed.length === 0 && !water && planned.length === 0;

  return (
    <Page>
      <PendingEntries day={date}>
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
              ...(waits > 0 && {
                add: (
                  <Glyph
                    of={{ fam: "settings", kind: "data" }}
                    decorative={false}
                    said={common.net.waits(waits)}
                  />
                ),
              }),
              extra: area === "oggi" && (
                <DayPlanBar steps={d.steps} skip={acts.skipStep.bind(null, date)} />
              ),
            }}
            // the weather lives in the day's card (his §267 (f)); an area keeps its filter
            under={
              area === "oggi" ? (
                // a day without the card (no food yet) keeps the weather here: nothing is lost
                !d.nutrients &&
                weather &&
                (weather === "awaited" ? (
                  <WeatherCard w={null} place="" hour={12} />
                ) : (
                  <WeatherCard w={weather.w} place={weather.p.name} hour={weather.hour} />
                ))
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
              <Key key={r.id} rank="whole" does={acts.startGym.bind(null, r.id)}>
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
              fields={lists.fields}
              weather={
                weather === "awaited"
                  ? weather
                  : weather
                    ? {
                        sky: skyOf(weather.w.code).icon,
                        temp:
                          weather.w.nowC === null
                            ? "–"
                            : Math.round(weather.w.nowC) + "°",
                        word: skyOf(weather.w.code).word || weather.p.name,
                        panel: (
                          <WeatherCard
                            w={weather.w}
                            place={weather.p.name}
                            hour={weather.hour}
                            headSays
                          />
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
          {band}
          {empty && date <= today ? (
            <Say as="empty">Niente in questa giornata.</Say>
          ) : (
            <DayView
              // another row asked for by the address: the day drawn anew, that one open
              key={d.opens}
              {...(d.opens ? { opens: d.opens } : {})}
              add={add}
              actions={actions}
              water={lists.water}
              brands={lists.brands}
              fromPlan={planned}
              arrived={arrived}
              rows={lists.rows}
              untimed={lists.untimed}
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
            <SayDay
              key={date}
              day={date}
              meals={loggedMeals(energy?.pasti)}
              said={d.said}
              say={acts.sayDay.bind(null, date)}
              revert={acts.revert}
            />
          )}
        </Section>
        {/* The dock (PAT-99), stuck above the bar; open, the add (Q-131 (a)) */}
        {d.dock && (
          <DayDock
            day={date}
            drawnToday={date === today}
            row={d.dockRow}
            whole={d.dockWhole}
            all={d.intakes}
            dock={d.dock}
            steps={d.stepsToday}
            guess={d.stepsGuessed}
            water={water}
            add={{ ...add, at: null }}
            actions={{
              logIntake: acts.logIntake,
              logSteps: acts.logSteps,
              addWater: acts.addWater.bind(null, date),
              revert: acts.revert,
              save: acts.saveDockPins,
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
