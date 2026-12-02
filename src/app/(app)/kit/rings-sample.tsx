import { MacroRings, PartsBand } from "@lifeos/kit";
import { MEAL_SAMPLE, RINGS_SAMPLE } from "./samples";

/**
 * The four macros as ring tiles (W-46, VIS-50): by kinds, a part picked, no zones by foods; then
 * the band at the top, where they are joined in one bar (`MacroBar` in `PartsBand`).
 */
export function RingsSample() {
  return (
    <>
      <section className="k-section g2" id="anelli" aria-label="Gli anelli dei macro">
        <h2>Gli anelli dei macro</h2>
        <MacroRings data={RINGS_SAMPLE} id="g1" />
        <span className="k-label">Una parte scelta, le altre spente</span>
        <MacroRings data={RINGS_SAMPLE} lit="high" id="g2" />
        <span className="k-label">Senza fasce, per ingrediente</span>
        <MacroRings data={MEAL_SAMPLE} by="foods" lit="b" id="g3" />
      </section>
      <section className="k-section g2" id="banda" aria-label="La banda di un intero">
        <h2>La banda di un intero</h2>
        {/* Clipped in a frame: in the gallery it never sticks over the other pieces. */}
        <div className="k-bandframe">
          <PartsBand
            data={MEAL_SAMPLE}
            anchor="banda-nessuna"
            label="Il giorno"
            startShown
          />
        </div>
      </section>
    </>
  );
}
