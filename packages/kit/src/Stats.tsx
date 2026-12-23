/** A few numbers that sum a period up, side by side: what it is, the number, what it is against. */
export function Stats({
  of,
}: {
  of: readonly { label: string; shown: string; against: string }[];
}) {
  return (
    <div className="k-stats">
      {of.map((s) => (
        <div key={s.label} className="k-stat">
          <span className="k-meta">{s.label}</span>
          <span className="v">{s.shown}</span>
          <span className="k-help">{s.against}</span>
        </div>
      ))}
    </div>
  );
}
