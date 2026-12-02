import { DayHeroLead, MacroRings, PartsBand } from "@lifeos/kit";
import { MEAL_SAMPLE, MEAL_SCORE, RINGS_SAMPLE } from "./samples";

/**
 * The four macros as ring tiles (W-46, VIS-50): by kinds, a part picked, no zones by foods; then
 * the band at the top: the day's head shrunk over the four joined in one bar (`MacroBar` in
 * `PartsBand`).
 */
export function RingsSample() {
  return (
    <>
      <section className="k-section g2" id="anelli" aria-label="Gli anelli dei macro">
        <h2>Gli anelli dei macro</h2>
        <MacroRings data={RINGS_SAMPLE} id="g1" />
        <h3>Una parte scelta, le altre spente</h3>
        <MacroRings data={RINGS_SAMPLE} lit="high" id="g2" />
        <h3>Senza fasce, per ingrediente</h3>
        <MacroRings data={MEAL_SAMPLE} by="foods" lit="b" id="g3" />
      </section>
      <section className="k-section g2" id="banda" aria-label="La banda di un intero">
        <h2>La banda di un intero</h2>
        {/* Clipped in a frame: in the gallery it never sticks over the other pieces. */}
        {/* W-46 round 9: the day's voto small and its kcal tile, then the four macros joined,
            each its pasti, its zones ruler the bottom strip */}
        <div className="k-bandframe">
          <PartsBand
            data={{ ...RINGS_SAMPLE, foods: MEAL_SAMPLE.foods }}
            anchor="banda-nessuna"
            label="Il giorno"
            lead={<DayHeroLead score={MEAL_SCORE} kcal={RINGS_SAMPLE.kcal} />}
            startShown
          />
        </div>
      </section>
    </>
  );
}
