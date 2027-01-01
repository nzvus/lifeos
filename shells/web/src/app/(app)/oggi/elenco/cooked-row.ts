/** What the Elenco's row of a food says of the dish it was cooked from (Q-693 (a)). Pure. */
import type { CookedFood } from "@lifeos/core/food/cook";
import { inLibrary } from "@lifeos/core/kinds/catalog";
import type { LibraryRow } from "@/features/library/library";

export const withDish = (row: LibraryRow, c: CookedFood | undefined): LibraryRow =>
  c
    ? {
        ...row,
        cooked: {
          name: c.name,
          grams: c.grams,
          ...(c.live ? { href: inLibrary("pasti", c.recipeId) } : {}),
          ...(c.changed ? { changed: true } : {}),
        },
      }
    : row;
