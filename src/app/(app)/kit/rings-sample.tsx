import { MacroRings, PartsBand } from "@lifeos/kit";
import { ENERGY } from "./day-card-sample";
import { MEAL_SAMPLE, RINGS_SAMPLE } from "./samples";

/**
 * The four macros as ring tiles (W-46, VIS-50): by kinds, a part picked, no zones by foods; then
 * the band at the top: the day card's two bars (`PartsBand`, his 2 Dec Q-257).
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
        {/* his 2 Dec, Q-257: only the card's two bars, eaten and consumo */}
        <div className="k-bandframe">
          <PartsBand
            energy={ENERGY}
            anchor="banda-nessuna"
            label="Il giorno"
            startShown
          />
        </div>
      </section>
    </>
  );
}
