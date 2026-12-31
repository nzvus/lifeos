import { Nutrients } from "@lifeos/kit";
import { BALANCE_PAST, BALANCE_TODAY } from "./samples";

/**
 * The day's balance on the kcal bar (his W-14, Q-61 (a); bars-study §22.1): today going (eaten,
 * planned, «finora», a deficit) and a past day over its spend (his 26 Nov).
 */
export function BalanceSample() {
  return (
    <section className="k-section g2" id="bilancio" aria-label="Il bilancio">
      <h2>Il bilancio sulla barra delle kcal</h2>
      <Nutrients data={BALANCE_TODAY} part="main" />
      <Nutrients data={BALANCE_PAST} part="main" />
    </section>
  );
}
