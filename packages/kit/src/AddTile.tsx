"use client";
/**
 * AddTile (PAT-109; his 30 Nov §8: «un tipo generale per le tile di aggiunta… tile di + che si
 * trasforma in tile di ricerca con tile di risultati»; W-57). One piece for every add: shut, a
 * «+» tile at the head of what it adds to (VIS-110); a tap turns it, in place, into a list's head
 * (`ListHead`: the search, then «+» that makes what is typed, then «×» that shuts it), the type
 * chips under it when more than one type can come (PAT-43), and the results under them — each
 * the caller's own closed box (PAT-30), in the caller's order («Adesso», PAT-42), the ones the
 * search matches best first (`find.ts`, PAT-41); ten, then «+10» (PAT-40). A tap on a result is
 * the caller's (PAT-60: it logs). «+ Nuovo» sits at the head, not as the last result: no action
 * at a list's end (VIS-110), as every list's head (W-21). The kit knows no type (PAT-81): the
 * results, the chips, the words and the calls are the caller's. Extracted from the add on Oggi
 * (`AddPanel`), the Elenco's heads (`ListHead`, `SortChips`) and `Find` (proposal §12, S3). Its
 * look is the Elenco's list (his «yc» on Q-274 (a)): 12 px between head, chips and results, and
 * «nothing found» a tile (rule 04); the Elenco keeps its own head, the same `ListHead`.
 */
import { useState, type ReactNode } from "react";
import { fold, matchScore, type Findable } from "./find";
import { Glyph } from "./Glyph";
import { InfoTile } from "./InfoTile";
import { List } from "./List";
import { ListHead } from "./ListHead";

export type AddResult = Findable & {
  /** The type it is, for the chips («food», «kind»). */
  type: string;
  /** Its own closed box, drawn by the caller. */
  node: ReactNode;
};

/**
 * The results shown: of the type picked, those the search matches; nothing typed, all of them in
 * the caller's order; typed, the best match first, then the caller's order. Pure.
 */
export function addResults<T extends AddResult>(
  results: readonly T[],
  query: string,
  type: string | null,
): T[] {
  const typed = fold(query).length > 0;
  return results
    .filter((r) => !type || r.type === type)
    .map((r, i) => ({ r, i, m: typed ? matchScore(query, r) : 1 }))
    .filter((x) => x.m > 0)
    .sort((a, b) => b.m - a.m || a.i - b.i)
    .map((x) => x.r);
}

export function AddTile<T extends AddResult>({
  results,
  types = [],
  onPick,
  onMake,
  words,
  defaultOpen = false,
  busy = false,
  onClose,
  makeHref,
}: {
  /** Every thing that can be added here, in the caller's order (its «Adesso»). */
  results: readonly T[];
  /** The type chips: shown only when more than one type can come. */
  types?: readonly { key: string; label: string }[];
  /** A result tapped: the caller adds it. */
  onPick: (r: T) => void;
  /** «+»: makes a new one with the name typed; a refusal, null when made, false to stay open. */
  onMake?: (name: string, type: string | null) => Promise<string | null | false>;
  /** The «+»'s word shut, the search's, the name's once «+» asks for one, «×», nothing found. */
  words: { add: string; search: string; name: string; close: string; none: string };
  /** Open from the start (the gallery, a spot that opens on its own). */
  defaultOpen?: boolean;
  /** A pick on its way: the results wait. */
  busy?: boolean;
  /**
   * Opened by the caller's own tile elsewhere (the day's «+» beside its date): the piece is
   * always open, has no «×» of its own, and the caller's tile shuts it (it unmounts it).
   */
  onClose?: () => void;
  /** Where a new one is made, when not in place: «+» is then a link (`ListHead`'s `addHref`). */
  makeHref?: string;
}) {
  const [open, setOpen] = useState(defaultOpen || onClose !== undefined);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<string | null>(null);
  // shut: the same «+» tile as every list's head, in its row (VIS-110)
  if (!open)
    return (
      <div className="k-listhead">
        <div className="k-hrow">
          <button
            type="button"
            className="k-chip k-hchip k-kinadd k-addshut"
            aria-label={words.add}
            aria-expanded={false}
            onClick={() => setOpen(true)}
          >
            <Glyph of={{ ui: "add" }} decorative />
          </button>
        </div>
      </div>
    );
  const shown = addResults(results, query, type);
  const shut = () => {
    setOpen(false);
    setQuery("");
    setType(null);
  };
  return (
    <section className="k-stack g3 k-addtile" aria-label={words.add}>
      <ListHead
        query={query}
        onQuery={setQuery}
        {...(onMake ? { onMake: (name: string) => onMake(name, type) } : {})}
        {...(makeHref !== undefined && !onMake ? { addHref: makeHref } : {})}
        words={{ search: words.search, add: words.add, name: words.name }}
        tiles={
          onClose ? undefined : (
            <button
              type="button"
              className="k-chip k-hchip"
              aria-label={words.close}
              aria-expanded={true}
              onClick={shut}
            >
              <Glyph of={{ ui: "close" }} decorative />
            </button>
          )
        }
      />
      {types.length > 1 && (
        <div className="k-hrow k-sortband" role="group" aria-label={words.search}>
          {types.map((t) => (
            <button
              key={t.key}
              type="button"
              className={"k-chip k-hchip" + (type === t.key ? " on" : "")}
              aria-pressed={type === t.key}
              onClick={() => setType(type === t.key ? null : t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 ? (
        <InfoTile text={words.none} />
      ) : (
        <List key={query + "|" + (type ?? "")} label={words.add}>
          {shown.map((r) => (
            <button
              key={r.id}
              type="button"
              className="k-pick"
              disabled={busy}
              onClick={() => onPick(r)}
            >
              {r.node}
            </button>
          ))}
        </List>
      )}
    </section>
  );
}
