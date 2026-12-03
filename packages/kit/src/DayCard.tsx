"use client";
/**
 * DayCard — the day's card without levels (W-47 task 4; his round 3 «Togli i layer, semplicemente
 * cosa tocchi si espande, come nelle schede del pasto»; delta VIS-70 for this card). Round 6's
 * order: the head (the day's icon, its title, the weather tile with its sun, VIS-75); the voto;
 * the two energy bars (eaten · consumo, PRD-23), tapped they switch pasti ↔ macro; the hours open
 * under them (MOD-63, MOD-65; his Q-240 (a)) (his 2 Dec: the «La settimana in Andamento · Ricalcola» row
 * over them removed); the rings (VIS-50), a ring
 * tapped grows into its bar and lights its macro in the energy bars and the hours; the small
 * facts (sonno, creatina, the goal, the cost), with the micros' skyline before them (task 7). The sky and the weather's clouds stay
 * behind the whole card (VIS-61, VIS-75). Each tap grows in place; nothing opens a page.
 */
import { useState } from "react";
import { DayHours, type DayHoursData } from "./DayHours";
import { EnergyBars } from "./EnergyBars";
import type { EnergyData } from "./energy";
import { Glyph } from "./Glyph";
import { MacroRings } from "./MacroRings";
import { MicroSky } from "./MicroSky";
import { MacroColumns } from "./NutrientColumns";
import { RingBar } from "./RingBar";
import { SmallFacts, type SmallFactData } from "./SmallFact";
import { WeatherTile } from "./WeatherTile";
import { Voto, type CriteriaData } from "./Voto";
import { skyStyle } from "./sky";
import { WeatherSky, type DayHeroData } from "./DayHero";
import { nutrientsL1, type NutrientsData } from "./nutrient-rows";

export type DayCardData = {
  title: string;
  /** The clock's minute, null on another day (the sky at noon). */
  now: number | null;
  weather?: NonNullable<DayHeroData["weather"]> | undefined;
  score: CriteriaData | null;
  energy: EnergyData | null;
  hours: DayHoursData | null;
  nutrients: NutrientsData;
  facts: SmallFactData[];
};

export function DayCard({ d }: { d: DayCardData }) {
  const [pick, setPick] = useState<string | null>(null);
  // the bars tapped: «mangiato» by macro, all four lit (his Q-240 (a)); a ring picked wins
  const [byMacro, setByMacro] = useState(false);
  const macro = pick ?? (byMacro ? "all" : null);
  const wx = d.weather;
  return (
    <div className="k-dh k-dc" style={skyStyle(d.now)}>
      <WeatherSky sky={wx?.sky} />
      <div className="k-dc-head">
        <span className="k-dc-title">
          <Glyph of={{ fam: "day", kind: "day" }} size="s" />
          <span>{d.title}</span>
        </span>
        {wx && <WeatherTile temp={wx.temp} word={wx.word} now={d.now} panel={wx.panel} />}
      </div>
      {d.score && <Voto data={d.score} />}
      {d.energy && (
        <button
          type="button"
          className="k-dc-hit"
          aria-pressed={byMacro}
          aria-label={
            byMacro ? "Per macro: tocca per i pasti" : "Per pasto: tocca per i macro"
          }
          onClick={() => setByMacro((x) => !x)}
        >
          <EnergyBars d={d.energy} macro={macro} />
        </button>
      )}
      {/* the hours open at rest (his Q-240 (a)), their actions at their head */}
      {d.energy && d.hours && (
        <div className="k-dc-hours">
          <DayHours d={d.hours} e={d.energy} macro={macro} />
        </div>
      )}
      <MacroRings
        data={d.nutrients}
        id="giorno"
        picked={pick}
        onPick={(k) => setPick((p) => (p === k ? null : k))}
      />
      {pick && <RingBar data={d.nutrients} k={pick} />}
      {/* its kinds and where it came from, the boxes' own grid (his W-53: «nella scheda del giorno
        questo non avviene e invece deve avvenire»; design.md 4) */}
      {pick && <PickedKinds data={d.nutrients} k={pick} />}
      {/* the micros and sale under the rings, as the study's round drew them (Q-236 (a), Q-249 (a)) */}
      <MicroSky micros={d.nutrients.micros} limits={d.nutrients.limits} reading="day" />
      <SmallFacts facts={d.facts} />
    </div>
  );
}

function PickedKinds({ data, k }: { data: NutrientsData; k: string }) {
  const m = nutrientsL1(data).macros.find((x) => x.key === k);
  return m ? <MacroColumns m={m} /> : null;
}
