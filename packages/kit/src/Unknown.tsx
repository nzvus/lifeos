/**
 * Unknown (PAT-55, PAT-103): what is not known because its coverage is below its threshold
 * (MOD-41, PRD-23), in the drawing that would stand there, dashed and empty — a judgement's mark
 * and number (`Judge`), or, with a `name`, a measure's name, number and bar (`MeasureTree`). What
 * is missing is said to a screen reader only.
 */
import { unknownWords } from "./why";

export function Unknown({
  missing,
  name,
}: {
  missing: readonly string[];
  name?: string;
}) {
  const w = unknownWords(missing);
  const said = [w.word, w.missing].filter(Boolean).join(". ");
  if (name !== undefined)
    return (
      <div className="k-tree k-missing" role="img" aria-label={name + ": " + said}>
        <span className="k-thead">
          <span className="nm">{name}</span>
          <b className="n">—</b>
        </span>
        <span className="k-tb" />
      </div>
    );
  return (
    <span className="k-judge k-missing" role="img" aria-label={said}>
      <span className="k-st" />
      <b className="k-num b2">—</b>
    </span>
  );
}
