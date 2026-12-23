/**
 * A line of a meal before it is one (Q-291 (a)): its name, what a tap adds, its score, in the
 * cells of the line it becomes (`IngredientTable`), no box in the box.
 */
import { RowScore } from "./Box";
import type { CriteriaData } from "./Score";

export function LineCells({
  name,
  value,
  score,
}: {
  name: string;
  value?: string | null | undefined;
  score?: CriteriaData | undefined;
}) {
  return (
    <span className="k-itable voted" role="table">
      <span className="k-irow" role="row">
        <span className="k-iname" role="cell">
          <span className="k-clip">{name}</span>
        </span>
        <span className="k-iqty" role="cell">
          <span className="k-iamount fixed">{value ?? ""}</span>
        </span>
        <span className="k-ivoto" role="cell">
          {score && <RowScore score={score} />}
        </span>
      </span>
    </span>
  );
}
