/**
 * Unknown (PAT-55, PAT-103): what is not known because its coverage is below its threshold
 * (MOD-41, PRD-23), in the drawing that would stand there, dashed and empty — a judgement's mark
 * and number (`Judge`), or, with a `name`, a measure's name, number and bar (`MeasureTree`). What
 * is missing is said to a screen reader only. `tile`: in a tile of its own, where it stands alone
 * in a section (VIS-111).
 */
import { DrawnTile } from "./InfoTile";
import { unknownWords } from "./why";

export function Unknown({
  missing,
  name,
  tile,
}: {
  missing: readonly string[];
  name?: string;
  tile?: true;
}) {
  const w = unknownWords(missing);
  const said = [w.word, w.missing].filter(Boolean).join(". ");
  const drawn =
    name !== undefined ? (
      <div className="k-tree k-missing" role="img" aria-label={name + ": " + said}>
        <span className="k-thead">
          <span className="nm">{name}</span>
          <b className="n">—</b>
        </span>
        <span className="k-tb" />
      </div>
    ) : (
      <span className="k-judge k-missing" role="img" aria-label={said}>
        <span className="k-st" />
        <b className="k-num b2">—</b>
      </span>
    );
  return tile ? <DrawnTile>{drawn}</DrawnTile> : drawn;
}
