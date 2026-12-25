/**
 * The gallery's pieces for changing things in place (his §241, §244): the clock, «Ripeti»'s block, the day's whole food, a title renamed
 * by a long press, the values with one «da controllare» (FD-08), the note (not photographed: refused, W-134), the ingredients table. Each section is photographed in CI
 * (e2e/kit.spec.ts, PAT-94).
 */
import { FactRow, InfoTile } from "@lifeos/kit";
import { DayTotalSample } from "./day-total-sample";
import { ClockSample } from "./clock-sample";
import { ChoiceSample } from "./choice-sample";
import { IngredientSample } from "./ingredient-sample";
import { MeasuresSample } from "./measures-sample";
import { NoteSample } from "./note-sample";
import { RenameSample } from "./rename-sample";
import { RepeatSample } from "./repeat-sample";

export function EditSections() {
  return (
    <>
      <section className="k-section g2" id="orologio" aria-label="L'orologio">
        <h2>L&apos;orologio</h2>
        <ClockSample />
      </section>

      <RepeatSample />

      <DayTotalSample />

      <section
        className="k-section g2"
        id="rinomina"
        aria-label="Rinominare tenendo premuto"
      >
        <h2>Rinominare tenendo premuto</h2>
        <RenameSample />
      </section>

      <section
        className="k-section g2"
        id="da-controllare"
        aria-label="I valori, uno da controllare"
      >
        <h2>I valori, uno da controllare</h2>
        {/* as in a food's box: the facts are tiles only in a box drawn in bands */}
        {/* the bands' own 4 px between rows, as the real food box (PAT-105; it had 8, §264) */}
        <div className="k-box food bands">
          <div className="k-stack g1">
            <FactRow
              label="Valori"
              facts={[
                { key: "sugars", label: "Zuccheri", shown: "70 g", doubt: true },
                { key: "sat", label: "Saturi", shown: "1,2 g" },
                { key: "salt", label: "Sale", shown: "0 g" },
                { key: "nova", label: "NOVA", shown: "1" },
              ]}
            />
            <InfoTile title="Da controllare" text="più zuccheri che carboidrati" doubt />
          </div>
        </div>
      </section>

      <section
        className="k-section g2"
        id="scelta"
        aria-label="Una scelta e un numero con un tocco"
      >
        <h2>Una scelta e un numero con un tocco</h2>
        <ChoiceSample />
      </section>

      <section className="k-section g2" id="nota" aria-label="La nota scritta sul posto">
        <h2>La nota scritta sul posto</h2>
        <NoteSample />
      </section>

      {/* not photographed: here for `e2e/edit.ts`, a held ring (slice 25) */}
      <section className="k-section g2" id="misure" aria-label="Le misure tenute premute">
        <h2>Le misure tenute premute</h2>
        <MeasuresSample />
      </section>

      <section className="k-section g2" id="ingredienti" aria-label="Gli ingredienti">
        <h2>Gli ingredienti</h2>
        <IngredientSample />
      </section>
    </>
  );
}
