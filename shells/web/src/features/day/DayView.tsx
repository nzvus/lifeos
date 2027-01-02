"use client";
/**
 * The day's items under Today's filters (find.md §4): the domain chips (the
 * boards' icons) and the state chips, each with its count, «Azzera» when
 * any is on; then the timeline and the untimed items, both filtered. The
 * choice is remembered in this browser (a convenience: it may be lost).
 *
 * Each row's intent (tick, skip, put back, remove) goes to the server
 * actions the page passes; then one toast for 5 s says what happened, with
 * «Annulla» (content.md §4). A removed row leaves at once and comes back if
 * the server says no.
 */
import type { SetActions } from "./set-fix";
import { food } from "@/i18n/food";
import { dayWays, waysOf } from "./day-ways";
import { called } from "./called";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  F,
  ICONS,
  type BoxEntry,
  type GlyphOf,
  type NutrientsData,
  NO_HELD,
  saveTyped,
  useGo,
  useHeld,
  useUndos,
  type Held,
  Choices,
  OnRail,
  Group,
  Key,
  Say,
} from "@lifeos/kit";
import type { PlanRow } from "./block-items";
import { EntryRow, type Brands, type RowIntent } from "./EntryRow";
import type { Details } from "./details";
import type { ClockFor } from "./entry-clock";
import {
  NONE,
  STATUS_LABEL,
  facets,
  matches,
  restore,
  toggle,
  type Facet,
  type Selection,
  type Status,
} from "./filter";
import { Timeline, type Part } from "./Timeline";
import { mealRoleAt, type RoleBounds } from "@lifeos/core/kinds/role";
import { MEAL_ROLE_WORDS } from "./words";
import { WaterRow, type Water } from "./WaterRow";
import { AddThings, useAddThings, type HeldAdd } from "@/features/add/AddThings";
import { isLine } from "@lifeos/core/things/things";
import { pendingRows, usePending } from "@/features/add/pending";
import { tapPlanned, type PlanLog } from "./plan-tap";
import { askField, askOf, sayOf } from "./day-toast";
import { addOnce } from "@/features/add/one-add";
import type { Asked } from "@lifeos/core/sync/asked";
import { askOnce } from "./ask-once";
import { kept } from "./kept";
import { servedWords } from "./servings";
import type { RepeatActions } from "./repeat";
import type { RepeatRow } from "./repeat-row";
import { useShelf, type ToLibrary } from "./use-shelf";
import { repeat as REPEAT } from "@/i18n/repeat";

type Row = BoxEntry &
  RepeatRow & {
    id: string;
    status: Status;
    l0?: NutrientsData | null;
    details?: Details | null;
    /** A session in progress (features/day/present `isRunning`). */
    running?: boolean;
    /** A planned's ritmo or blocco (`fromTag`): the first tile of its action row. */
    origin?: { t: string; href: string } | null;
    /** A session: «Inizia» instead of «Fatto». */
    session?: boolean;
    /** A meal or intake: its multiplier ("1" when none), set by −/+ when open. */
    servings?: string | null;
    plate?: number;
    /** Meals of one role together: the entries inside, and where to add one more. */
    addHref?: string;
  };

/** A write saved: its «Annulla» token (PAT-21, Q-544 (a)); null when not saved. */
type Saved = { undo: string | null; doubt?: string } | null;

export type DayActions = PlanLog & {
  /** «Annulla» of any write below: the token it answered, its rows put back. */
  revert: (token: string) => Promise<boolean>;
  /** Planned ↔ done or skipped: the status it had and its undo, null when not saved. */
  changeStatus: (
    id: string,
    status: Status,
  ) => Promise<{ was: Status; undo: string | null } | null>;
  removeEntry: (id: string) => Promise<Saved>;
  /** A day only its repeat fills, taken out of it, by its blocco (PL-44). */
  skipRepeat?: (blockId: string, day: string, by: Asked) => Promise<Saved>;
  /** −/+ on an open meal. */
  setServings: (id: string, servings: string) => Promise<Saved>;
  /** «Togli i previsti»: the ids that went to the trash, and the undo. */
  removePlanned: (ids: string[]) => Promise<{ gone: string[]; undo: string | null }>;
  /** «Nell'Elenco» on a food voce (W-56, Q-263 (a)): what it did or why not, and its undo. */
  repeat?: RepeatActions | undefined;
  toLibrary?: ToLibrary;
  /** «tieni le 20:00»: the planned time back on an entry ticked done; its time and undo. */
  swapTime?: (id: string) => Promise<{ at: string; undo: string | null } | null>;
  /** An entry's time from the timeline (his §241 (j)). */
  setTime?: (id: string, minute: number | null) => Promise<Saved>;
  /** One end of a span (a sleep's bed or wake, Q-387 (a)). */
  setEnd?: (id: string, end: "start" | "end", minute: number) => Promise<Saved>;
  /** His hours for an entry's time, read when its clock opens (Q-493 C3): 24 shares, or none. */
  band?: (id: string, which: "time" | "start" | "end") => Promise<number[] | null>;
  /** A food added to an entry, a line taken out (his §261). */
  addLine?: (
    id: string,
    key: string,
    quantity?: number,
    /** Its id, made here (`one-add.ts`). */
    line?: string,
  ) => Promise<Saved>;
  removeLine?: (id: string, lineId: string) => Promise<Saved>;
  setLineQuantity?: (id: string, lineId: string, quantity: number) => Promise<Saved>;
  /** A line on another brand and pack (Q-238 (a)). */
  setLineBrand?: (
    id: string,
    lineId: string,
    key: string,
    format: string | null,
    preps?: readonly string[] | null,
  ) => Promise<Saved>;
  /** A voce on another ricetta of its dish (Q-695 (a)). */
  setWay?: (id: string, wayId: string) => Promise<Saved>;
  /** A session's set changed on its cube, its times kept (W-129 (23), ACT-13, TR-13). */
  serie?: SetActions;
  /** One stored number of an entry changed on its tile (his §311). */
  saveEntryNum?: (id: string, field: string, value: number | null) => Promise<Saved>;
  /** An entry's note typed in its band (Q-387 (a)). */
  saveEntryNote?: (id: string, note: string) => Promise<Saved>;
  /** A yes/no or a choice of an entry changed on its tile (Q-386 (a)). */
  saveEntryChoice?: (
    id: string,
    field: string,
    value: string | boolean | null,
  ) => Promise<Saved>;
};

const DONE_WORDS: Record<Status, string> = {
  done: "segnato fatto",
  skipped: "saltato",
  planned: "di nuovo tra i previsti",
};
const KEY = "lifeos.oggi.filters";
const FAM_ORDER = Object.keys(ICONS.domains);

export function DayView({
  rows: heldRows,
  untimed: heldUntimed,
  now,
  actions,
  water: heldWater,
  fromPlan = [],
  arrived = null,
  opens,
  clock,
  brands: heldBrands,
  add,
}: {
  /** The add in place on an empty time (Q-58 (a)): the things the page brought (Q-265 (a)). */
  add?: HeldAdd<"onClose" | "rankAt" | "at">;
  /** Each food's brands and their packs, by food id: a line's drop-down (Q-238 (a)). */
  brands?: Held<readonly [string, Brands[string]]>;
  /** The day's entries, timed and not, and its water: held lists too (DT-62, task 2). */
  rows: Held<Row & { minute: number }>;
  untimed: Held<Row>;
  now: { minute: number; label: string } | null;
  actions: DayActions;
  /** The day's water, one box in the timeline; its drinks are not rows. */
  water?: Held<Water>;
  /** What the Piano still plans (block-items, PL-40): shown with no filter on, each a link. */
  fromPlan?: PlanRow[];
  /** A thing logged from ⊕ or a meal's «Registra» (capture.md §6): its toast on arrival, with
   *  «Annulla» when the address brought its token (Q-544 (a)). */
  arrived?: { text: string; undo?: string | null } | null;
  /** The row the address asks for (`?apri=`, `band/door`): open, in sight, whatever the filter. */
  opens?: string;
  /** The parts of the day (UI-77): the day, whether it is over, its boundary, the
   *  person's meal-role bounds and the roles already eaten (what a gap offers). */
  clock?: {
    date: string;
    gone: boolean;
    boundaryMin: number;
    roleBounds: RoleBounds;
    roles: string[];
  };
}) {
  const go = useGo();
  const { things, scores } = useAddThings(add);
  // the foods an entry's open box adds from (his §261): the add's own rows (PAT-109, S5)
  const foods = useMemo(() => things.filter(isLine), [things]);
  const waysBy = useMemo(() => waysOf(things), [things]);
  const allRows = useHeld(heldRows);
  const allUntimed = useHeld(heldUntimed);
  const water = useHeld(heldWater ?? NO_HELD)[0] ?? null;
  const brandList = useHeld(heldBrands ?? NO_HELD);
  const brands: Brands = useMemo(() => Object.fromEntries(brandList), [brandList]);
  // an answer that comes after the day has ended brings the next one: what is typed here is saved
  useLayoutEffect(() => saveTyped, [clock?.date]);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  // a pick's entry drawn before the server answers, until its row is here (Q-265 (a), PAT-60)
  const pending = usePending();
  const have = new Set([...allRows, ...allUntimed].map((r) => r.id));
  const early = pendingRows(
    pending?.list ?? [],
    clock?.date ?? "",
    clock?.gone ? null : (now?.minute ?? null),
    have,
    (m) => (clock ? mealRoleAt(m, clock.roleBounds) : ""),
    // a day to come: neither gone nor going
    !!clock && !clock.gone && !now,
  );
  useEffect(() => {
    const arrived = (pending?.list ?? []).flatMap((p) =>
      p.id && have.has(p.id) ? [p.id] : [],
    );
    if (arrived.length) pending!.drop(arrived);
  });
  const rows = [...allRows, ...early.timed].filter((r) => !gone.has(r.id));
  const untimed = [...allUntimed, ...early.untimed].filter((r) => !gone.has(r.id));
  const [say, ask] = [sayOf(clock?.date), askOf(clock?.date)];
  const keep = useUndos();
  // Once: the toast of what ⊕ ticked, and the address without `?fatto=` (a reload says nothing).
  useEffect(() => {
    if (!arrived) return;
    say({ text: arrived.text, ...back(arrived.undo ?? null) });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  /** The toast's «Annulla» for a write's token (PAT-21, Q-544 (a)); `then` once put back. */
  const back = (token: string | null, then?: () => void) =>
    token
      ? {
          undo: async () => {
            const done = await actions.revert(token);
            if (done) then?.();
            return done;
          },
        }
      : {};
  const hide = (id: string, on: boolean) =>
    setGone((g) => {
      const next = new Set(g);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // a repeat's row has no entry yet: its day is skipped, by its blocco (`block-items`)
  const skip = (block: string, day: string) =>
    askOnce(kept.skips, block + day, { lost: [] }, "", async (by) =>
      actions.skipRepeat ? actions.skipRepeat(block, day, by) : null,
    );
  const act = async (r: Row, intent: RowIntent) => {
    if (intent === "remove") {
      hide(r.id, true);
      const [, block] = r.id.split("block:");
      const gone = await ask(() =>
        block ? skip(block, clock?.date ?? "") : actions.removeEntry(r.id),
      );
      if (!gone) return hide(r.id, false);
      return say({
        text: r.comesBack ? REPEAT.skipped(called(r)) : "«" + called(r) + "» eliminato",
        ...back(gone.undo, () => hide(r.id, false)),
      });
    }
    const changed = await ask(() => actions.changeStatus(r.id, intent));
    if (!changed) return;
    // a reminder done: its box opens where its number is typed (W-283)
    if (intent === "done" && r.asks) pending?.open(r.id);
    // Ticked done today from a planned time: it took now; the toast offers the planned one.
    const swap = actions.swapTime;
    const offer =
      intent === "done" &&
      changed.was === "planned" &&
      now &&
      r.time &&
      r.time !== now.label
        ? r.time
        : null;
    say({
      text:
        "«" +
        called(r) +
        "» " +
        DONE_WORDS[intent] +
        (offer ? " alle " + now!.label : ""),
      ...back(changed.undo),
      ...(offer && swap
        ? {
            alt: {
              label: "tieni le " + offer,
              run: async () => {
                const swapped = await ask(() => swap(r.id));
                if (swapped)
                  say({
                    text: "«" + called(r) + "» alle " + swapped.at,
                    ...back(swapped.undo),
                  });
              },
            },
          }
        : {}),
    });
  };
  // −/+ on an open meal (FOOD-47): saved at once, the toast says the new multiplier with Undo.
  const serve = async (r: Row, servings: string) => {
    const done = await ask(() => actions.setServings(r.id, servings));
    if (done)
      say({
        text: "«" + called(r) + "» " + servedWords(servings, r.plate),
        ...back(done.undo),
      });
    return !!done;
  };
  // An ingredient's amount typed in its open box (his §261): saved, «Annulla» puts it back.
  const reline = async (
    r: Row,
    lineId: string,
    name: string,
    quantity: number,
    shown: string,
  ): Promise<string | null> => {
    if (!actions.setLineQuantity) return null;
    return askField(
      () => actions.setLineQuantity!(r.id, lineId, quantity),
      (done) => say({ text: "«" + name + "» " + shown, ...back(done.undo) }),
    );
  };
  // A line on another brand and pack (Q-238 (a)): saved, «Annulla» puts back the line it was.
  const rebrand = async (
    r: Row,
    lineId: string,
    name: string,
    key: string,
    format: string | null,
    preps: readonly string[] | null,
    label: string,
    quiet = false,
  ): Promise<string | null> => {
    if (!actions.setLineBrand) return null;
    return askField(
      () => actions.setLineBrand!(r.id, lineId, key, format, preps),
      (done) => {
        const { undo } = back(done.undo);
        // a prep's tap: the tile says it, a second tap undoes it; a toast over the box's rows for
        // 5 s after each tap said it twice (stato §25 critic (3), rule 03); Ctrl+Z undoes it too
        if (!quiet) say({ text: "«" + name + "»: " + label, ...(undo ? { undo } : {}) });
        else if (undo) keep(undo);
      },
      food.brands.gone,
    );
  };
  // A voce on another ricetta of its dish (Q-695 (a)): saved, «Annulla» puts back the foods it had.
  const reway = async (r: Row, wayId: string, label: string) => {
    const done = await ask(() => actions.setWay!(r.id, wayId));
    if (done) say({ text: "«" + label + "»", ...back(done.undo) });
    return !!done;
  };
  const told = (text: string, undo: string | null, then?: () => void) =>
    say({ text, ...back(undo, then) });
  const shelf = useShelf(actions.toLibrary, ask, told);
  const lineEdits = (r: Row & { minute?: number }) => ({
    ...shelf(r.id, JSON.stringify([r.title, r.details, r.servings])),
    ...(actions.repeat
      ? { repeating: { actions: actions.repeat, say: told, kept: kept.repeats } }
      : {}),
    ways: actions.setWay && dayWays(waysBy, r.details, (w, l) => reway(r, w, l)),
    cibi: foods,
    onRefused: (why: string) => say({ text: why }),
    // its foods ranked for its own time, an untimed entry for now
    ...(r.minute !== undefined ? { rankAt: r.minute % 1440 } : {}),
    ...(actions.addLine && actions.removeLine
      ? {
          onAddLine: (k: string, n: string) => addTo(r, k, n),
          onRemoveLine: (l: string, n: string) => takeOut(r, l, n),
        }
      : {}),
    ...(actions.setLineQuantity
      ? {
          onLine: (l: string, n: string, q: number, t: string) => reline(r, l, n, q, t),
        }
      : {}),
    ...(actions.setLineBrand
      ? {
          brands,
          onBrand: (
            l: string,
            n: string,
            k: string,
            f: string | null,
            s: readonly string[] | null,
            w: string,
            q?: boolean,
          ) => rebrand(r, l, n, k, f, s, w, q),
        }
      : {}),
    // one with no hour among the timed (the body's day, `afterNight`) takes none
    ...(actions.setTime && (r.minute === undefined || r.time || r.inPart)
      ? { onTime: (t: string | null) => retime(r, t) }
      : {}),
    ...(actions.band ? { onBand: (w: ClockFor) => actions.band!(r.id, w) } : {}),
    ...(actions.setEnd
      ? { onEnd: (e: "start" | "end", t: string) => reend(r, e, t) }
      : {}),
    ...(actions.saveEntryNum
      ? { onField: (f: string, l: string, n: number) => refield(r, f, l, n) }
      : {}),
    ...(actions.saveEntryChoice
      ? {
          onChoice: (f: string, l: string, v: string | boolean | null) =>
            rechoose(r, f, l, v),
        }
      : {}),
    ...(actions.saveEntryNote ? { onNote: (t: string) => renote(r, t) } : {}),
    // a finished session's set changed on its cube (W-129 (23))
    ...(actions.serie
      ? { serie: actions.serie, onSetFail: (t: string) => say({ text: t }) }
      : {}),
  });
  /** A tile's save: its toast with «Annulla», or the tile's own word when not saved. */
  const savedAs = (text: string, save: () => Promise<Saved>) =>
    askField(
      save,
      (done) => say({ text: text + (done.doubt ?? ""), ...back(done.undo) }),
      "Non salvato",
    );
  // Its note typed in its band (Q-387 (a)): saved, «Annulla» puts back the one it had.
  const renote = (r: Row, note: string) =>
    savedAs("«Nota» salvata", () => actions.saveEntryNote!(r.id, note));
  // A stored number changed on its tile (his §311): saved, «Annulla» puts back the one it had,
  // or takes away a first one (Q-387 (a)) — an estimate's first has none (its token null)
  const refield = (r: Row, field: string, label: string, value: number) =>
    savedAs("«" + label + "» salvato", () => actions.saveEntryNum!(r.id, field, value));
  // A yes/no or a choice changed on its tile: saved, «Annulla» puts back the one it had (or none).
  const rechoose = (
    r: Row,
    field: string,
    label: string,
    value: string | boolean | null,
  ) =>
    savedAs("«" + label + "» " + (field === "stima:back" ? "rimessi" : "salvato"), () =>
      actions.saveEntryChoice!(r.id, field, value),
    );
  // A food added to an entry, a line taken out (his §261): saved, «Annulla» undoes it.
  const addTo = async (r: Row, key: string, name: string): Promise<boolean> => {
    const made = await ask(() =>
      addOnce([r.id, key], (line) => actions.addLine!(r.id, key, undefined, line)),
    );
    if (made)
      say({ text: "«" + name + "» aggiunto a «" + called(r) + "»", ...back(made.undo) });
    return !!made;
  };
  const takeOut = async (r: Row, lineId: string, name: string) => {
    const gone = await ask(() => actions.removeLine?.(r.id, lineId));
    if (gone)
      say({ text: "«" + name + "» tolto da «" + called(r) + "»", ...back(gone.undo) });
  };
  // the entry whose hour he changed last: the timeline shows it wherever it lands (W-251)
  const [moved, setMoved] = useState<string | null>(opens ?? null);
  // An entry's time from its open box (his §241 (j)): saved, then «Annulla» puts the old one back.
  const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const retime = (r: Row, time: string | null) =>
    askField(
      () => actions.setTime?.(r.id, time === null ? null : minuteOf(time)),
      (done) => {
        setMoved(r.id);
        say({
          text: "«" + called(r) + "» " + (time ? "alle " + time : "senza orario"),
          ...back(done.undo),
        });
      },
    );
  // One end of a span from its open box (Q-387 (a)): saved, «Annulla» puts the old one back.
  const reend = (r: Row, end: "start" | "end", time: string) =>
    askField(
      () => actions.setEnd?.(r.id, end, minuteOf(time)),
      (done) => {
        setMoved(r.id);
        const word = end === "start" ? "a letto" : "sveglia";
        say({
          text: "«" + called(r) + "» " + word + " alle " + time,
          ...back(done.undo),
        });
      },
    );
  // Every planned row of the day, filtered or not: the action says how many. A session in progress
  // stays (`trashPlanned`).
  const plannedIds = [...rows, ...untimed]
    .filter((r) => r.status === "planned" && !("running" in r && r.running))
    .map((r) => r.id);
  const clearPlanned = async () => {
    const ids = plannedIds;
    for (const id of ids) hide(id, true);
    // none gone is a no
    const done = await ask(async () => {
      const r = await actions.removePlanned(ids);
      return r.gone.length > 0 ? r : null;
    });
    const gone = done?.gone ?? [];
    for (const id of ids) if (!gone.includes(id)) hide(id, false);
    if (done)
      say({
        text: gone.length === 1 ? "1 previsto tolto" : gone.length + " previsti tolti",
        ...back(done.undo, () => {
          for (const id of gone) hide(id, false);
        }),
      });
  };
  const waterRow: (Row & { minute: number }) | null = water
    ? { ...water.entry, id: "water", status: "done", minute: water.minute }
    : null;
  const all = [...rows, ...(waterRow ? [waterRow] : []), ...untimed];
  const offered = facets(all, FAM_ORDER);
  const [sel, setSel] = useState<Selection>(NONE);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      // The browser's memory exists only after hydration.
      if (saved && !opens) setSel(restore(JSON.parse(saved), offered));
    } catch {
      // No storage (private window, blocked): start with nothing chosen.
    }
    // Once per day page: `offered` comes from the server's rows.
  }, []);
  const choose = (facet: Facet, value: string) => {
    const next = toggle(sel, facet, value);
    setSel(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Not remembered; the filter still works.
    }
  };
  const active = sel.fam.length + sel.status.length > 0;
  const ghosts: (Row & { minute: number })[] = fromPlan.flatMap((m) =>
    gone.has(m.id) ? [] : [{ ...m, status: "planned" }],
  );
  const ghostIds = new Set(ghosts.map((g) => g.id));
  const shown = [...rows, ...(waterRow ? [waterRow] : []), ...(active ? [] : ghosts)]
    .filter((r) => ghostIds.has(r.id) || matches(r, sel))
    .sort((a, b) => a.minute - b.minute);
  const shownUntimed = untimed.filter((r) => matches(r, sel));
  // His meal-role bounds name a meal by its hour (UI-77): a gap offers the meal not eaten, else ⊕.
  const parts: Part[] | undefined = clock && [
    { name: "Mattina", from: clock.boundaryMin, to: clock.roleBounds.lunchFrom },
    // Lunch and snack share one band (his 16 Nov; proposal §64 (a)).
    {
      name: "Pomeriggio",
      from: clock.roleBounds.lunchFrom,
      to: clock.roleBounds.dinnerFrom,
    },
    { name: "Sera", from: clock.roleBounds.dinnerFrom, to: 1440 },
    { name: "Notte", from: 1440, to: 1440 + clock.boundaryMin },
  ];
  // every gap opens the add, ranked and logged at its minute (PAT-109, Q-178 (a)); its word
  // names the meal not eaten yet («+ Pranzo»), else «+ aggiungi»
  const gap =
    clock &&
    add &&
    ((at: number) => {
      const role = mealRoleAt(at % 1440, clock.roleBounds);
      return {
        what: clock.roles.includes(role) ? "+ aggiungi" : "+ " + MEAL_ROLE_WORDS[role],
        // its «×» shuts the row's add whole: no «+» tile left under «+ aggiungi» (W-140)
        panel: (shut: () => void) => (
          <AddThings
            {...add}
            things={things}
            voti={scores}
            rankAt={at % 1440}
            at={at}
            onShut={shut}
          />
        ),
      };
    });
  const starts = (id: string) =>
    id === opens ? ("link" as const) : pending?.opened === id;
  // a box drawn anew (another entry opens, its hour is taken off) or out of the filter loses its field:
  // what was typed there is saved as by leaving it (W-279). Not where an entry is gone, by its bin;
  // a field still on the page is still being typed in
  const stay = [...have].filter((id) => !gone.has(id));
  const boxes = [
    ...shown.map((r) => r.id + starts(r.id)),
    ...shownUntimed.map((r) => "untimed " + r.id + starts(r.id)),
  ];
  const on = useRef({ stay, boxes });
  on.current = { stay, boxes };
  useLayoutEffect(
    () => () => {
      const all = (was: string[], now: string[]) => was.every((x) => now.includes(x));
      if (all(boxes, on.current.boxes) || !all(stay, on.current.stay)) return;
      if (!document.activeElement?.matches("input, textarea")) saveTyped();
    },
    [boxes.join()],
  );
  const chips = offered.fam.length + offered.status.length > 0;
  // A day to come shows its parts even empty, each offering what to plan (PAT-97, his O7).
  const ahead = !!clock && !clock.gone && !now;
  /** A planned whose hour is gone and nobody marked it: its box says so (PAT-115). */
  const timed = (r: (typeof shown)[number]) => ({
    ...r,
    late:
      r.status === "planned" &&
      !("running" in r && r.running) &&
      (!!clock?.gone || (!!now && r.minute <= now.minute)),
  });

  const filters = chips ? (
    <Choices
      label="Filtra la giornata"
      options={[
        ...offered.fam.map((f) => ({
          key: "fam:" + f.value,
          label: ICONS.domains[f.value]?.label ?? f.value,
          of: { fam: f.value },
          count: f.count,
          on: sel.fam.includes(f.value),
        })),
        ...offered.status.map((s) => ({
          key: "status:" + s.value,
          label: STATUS_LABEL[s.value as Status],
          count: s.count,
          on: sel.status.includes(s.value),
        })),
        ...(active ? [{ key: "none", label: "Azzera" }] : []),
      ]}
      onPick={(key) => {
        const [of, value] = key.split(":");
        if (value !== undefined) return choose(of as "fam" | "status", value);
        setSel(NONE);
        try {
          localStorage.removeItem(KEY);
        } catch {
          // Nothing remembered to clear.
        }
      }}
    />
  ) : null;

  return (
    <>
      {shown.length === 0 && shownUntimed.length === 0 && !ahead ? (
        <>
          {filters}
          <Say as="empty">Nessuna voce con questi filtri.</Say>
        </>
      ) : (
        <>
          {/* no timeline (only untimed things): the filters stand alone */}
          {!(shown.length > 0 || ahead) && filters}
          {(shown.length > 0 || ahead) && (
            <Timeline
              rows={shown}
              now={now}
              lead={filters}
              moved={moved}
              {...(parts && gap && clock
                ? {
                    parts,
                    gap,
                    gone: clock.gone,
                    end: 1440 + clock.boundaryMin,
                    sum: partSum,
                  }
                : {})}
              row={(r, mode, onRail) =>
                r === waterRow && water ? (
                  <OnRail as="spot" id="acqua">
                    <WaterRow
                      water={water}
                      mode={mode}
                      onRail={onRail}
                      say={(text, undo) => say({ text, undo })}
                    />
                  </OnRail>
                ) : ghostIds.has(r.id) ? (
                  // an entry the Piano proposes: the piece every saved planned uses, its ring
                  // too (Q-439 (a), D2; PAT-15) — not an entry yet, so the ring opens the flow
                  // that makes it (its row's own door, `block-items`)
                  <EntryRow
                    entry={timed(r)}
                    status="planned"
                    proposed
                    mode={mode}
                    onRail={onRail}
                    onIntent={(i) =>
                      i === "remove"
                        ? act(r, i)
                        : tapPlanned(r, clock?.date ?? "", actions, say, pending, go)
                    }
                  />
                ) : (
                  <EntryRow
                    // drawn again, open, once it is the estimate just made (Q-277 (a))
                    key={r.id + (starts(r.id) ? ":open" : "")}
                    entry={timed(r)}
                    status={r.status}
                    mode={mode}
                    onRail={onRail}
                    onIntent={(i) => act(r, i)}
                    onServings={(v) => serve(r, v)}
                    startOpen={starts(r.id)}
                    {...lineEdits(r)}
                  />
                )
              }
            />
          )}
          {shownUntimed.length > 0 && (
            // Below the day's end, aligned with the bands, with no rail (UI-77); the same
            // card as a timed entry, its icon bare (UI-81: a tile only on button rows).
            <OnRail as="untimed" label="Senza orario">
              {shownUntimed.map((e) => (
                <EntryRow
                  key={e.id + (starts(e.id) ? ":open" : "")}
                  entry={e}
                  status={e.status}
                  rail={false}
                  onIntent={(i) => act(e, i)}
                  onServings={(v) => serve(e, v)}
                  startOpen={starts(e.id)}
                  {...lineEdits(e)}
                />
              ))}
            </OnRail>
          )}
        </>
      )}
      {plannedIds.length > 0 && (
        // outside the rail: full width, no rail indent (his §333, W-11, W-12)
        <Group flow="keys" label="Azioni sulla giornata">
          <Key rank="act" onPress={clearPlanned}>
            Togli i previsti ({plannedIds.length})
          </Key>
        </Group>
      )}
    </>
  );
}

/** A closed part of the day («Oggi a livelli» step 4): how many entries, their kcal, their icons. */
function partSum(rows: Row[]) {
  const n = rows.length;
  const kcal = rows.reduce((a, r) => a + (r.l0?.kcal?.v ?? 0), 0);
  return {
    text:
      F.plural(n, "voce", "voci") +
      (kcal > 0 ? " · " + F.num(Math.round(kcal), "kcal") : ""),
    icons: rows.map((r): GlyphOf & { planned?: boolean } => ({
      ...r.of,
      fam: r.fam,
      ...(r.sub ? { sub: r.sub } : {}),
      title: r.title,
      ...(r.status === "planned" ? { planned: true } : {}),
    })),
  };
}

/**
 * A role's meals as one box (the developer's pick, 2026-10-25): closed, the
 * whole meal's bars and score; open, its panel (each entry's foods as chips,
 * as the day's), then each entry as a row of its own — open it, change it,
 * delete it —, then «+ Aggiungi a cena».
 */
