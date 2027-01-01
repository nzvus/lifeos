"use client";
/**
 * Q-479 (b), 12 Dec (W-99, W-142): the app's ground, no sky behind; the first row is the verdict —
 * the score's number, the balance on the use (`BalanceTile`), the weather small; the hours shut
 * to their head until tapped (over Q-240 (a)); a ring's range in its bar once picked; the micros
 * in order dimmed. The lines below are the order under that row. Round 2 (Q-480 (a)): the
 * legend is the last row.
 *
 * DayCard — the day's card without levels (W-47 task 4; his round 3 «Togli i layer, semplicemente
 * cosa tocchi si espande, come nelle schede del pasto»; delta VIS-70 for this card). Round 6's
 * order: the head (the day's icon, its title, the weather tile with its sun, VIS-75); the score;
 * the two energy bars (eaten · use, PRD-23), tapped they switch meals ↔ macro; the hours open
 * under them (MOD-63, MOD-65; his Q-240 (a)) (his 2 Dec: the «La settimana in Andamento · Ricalcola» row
 * over them removed); the rings (VIS-50), a ring
 * tapped grows into its bar and lights its macro in the energy bars and the hours; the small
 * facts (sleep, creatine, the goal, the cost), with the micros' skyline before them (task 7). The sky and the weather's clouds stay
 * behind the whole card (VIS-61, VIS-75). Each tap grows in place; nothing opens a page.
 */
import { useState } from "react";
import { BalanceTile } from "./BalanceTile";
import { DayHours, type DayHoursData } from "./DayHours";
import { EnergyBars } from "./EnergyBars";
import type { EnergyData } from "./energy";
import { MacroRings } from "./MacroRings";
import { MicroSky } from "./MicroSky";
import { useGrown } from "./grown";
import { SmallFacts, type SmallFactData } from "./SmallFact";
import { WeatherTile } from "./WeatherTile";
import { NumberTile, Score, type CriteriaData } from "./Score";
import type { DayHeroData } from "./DayHero";
import { skyStyle } from "./sky";
import { WORDS } from "./words";
import type { NutrientsData } from "./nutrient-rows";

export type DayCardData = {
  title: string;
  /** The clock's minute, null on another day (the sky at noon). */
  now: number | null;
  /** «awaited»: asked for and not here yet, so its room alone is kept. */
  weather?: NonNullable<DayHeroData["weather"]> | "awaited" | undefined;
  score: CriteriaData | null;
  energy: EnergyData | null;
  hours: DayHoursData | null;
  nutrients: NutrientsData;
  facts: SmallFactData[];
};

export function DayCard({ d }: { d: DayCardData }) {
  // the ring grown (PAT-13): it lights its macro in the bars and the hours as long as it is
  const grown = useGrown();
  const { key: pick, inside } = grown;
  // the bars tapped: «mangiato» by macro, all four lit (his Q-240 (a)); a ring picked wins
  const [byMacro, setByMacro] = useState(false);
  const macro = pick ?? (byMacro ? "all" : null);
  const [hoursShut, setHoursShut] = useState(true);
  // the head's number opens the score under it: a new key so the score starts in that state
  const [score, setScore] = useState({ open: false, n: 0 });
  const wx = d.weather;
  // what its signs say when they are touched (PAT-115): the balance, or the bar under the finger
  const says = useGrown();
  const said = says.inside && says.key;
  const bar = said === "eaten" || said === "spent" ? said : null;
  const now = d.hours ? d.hours.now : d.now;
  return (
    <div className="k-dh k-dc" role="group" aria-label={d.title} style={skyStyle(d.now)}>
      <div className="k-dc-head">
        {d.score?.value != null && (
          <button
            type="button"
            className="k-dc-voto"
            aria-expanded={score.open}
            aria-label={`voto ${d.score.value} su 100: ${score.open ? "chiudi" : "apri"} i criteri`}
            onClick={() => setScore((v) => ({ open: !v.open, n: v.n + 1 }))}
          >
            <NumberTile value={d.score.value} big />
          </button>
        )}
        {d.energy && (
          <BalanceTile
            d={d.energy}
            tap={{
              open: said === "balance",
              run: () => says.toggle("balance"),
              tile: says.tile("balance"),
            }}
          />
        )}
        {wx === "awaited" ? (
          <span className="k-wxt-wrap" aria-hidden="true" />
        ) : (
          wx && <WeatherTile temp={wx.temp} word={wx.word} now={d.now} panel={wx.panel} />
        )}
        {d.energy && said === "balance" && says.inside && (
          <says.inside.SignPart
            grown={says}
            said={says.inside.eatenSaid(d.energy, now)}
          />
        )}
      </div>
      {d.score && (
        <Score
          key={score.n}
          data={d.score}
          initialOpen={score.open}
          onShut={() => setScore((v) => ({ open: false, n: v.n + 1 }))}
        />
      )}
      {d.energy && (
        <button
          type="button"
          className={"k-dc-hit" + (bar ? " k-grown" : "")}
          aria-pressed={byMacro}
          aria-expanded={!!bar}
          {...says.tile(says.key === "spent" ? "spent" : "eaten")}
          aria-label={
            byMacro ? "Per macro: tocca per i pasti" : "Per pasto: tocca per i macro"
          }
          onClick={(e) => {
            // the tap swaps pasti and macro, and says the bar it fell on in the same touch
            setByMacro((x) => !x);
            const on = (e.target as Element).closest<HTMLElement>("[data-bar]");
            says.toggle(on?.dataset["bar"] ?? "eaten");
          }}
        >
          <EnergyBars d={d.energy} macro={macro} />
        </button>
      )}
      {d.energy && bar && says.inside && (
        <says.inside.SignPart
          key={bar}
          grown={says}
          said={
            (bar === "spent" && says.inside.spentSaid(d.energy, now)) ||
            says.inside.eatenSaid(d.energy, now)
          }
        />
      )}
      {/* the hours open at rest (his Q-240 (a)), their actions at their head */}
      {d.energy && d.hours && (
        <div className="k-dc-hours">
          <DayHours
            d={d.hours}
            e={d.energy}
            macro={macro}
            shut={hoursShut}
            onShut={setHoursShut}
          />
        </div>
      )}
      <MacroRings
        data={d.nutrients}
        id="giorno"
        picked={pick}
        no={WORDS.summed}
        onPick={grown.toggle}
        grown={grown}
      />
      {/* its bar, its kinds and where it came from (his W-53: «nella scheda del giorno questo non
        avviene e invece deve avvenire»), in the ring's own area (W-273) */}
      {pick && inside && (
        <inside.MeasurePart
          key={pick}
          grown={grown}
          data={d.nutrients}
          k={pick}
          day
          whole
        />
      )}
      {/* the micros and sale under the rings, as the study's round drew them (Q-236 (a), Q-249 (a)) */}
      <MicroSky micros={d.nutrients.micros} limits={d.nutrients.limits} reading="day" />
      <SmallFacts facts={d.facts} />
      {/* what the marks mean, the card's last row (Q-480 (a); W-142) */}
      <div className="k-dc-legend" role="note">
        {(["done", "planned", "need", "limit"] as const).map((k) => (
          <span key={k}>
            <i className={k} aria-hidden="true" />
            {WORDS.legend[k]}
          </span>
        ))}
      </div>
    </div>
  );
}
