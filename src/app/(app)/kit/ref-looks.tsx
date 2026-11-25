/** His §300: three looks for what a criterion is judged against, side by side for his pick. */
import { CriteriaPick, CriteriaTiles } from "@lifeos/kit";
import { REF_SAMPLE } from "./samples";

const LOOKS = [
  ["mix", "D · B + C su una griglia (consigliata)"],
  ["mark", "A · un segno prima del nome"],
  ["edge", "B · linguetta e bordo per riferimento"],
  ["bar", "C · la barra disegna il riferimento"],
] as const;

export function RefLooks() {
  return (
    <section className="k-section g2" id="riferimenti" aria-label="Riferimenti: proposte">
      <h2>Riferimenti · proposte</h2>
      {LOOKS.map(([look, label]) => (
        <div
          key={look}
          id={"rif-" + look}
          role="group"
          aria-label={label}
          className="k-stack g1"
        >
          <span className="k-label">{label}</span>
          <CriteriaTiles data={REF_SAMPLE} refLook={look} />
        </div>
      ))}
      <div
        id="rif-mix-scelto"
        role="group"
        aria-label="D, un criterio scelto"
        className="k-stack g1"
      >
        <span className="k-label">D · un criterio scelto</span>
        <CriteriaPick data={REF_SAMPLE} refLook="mix" initial="expected" />
      </div>
    </section>
  );
}
