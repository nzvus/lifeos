"use client";
/**
 * The add, instant (Q-265 (a); his W-57: «veloce, istantaneo, senza attese»): the kit
 * `AddTile` (PAT-109) over the things the page brought — no read when it opens, no skeleton —
 * ranked «Adesso» for the spot's minute on the phone (`rankNow`, PAT-42) and searched there
 * (PAT-41). A pick logs by the one verb (`logPick` → `logThing`, PAT-60): the toast says it
 * with «Annulla»; one a tap cannot log (no value yet, a sonno) opens its form, as before.
 * «+» with a name typed logs a pasto «stima» of that name at once, its box open (FD-92, Q-277 (a),
 * drawn first as a round); with no `make`, no «+».
 */
import { useMemo, useTransition } from "react";
import { AddTile, Box, useToast, type AddResult } from "@lifeos/kit";
import { rankNow, thingFacts } from "@/core/things/things";
import { add as W } from "@/i18n/add";
import { usePending } from "./pending";
import type { AddThing, Picked } from "./things-view";

export type AddPick = {
  pick: (key: string, day: string, minute: number | null) => Promise<Picked>;
  remove: (id: string) => Promise<boolean>;
  /** «+» with a name: a pasto «stima» at the spot's minute (Q-277 (a)). */
  make?: (name: string, day: string, minute: number | null) => Promise<Picked>;
};

export function AddThings({
  things,
  pins,
  day,
  rankAt,
  at,
  acts,
  onClose,
}: {
  things: readonly AddThing[];
  /** His preferiti, as thing keys, in his order (the dock's pins). */
  pins: readonly string[];
  day: string;
  /** The minute «Adesso» ranks for: now, or the empty time's. */
  rankAt: number;
  /** The minute a pick is logged at: null = now (the day's head). */
  at: number | null;
  acts: AddPick;
  onClose?: () => void;
}) {
  const [busy, start] = useTransition();
  const own = useToast();
  const pending = usePending();
  // the page's toast when it keeps one: «Annulla» stays after «×» shuts the add
  const say = pending?.say ?? own.say;
  const results = useMemo(
    () =>
      rankNow(things, rankAt, pins).map((t) => ({
        id: t.key,
        name: t.name,
        ...(t.aliases ? { aliases: t.aliases } : {}),
        type: t.type,
        ...thingFacts(t, rankAt, pins),
        thing: t,
        // the Elenco's shut row (Q-291 (a), his 4 Dec «usa lo stesso codice»): the props
        // `PlanBox` gives its `ThingBox` shut — bands, the icon tile — with no toggle: a tap logs
        node: (
          <Box entry={t.entry} density="row" rail={false} lead="shut" bands doors={[]} />
        ),
      })),
    [things, rankAt, pins],
  );
  const types = (Object.keys(W.inPlace.types) as (keyof typeof W.inPlace.types)[])
    .filter((k) => things.some((t) => t.type === k))
    .map((k) => ({ key: k, label: W.inPlace.types[k] }));
  const pick = (r: AddResult & { thing: AddThing }) => {
    // drawn at once, before the transition: the rail has it in the tap's frame (Q-265 (a))
    const tmp =
      pending && r.thing.ahead
        ? pending.put({ day, minute: at, entry: r.thing.voce ?? r.thing.entry })
        : null;
    start(async () => {
      const p = await acts.pick(r.thing.key, day, at).catch(() => null);
      const id = p && "id" in p ? p.id : null;
      if (tmp) pending!.settle(tmp, id);
      if (id)
        say(r.name + " · " + W.inPlace.logged, async () => {
          pending?.drop([id]);
          return acts.remove(id);
        });
      else if (r.thing.href) window.location.assign(r.thing.href);
      else say(W.inPlace.failed);
    });
  };
  const make = acts.make
    ? async (name: string) => {
        const p = await acts.make!(name, day, at).catch(() => null);
        const id = p && "id" in p ? p.id : null;
        if (!id) return W.inPlace.failed;
        pending?.open(id);
        say(name + " · " + W.inPlace.logged, async () => {
          pending?.drop([id]);
          return acts.remove(id);
        });
        onClose?.();
        return null;
      }
    : undefined;
  return (
    <>
      <AddTile
        results={results}
        types={types}
        sorts={W.sorts}
        onPick={pick}
        busy={busy}
        {...(make ? { onMake: make } : {})}
        words={{
          add: W.inPlace.title,
          search: W.search.label(things.length),
          name: W.inPlace.name,
          close: W.inPlace.close,
          none: W.inPlace.none,
        }}
        {...(onClose ? { onClose } : { defaultOpen: true })}
      />
      {pending ? null : own.toast}
    </>
  );
}
