/**
 * BalanceTile (W-99 «non viene denotato bene… il deficit rispetto al consumo effettivo e rispetto
 * al deficit previsto dal piano»; Q-479 (b)): the day's balance on its use as the large
 * number, in the tone the goal's range gives it (FD-21), and under it one small scale — the
 * zones «Mangiato»'s ruler has, the plan's target dashed, the day's mark. The kit knows no type.
 */
import { balanceScale, energyGeo, gapText, type EnergyData } from "./energy";

export function BalanceTile({ d }: { d: EnergyData }) {
  const g = energyGeo(d);
  const s = balanceScale(d, g);
  if (!s) return null;
  const gap = gapText(d, g);
  return (
    <span className="k-bal" role="img" aria-label={`Saldo ${gap} kcal sul consumo`}>
      <span className="k-bal-n">
        <b className="k-num" style={{ color: g.tone }}>
          {gap}
        </b>
        {/* what does not fit goes whole, never cut: «sul consumo» first (kit.css) */}
        <small>
          <span>kcal</span>
          <span>{"\u00a0sul consumo"}</span>
        </small>
      </span>
      <span className="k-bal-scale" aria-hidden="true">
        {s.parts.map((z, j) => (
          <i key={j} style={{ width: z.w + "%", background: z.bg }} />
        ))}
        {s.plan !== null && <span className="plan" style={{ left: s.plan + "%" }} />}
        <span className="me" style={{ left: s.me + "%" }} />
      </span>
    </span>
  );
}
