import { MacroRings, PartsBand } from "@lifeos/kit";
import { ENERGY } from "./day-card-sample";
import { GrownRingSample } from "./measures-sample";
import { MEAL_SAMPLE, RINGS_SAMPLE } from "./samples";

/**
 * The four macros as ring tiles (W-46, VIS-50): by kinds, a part picked, no zones by foods; then
 * the band at the top: the day card's score and eaten bar (`PartsBand`, Q-481 (a)).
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
        <h3>Toccato, cresce dove sta</h3>
        <GrownRingSample />
      </section>
      <section className="k-section g2" id="banda" aria-label="La banda di un intero">
        <h2>La banda di un intero</h2>
        {/* Clipped in a frame: in the gallery it never sticks over the other pieces. */}
        {/* Q-481 (a): the score, then the eaten bar */}
        <div className="k-bandframe">
          <PartsBand
            energy={ENERGY}
            voto={82}
            anchor="banda-nessuna"
            label="Il giorno"
            startShown
          />
        </div>
      </section>
    </>
  );
}
