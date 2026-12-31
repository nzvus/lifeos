/**
 * The archived things as rows of the Elenco (Q-465 (D1), MOD-20): an ingrediente or a pasto under
 * «Disusati»; a marca, a confezione and a ricetta in the box of what they hang from, while that one
 * is there (RI-08, RI-09, MA-07, CO-06 of W-286): one that went with its marca comes back with it.
 */
import type { Archived } from "@lifeos/core/catalog/archived";
import { areaSlug, catalogType, typeSlug } from "@lifeos/core/kinds/catalog";
import type { LibraryRow } from "@/features/library/library";

/**
 * An archived thing's row: its name and uses, with the bin; its verbs only the archive's two,
 * «Ripristina» and «Elimina» (Q-466 (a)).
 */
export function archivedRow(a: Archived): LibraryRow {
  const t = catalogType(a.catalog)!;
  return {
    key: "archived:" + a.id,
    name: a.name,
    sub: "",
    uses: a.uses,
    values: {},
    disused: true,
    archived: true,
    obj: {
      type: t.key,
      id: a.id,
      typeName: t.name,
      verbs: ["restore", "delete"],
      newHref: `/${areaSlug(t)}/${typeSlug(t)}/nuovo`,
    },
  };
}

/** The rows, each with what was archived of it; one with nothing archived is as it was. Pure. */
export function withGone(rows: LibraryRow[], shelved: readonly Archived[]): LibraryRow[] {
  const under = new Map<string, Archived[]>();
  for (const a of shelved)
    if (a.parentId) under.set(a.parentId, [...(under.get(a.parentId) ?? []), a]);
  if (under.size === 0) return rows;
  return rows.map((r) => {
    const gone = [
      ...(under.get(r.obj?.id ?? "") ?? []),
      // a confezione says its marca, as everywhere it stands away from it
      ...(r.products ?? []).flatMap((p) =>
        (under.get(p.id ?? "") ?? []).map((k) => ({
          ...k,
          name: p.name + " · " + k.name,
        })),
      ),
    ];
    return gone.length ? { ...r, gone: gone.map(archivedRow) } : r;
  });
}
