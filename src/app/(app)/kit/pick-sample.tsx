/** His §298: every voto's criterion picked, with what it measures and against what (MOD-43). */
import { CriteriaPick } from "@lifeos/kit";
import { SLEEP_PICKED } from "./samples";

export function PickSample() {
  return (
    <div
      id="voto-scelto"
      role="group"
      aria-label="Un criterio scelto"
      className="k-stack g1"
    >
      <span className="k-label">Un criterio scelto · sonno</span>
      <CriteriaPick data={SLEEP_PICKED} initial="regularity" />
    </div>
  );
}
