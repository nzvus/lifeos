"use client";
/**
 * A meal's «+ ingrediente» (PAT-109; W-117 «va uniformato tutto»): the kit's `AddTile` with the
 * add's own foods, ranked «Adesso» (PAT-42), each result the line it becomes — name · what a tap
 * adds · score, the line's own cells, no box in the box (Q-291 (a), Q-272 (a), VIS-04). One piece
 * for every place a line is added: an entry's open box on Today, a meal's band and a new meal's
 * first food in the Library (one-collection tasks 6b). The place adds only what is its own: what a
 * pick does.
 */
import { useEffect, useState } from "react";
import { AddTile, RowScore, type BoxEntry } from "@lifeos/kit";
import { disusedChips, disusedFilter } from "@lifeos/core/catalog/disused";
import { LINE_TYPES, rankNow, thingFacts, type Thing } from "@lifeos/core/things/things";
import { add } from "@/i18n/add";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";

const W = add.inPlace;

/**
 * The line's own cells (Q-291 (a), Q-272 (a)): name · what a tap adds · score, as the line it
 * becomes — no box in the box. Also a meal offered as a parent inside a meal's box (Q-380 (a)).
 */
export function LineCells({
  name,
  value,
  score,
}: {
  name: string;
  value?: string | null | undefined;
  score?: BoxEntry["score"] | undefined;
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

export type LineFood = Pick<
  Thing,
  "key" | "id" | "name" | "type" | "uses" | "disused"
> & {
  entry: BoxEntry;
};

/** The minute now, «Adesso»'s rank when the place gives none. */
const nowMinute = () => new Date().getHours() * 60 + new Date().getMinutes();

export function LineAdd({
  cibi: foods,
  rankAt,
  onPick,
  onClose,
  busy = false,
  search = food.meal.ingredients.find,
}: {
  cibi: readonly LineFood[];
  /** The minute its foods are ranked for: the entry's own time; none, now. */
  rankAt?: number | undefined;
  onPick: (c: LineFood) => void;
  /** Shut by the place's own «+» (it unmounts it). */
  onClose: () => void;
  /** The foods on their way (read when it opens), or a pick on its way. */
  busy?: boolean;
  /** The search's words: «Cerca un ingrediente», or the first food of a new meal. */
  search?: string;
}) {
  const at = rankAt ?? nowMinute();
  return (
    <AddTile
      results={rankNow(foods, at).map((t) => ({
        id: t.key,
        name: t.name,
        type: t.type,
        ...disusedChips(t),
        ...thingFacts(t, at),
        thing: t,
        node: <LineCells name={t.name} value={t.entry.value} score={t.entry.score} />,
      }))}
      types={LINE_TYPES.filter((k) => foods.some((t) => t.type === k)).map((k) => ({
        key: k,
        label: W.types[k],
      }))}
      // what he hardly uses, out until this is on (MOD-20, Q-300 (a))
      filters={disusedFilter(foods, common.list.disused)}
      sorts={add.sorts}
      busy={busy}
      onPick={(r) => onPick(r.thing)}
      words={{
        add: food.meal.ingredients.add,
        search,
        name: W.name,
        close: W.close,
        none: W.none,
      }}
      onClose={onClose}
      // a new food is made in the Library's foods (its head makes in place)
      makeHref="/cibo/elenco?vista=cibi"
    />
  );
}

/** What a place that reads its foods on open is given: the read (`VerbServer.food.lines`). */
export type ReadLines = () => Promise<{ cibi: LineFood[]; rankAt: number }>;

/**
 * `LineAdd` where the page did not send the foods (the Library, W-10): mounted when «+» opens it,
 * it reads them then, busy until they come (as a box reads its details on open).
 */
export function LineAddRead({
  read,
  busy = false,
  ...rest
}: Omit<Parameters<typeof LineAdd>[0], "cibi" | "rankAt"> & { read: ReadLines }) {
  const [got, setGot] = useState<Awaited<ReturnType<ReadLines>> | null>(null);
  useEffect(() => {
    let on = true;
    void read().then((r) => on && setGot(r));
    return () => {
      on = false;
    };
  }, [read]);
  return (
    <LineAdd
      {...rest}
      cibi={got?.cibi ?? []}
      rankAt={got?.rankAt}
      busy={busy || got === null}
    />
  );
}
