/**
 * A number with its unit a size smaller, on one line (his §161: «kcal… più piccolo in
 * proporzione»; §187): «1.633 kcal» → 1.633 + a smaller «kcal». The head's value and a measure's.
 */
export function NumUnit({ v, className }: { v: string; className: string }) {
  // the unit is the last word, starting with a letter («kcal», «kcal/100»); «5 h 50» has none
  const m = /^(.*\d)\s+([^\d\s]\S*)$/u.exec(v);
  const frac = m ? /^([^/]+)\/(\d+)$/u.exec(m[2]!) : null;
  return (
    <span className={"k-num k-nowrap " + className}>
      {m ? (
        <>
          {m[1]}
          {frac ? (
            // «kcal/100» as a small fraction (his §197)
            <span className="k-frac" aria-label={m[2]}>
              <span>{frac[1]}</span>
              <span>{frac[2]}</span>
            </span>
          ) : (
            <span className="k-unit">{"\u00a0" + m[2]}</span>
          )}
        </>
      ) : (
        v
      )}
    </span>
  );
}
