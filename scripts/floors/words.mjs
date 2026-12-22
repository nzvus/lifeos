// A measure in the ledger's words, pure (measure.test.mjs).

/** The results by item: an item asked in more than one way has one row. */
export function together(results) {
  const by = new Map();
  for (const r of results) by.set(r.id, [...(by.get(r.id) ?? []), r]);
  return by;
}

const n = (x) => String(x).replace(".", ",");
const some = (count, one, more = one + "s") => `${count} ${count === 1 ? one : more}`;

/** One case: «8 statements (2 write) · 235 ms · 50,3 KB …: what was asked». */
export function caseOf(r) {
  const what = [];
  const opened = r.wholeKb === undefined ? (r.first?.statements ?? 0) : 0;
  if (opened > r.statements) what.push(`${opened} at this server's first`);
  if (r.write) what.push(`${r.write} write`);
  if (r.frame) what.push(`${r.frame} BEGIN and COMMIT`);
  const size =
    r.wholeKb === undefined
      ? `${n(r.kb)} KB${r.gzipKb > 100 ? ` (${n(r.gzipKb)} with gzip)` : ""}`
      : `${n(r.kb)} KB back${r.wholeKb > r.kb * 1.2 ? ` with the page's lists held, ${n(r.wholeKb)} with none` : ""}`;
  return [
    `${some(r.statements, "statement")}${what.length ? ` (${what.join(", ")})` : ""}`,
    `${n(r.ms < 10 ? r.ms : Math.round(r.ms))} ms`,
    `${size}${r.heldKb !== undefined && r.heldKb < r.kb * 0.8 ? `, ${n(r.heldKb)} when the page it lands on was held too` : ""}`,
    ...(r.outside ? [`${some(r.outside, "outside request")} (a local stand-in)`] : []),
  ].join(" · ");
}

/** An item's `now`: its slowest case first, each with what was asked. */
export const nowOf = (cases) =>
  [...cases]
    .sort((a, b) => b.ms - a.ms)
    .map((r) => `${caseOf(r)} — ${r.asked}`)
    .join("; ");
