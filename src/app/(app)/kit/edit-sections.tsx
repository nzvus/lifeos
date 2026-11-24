/**
 * The gallery's pieces for changing things in place (his §241, §244): the clock, a title renamed
 * by a long press, the ingredients table with its open tiles. Each section is photographed in CI
 * (e2e/kit.spec.ts, PAT-94).
 */
import { ClockSample } from "./clock-sample";
import { IngredientSample } from "./ingredient-sample";
import { RenameSample } from "./rename-sample";

export function EditSections() {
  return (
    <>
      <section className="k-section g2" id="orologio" aria-label="L'orologio">
        <h2>L&apos;orologio</h2>
        <ClockSample />
      </section>

      <section
        className="k-section g2"
        id="rinomina"
        aria-label="Rinominare tenendo premuto"
      >
        <h2>Rinominare tenendo premuto</h2>
        <RenameSample />
      </section>

      <section className="k-section g2" id="ingredienti" aria-label="Gli ingredienti">
        <h2>Gli ingredienti</h2>
        <IngredientSample />
      </section>
    </>
  );
}
