/**
 * BalanceTile (W-99 «non viene denotato bene… il deficit rispetto al consumo effettivo e rispetto
 * al deficit previsto dal piano»; Q-479 (b)): the day's balance on its use as the large
 * number, in the tone the goal's range gives it (FD-21), and under it one small scale — the
 * zones «Mangiato»'s ruler has, the plan's target with its flag (none where whose it is is not
 * known), the day's mark where it is now and the planned hatched after it. The kit knows no type.
 * With `tap` it is a key: touched it says its signs (PAT-115), its part drawn by the caller.
 */
import { balanceScale, energyGeo, gapText, type EnergyData } from "./energy";
import { Flag } from "./Flag";

export function BalanceTile({
  d,
  tap,
}: {
  d: EnergyData;
  tap?: { open: boolean; run: () => void; tile: object };
}) {
  const g = energyGeo(d);
  const s = balanceScale(d, g);
  if (!s) return null;
  const gap = gapText(d, g);
  const label = `Saldo ${gap} kcal sul consumo`;
  const drawn = (
    <>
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
        {s.planned !== null && (
          <span
            className="planned"
            style={{ left: s.me + "%", width: s.planned + "%" }}
          />
        )}
        {s.plan !== null && (
          <span className="plan" style={{ left: s.plan + "%" }}>
            {d.whose && <Flag own={d.whose === "own"} />}
          </span>
        )}
        <span className="me" style={{ left: s.me + "%" }} />
      </span>
    </>
  );
  if (!tap)
    return (
      <span className="k-bal" role="img" aria-label={label}>
        {drawn}
      </span>
    );
  return (
    <button
      type="button"
      className={"k-bal" + (tap.open ? " k-grown" : "")}
      aria-label={label}
      aria-expanded={tap.open}
      onClick={tap.run}
      {...tap.tile}
    >
      {drawn}
    </button>
  );
}
