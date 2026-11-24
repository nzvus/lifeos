import { PageSwipe } from "@lifeos/kit";

/** The page swipe (PAT-54, his §267 (e)): a finger dragged all the way left, «mar 11» lit. */
export function SwipeSample() {
  return (
    <section className="k-section g2" id="scorri" aria-label="Scorri al giorno dopo">
      <h2>Scorri al giorno dopo</h2>
      <div className="k-bandframe k-pgframe">
        <PageSwipe
          prev="#scorri"
          next="#scorri"
          prevLabel="dom 9"
          nextLabel="mar 11"
          shown="next"
        />
      </div>
    </section>
  );
}
