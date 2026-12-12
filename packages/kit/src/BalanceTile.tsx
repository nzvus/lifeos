/**
 * BalanceTile (W-99 «non viene denotato bene… il deficit rispetto al consumo effettivo e rispetto
 * al deficit previsto dal piano»; Q-479 (b)): the day's balance on its consumo as the large
 * number, in the tone the goal's range gives it (FD-21), and under it one small scale — the
 * zones «Mangiato»'s ruler has, the plan's target dashed, the day's mark. The kit knows no type.
 */
import { balanceScale, energyGeo, type EnergyData } from "./energy";
import { F } from "./format";

export function BalanceTile({ d }: { d: EnergyData }) {
  const g = energyGeo(d);
  const s = balanceScale(d, g);
  if (!s) return null;
  const gap = (g.gap > 0 ? "+" : g.gap < 0 ? "−" : "") + F.n(Math.abs(g.gap), 0);
  return (
    <span className="k-bal" role="img" aria-label={`Saldo ${gap} kcal sul consumo`}>
      <span className="k-bal-n">
        <b className="k-num" style={{ color: g.tone }}>
          {gap}
        </b>
        <small>kcal sul consumo</small>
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
