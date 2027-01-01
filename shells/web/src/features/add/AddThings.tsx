"use client";
/**
 * The add, instant (Q-265 (a); his W-57: «veloce, istantaneo, senza attese»): the kit
 * `AddTile` (PAT-109) over the things the page brought — no read when it opens, no skeleton —
 * ranked «Adesso» for the spot's minute on the phone (`rankNow`, PAT-42) and searched there
 * (PAT-41). A pick logs by the one verb (`logPick` → `logThing`, PAT-60): the toast says it
 * with «Annulla»; one a tap cannot log (no value yet, a sleep) opens its form, as before.
 * «+» with a name typed logs a meal «stima» of that name at once, its box open (FD-92, Q-277 (a),
 * drawn first as a round); with no `make`, no «+».
 */
import { useMemo, useRef, useTransition } from "react";
import {
  AddTile,
  NO_HELD,
  ShutBox,
  storedOnce,
  useHeld,
  type AddResult,
  type Held,
} from "@lifeos/kit";
import { disusedChips, disusedFilter } from "@lifeos/core/catalog/disused";
import { isTraining, rankNow, thingFacts } from "@lifeos/core/things/things";
import { common } from "@/i18n/common";
import { add as W } from "@/i18n/add";
import { repeat as REPEAT } from "@/i18n/repeat";
import { usePending } from "./pending";
import { askField, sayOf } from "@/features/day/day-toast";
import { addOnce } from "@/features/add/one-add";
import { undoOf, type AddThing, type Made, type Picked, type Tap } from "./things-view";
import { withScores, type DayScore } from "./day-bound";
import { whole, type Vote, type VoteWords } from "./votes";

export type AddPick = {
  pick: (
    key: string,
    day: string,
    minute: number | null,
    block?: undefined,
    tap?: Tap,
  ) => Promise<Picked>;
  /** «Annulla» of a pick: its token reverted (PAT-21, Q-544 (a)). */
  revert: (token: string) => Promise<boolean>;
  /** «+» with a name: a meal «stima» at the spot's minute (Q-277 (a)). */
  make?: (name: string, day: string, minute: number | null, tap?: Tap) => Promise<Picked>;
  /** A routine or an exercise: its session starts and the gym opens; a refusal, else it goes
   *  (Q-296 (a)), given the session's id. None (the device's day with no network, W-237): they are not offered. */
  start?: (key: string, made?: string) => Promise<string | null>;
};

/** A thing's filter chip: its type, the routines and exercises one, «Allenamenti» (Q-296 (a)). */
const TRAIN_CHIP = "train";
const chipOf = (t: AddThing) => (isTraining(t) ? TRAIN_CHIP : t.type);

/** The add as a page hands it: its things less what this phone already holds (DT-62). */
export type HeldAdd<Left extends string> = Omit<
  Parameters<typeof AddThings>[0],
  "things" | "voti" | Left
  // the scores taken where the things are, not when the add opens: else never held (DT-62)
> & {
  things: Held<AddThing>;
  /** The things' scores apart: the criteria's words, the numbers (`votes.ts`). */
  words: Held<VoteWords>;
  votes: Held<Vote>;
  voti?: Held<DayScore>;
};

/** The add's things with their scores, and the kinds' on the day: taken where the page is drawn. */
export function useAddThings(
  add:
    | HeldAdd<never>
    | HeldAdd<"onClose">
    | HeldAdd<"onClose" | "rankAt" | "at">
    | undefined,
) {
  const things = useHeld(add?.things ?? NO_HELD);
  const words = useHeld(add?.words ?? NO_HELD);
  const votes = useHeld(add?.votes ?? NO_HELD);
  const scores = useHeld(add?.voti ?? NO_HELD);
  return {
    things: useMemo(() => whole(things, words, votes), [things, words, votes]),
    scores,
  };
}

export function AddThings({
  things: sent,
  voti: scores,
  pins,
  day,
  drawnToday = false,
  rankAt,
  at,
  acts,
  onClose,
  onShut,
  onPicked,
}: {
  things: readonly AddThing[];
  /** A kind's score on the day shown (Q-291 (a)), apart from the held things (DT-62, task 6). */
  voti?: readonly DayScore[];
  /** His preferiti, as thing keys, in his order (the dock's pins). */
  pins: readonly string[];
  day: string;
  /** The day was today when the page was drawn (`Tap`). */
  drawnToday?: boolean;
  /** The minute «Adesso» ranks for: now, or the empty time's. */
  rankAt: number;
  /** The minute a pick is logged at: null = now (the day's head). */
  at: number | null;
  acts: AddPick;
  onClose?: () => void;
  /** Its own «×» shut it: the row that opened it takes it away (W-140). */
  onShut?: () => void;
  /** A pick logged: the dock's add sinks to its search row (his W-119, Q-382 (a)). */
  onPicked?: () => void;
}) {
  const [busy, start] = useTransition();
  const pending = usePending();
  // the day's toast: «Annulla» stays after «×» shuts the add, and once the day is turned
  const say = sayOf(day);
  const starts = !!acts.start;
  // the session each thing begins: tapped again after a lost answer, one (ADR-0070)
  const begun = useRef<Record<string, { current: string }>>({});
  const things = useMemo(
    () => withScores(starts ? sent : sent.filter((t) => !t.starts), scores),
    [sent, scores, starts],
  );
  const results = useMemo(
    () =>
      rankNow(things, rankAt, pins).map((t) => ({
        id: t.key,
        name: t.name,
        ...(t.aliases ? { aliases: t.aliases } : {}),
        type: chipOf(t),
        ...disusedChips(t),
        ...thingFacts(t, rankAt, pins),
        thing: t,
        // the Library's shut row (Q-291 (a), his 4 Dec «usa lo stesso codice»): the kit's one
        // `ShutBox`, at the Library's `SHUT_ROW`, with no toggle: a tap logs
        node: <ShutBox entry={t.entry} />,
      })),
    [things, rankAt, pins],
  );
  const types = (Object.keys(W.inPlace.types) as (keyof typeof W.inPlace.types)[])
    .filter((k) => things.some((t) => chipOf(t) === k))
    .map((k) => ({ key: k, label: W.inPlace.types[k] }));
  /** A pick's «Annulla»: off the rail, its rows reverted (Q-544 (a)). */
  const undoPick = (m: Made) => {
    const undo = undoOf(acts.revert, m);
    return (
      undo &&
      (() => {
        pending?.drop([m.id]);
        return undo();
      })
    );
  };
  /** The thing logged, asked by its own id (`oneAdd`); a refusal is a no. */
  const made = async (
    what: Parameters<typeof addOnce>[0],
    send: (tap: Tap) => Promise<Picked>,
  ) => {
    const p = await addOnce(what, (id) => send({ id, drawnToday }));
    return p && "id" in p ? p : null;
  };
  /** Logged: its box opens on the rail, lit, its amount ready (Q-382 (a)); said with «Annulla». */
  const logged = (name: string, m: Made) => {
    pending?.open(m.id);
    say({ text: name + " · " + W.inPlace.logged, undo: undoPick(m) });
  };
  const pick = (r: AddResult & { thing: AddThing }) => {
    // a routine or an exercise: the session starts, the server opens the gym (Q-296 (a))
    if (r.thing.starts && acts.start) {
      const go = acts.start;
      const { key } = r.thing;
      const session = (begun.current[key] ??= { current: "" });
      const ask = (id: string) => go(key, id);
      const no = (text: string) => say({ text });
      start(async () => void (await storedOnce(session, ask, no, REPEAT.unanswered)));
      return;
    }
    // drawn at once, before the transition: the rail has it in the tap's frame (Q-265 (a))
    const tmp =
      pending && r.thing.ahead
        ? pending.put({ day, minute: at, entry: r.thing.voce ?? r.thing.entry })
        : null;
    onPicked?.();
    start(async () => {
      const { key } = r.thing;
      const why = await askField(
        () => made([key, day, at], (tap) => acts.pick(key, day, at, undefined, tap)),
        (m) => {
          // on another day than the page's: not on its rail
          if (tmp) pending!.settle(tmp, m.day ? null : m.id);
          logged(r.name, m);
        },
      );
      if (why === null) return;
      if (tmp) pending!.settle(tmp, null);
      say({ text: why });
    });
  };
  const make = acts.make
    ? (name: string) =>
        askField(
          () => made(["make", name, day, at], (tap) => acts.make!(name, day, at, tap)),
          (m) => {
            logged(name, m);
            onClose?.();
          },
        )
    : undefined;
  return (
    <AddTile
      results={results}
      types={types}
      // what he hardly uses, out until this is on or the search names it (MOD-20)
      filters={disusedFilter(things, common.list.disused)}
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
      {...(onShut ? { onShut } : {})}
    />
  );
}
