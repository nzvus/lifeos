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
import { useOneTap } from "./one-tap";
import { food } from "@/i18n/food";
import { called } from "./called";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  F,
  ICONS,
  type BoxEntry,
  type GlyphOf,
  type NutrientsData,
  NO_HELD,
  useGo,
  useUndos,
  useHeld,
  type Held,
  Choices,
  KeyToast,
  OnRail,
  Group,
  Key,
  Say,
} from "@lifeos/kit";
import type { PlanRow } from "./block-items";
import { EntryRow, type Brands, type RowIntent } from "./EntryRow";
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
import { mealRoleAt, type RoleBounds } from "@lifeos/core/kinds/registry";
import { MEAL_ROLE_WORDS } from "./words";
import { WaterRow, type Water } from "./WaterRow";
import { AddThings, useAddThings, type HeldAdd } from "@/features/add/AddThings";
import { isLine } from "@lifeos/core/things/things";
import { pendingRows, usePending } from "@/features/add/pending";
import { tapPlanned, type PlanLog } from "./plan-tap";
import { kept } from "./kept";
import type { RepeatActions } from "./repeat";
import type { RepeatRow } from "./repeat-row";
import type { Offered } from "./offer";
import { repeat as REPEAT } from "@/i18n/repeat";
import type { Shelved } from "@lifeos/core/food/to-library";

type Row = BoxEntry &
  RepeatRow & {
    id: string;
    status: Status;
    l0?: NutrientsData | null;
    /** A session in progress (features/day/present `isRunning`). */
    running?: boolean;
    /** A planned's ritmo or blocco (`fromTag`): the first tile of its action row. */
    origin?: { t: string; href: string } | null;
    /** A session: «Inizia» instead of «Fatto». */
    session?: boolean;
    /** A meal or intake: its multiplier ("1" when none), set by −/+ when open. */
    servings?: string | null;
    /** Meals of one role together: the entries inside, and where to add one more. */
    addHref?: string;
  };

/** A write saved: its «Annulla» token (PAT-21, Q-544 (a)); null when not saved. */
type Saved = { undo: string | null } | null;

export type DayActions = PlanLog & {
  /** «Annulla» of any write below: the token it answered, its rows put back. */
  revert: (token: string) => Promise<boolean>;
  /** Planned ↔ done or skipped: the status it had and its undo, null when not saved. */
  changeStatus: (
    id: string,
    status: Status,
  ) => Promise<{ was: Status; undo: string | null } | null>;
  removeEntry: (id: string) => Promise<Saved>;
  /** −/+ on an open meal. */
  setServings: (id: string, servings: string) => Promise<Saved>;
  /** «Togli i previsti»: the ids that went to the trash, and the undo. */
  removePlanned: (ids: string[]) => Promise<{ gone: string[]; undo: string | null }>;
  /** «Nell'Elenco» on a food voce (W-56, Q-263 (a)): what it did or why not, and its undo. */
  repeat?: RepeatActions | undefined;
  toLibrary?: (
    id: string,
    /** Yes to one more ricetta of the kept meal of its name (W-56). */
    way?: boolean,
  ) => Promise<(Shelved & { undo: string | null; kcal?: Record<string, string> }) | null>;
  /** «tieni le 20:00»: the planned time back on an entry ticked done; its time and undo. */
  swapTime?: (id: string) => Promise<{ at: string; undo: string | null } | null>;
  /** An entry's time from the timeline (his §241 (j)). */
  setTime?: (id: string, minute: number | null) => Promise<Saved>;
  /** One end of a span (a sleep's bed or wake, Q-387 (a)). */
  setEnd?: (id: string, end: "start" | "end", minute: number) => Promise<Saved>;
  /** His hours for an entry's time, read when its clock opens (Q-493 C3): 24 shares, or none. */
  band?: (id: string, which: "time" | "start" | "end") => Promise<number[] | null>;
  /** A food added to an entry, a line taken out (his §261). */
  addLine?: (id: string, key: string, quantity?: number) => Promise<Saved>;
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
type Toast = {
  text: string;
  undo?: () => unknown;
  /** A second choice beside «Annulla» (PAT-74 changed, proposal §23 Q2). */
  alt?: { label: string; run: () => Promise<unknown> };
};

const DONE_WORDS: Record<Status, string> = {
  done: "segnato fatto",
  skipped: "saltato",
  planned: "di nuovo tra i previsti",
};
const TOAST_MS = 5000;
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
  const allRows = useHeld(heldRows);
  const allUntimed = useHeld(heldUntimed);
  const water = useHeld(heldWater ?? NO_HELD)[0] ?? null;
  const brandList = useHeld(heldBrands ?? NO_HELD);
  const brands: Brands = useMemo(() => Object.fromEntries(brandList), [brandList]);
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
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // each «Annulla» is the toast's and Ctrl+Z's, run once (`useUndos`, W-258)
  const keep = useUndos();
  const show = (t: Toast) => {
    clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  };
  const say = ({ undo: run, ...t }: Toast) => {
    const undo = keep(
      run &&
        (() => {
          setToast((now) => (now?.undo === undo ? null : now));
          return run();
        }),
      // not done: why, and the same «Annulla» again when it was lost on the way
      (text, again) => show({ text, ...(again ? { undo: again } : {}) }),
    );
    show({ ...t, ...(undo ? { undo } : {}) });
  };
  // Once: the toast of what ⊕ ticked, and the address without `?fatto=` (a reload says nothing).
  useEffect(() => {
    if (!arrived) return;
    say({ text: arrived.text, ...back(arrived.undo ?? null) });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const FAILED = "Non è stato salvato. Riprova.";
  const failed = () => say({ text: FAILED });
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

  const act = async (r: Row, intent: RowIntent) => {
    try {
      if (intent === "remove") {
        hide(r.id, true);
        const gone = await actions.removeEntry(r.id);
        if (!gone) {
          hide(r.id, false);
          failed();
          return;
        }
        say({
          text: r.comesBack ? REPEAT.skipped(called(r)) : "«" + called(r) + "» eliminato",
          ...back(gone.undo, () => hide(r.id, false)),
        });
        return;
      }
      const changed = await actions.changeStatus(r.id, intent);
      if (changed === null) return failed();
      const before = changed.was;
      // Ticked done today from a planned time: it took now; the toast offers the planned one.
      const swap = actions.swapTime;
      const offer =
        intent === "done" && before === "planned" && now && r.time && r.time !== now.label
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
                  const swapped = await swap(r.id);
                  if (swapped === null) return failed();
                  say({
                    text: "«" + called(r) + "» alle " + swapped.at,
                    ...back(swapped.undo),
                  });
                },
              },
            }
          : {}),
      });
    } catch {
      if (intent === "remove") hide(r.id, false);
      failed();
    }
  };
  // −/+ on an open meal (FOOD-47): saved at once, the toast says the new multiplier with Undo.
  const serve = async (r: Row, servings: string) => {
    try {
      const done = await actions.setServings(r.id, servings);
      if (done === null) return failed();
      say({
        text: "«" + called(r) + "» × " + F.input(Number(servings), 2),
        ...back(done.undo),
      });
    } catch {
      failed();
    }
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
    const done = await actions.setLineQuantity(r.id, lineId, quantity).catch(() => null);
    if (done === null) return FAILED;
    say({ text: "«" + name + "» " + shown, ...back(done.undo) });
    return null;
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
    const done = await actions
      .setLineBrand(r.id, lineId, key, format, preps)
      .catch(() => null);
    if (done === null) return food.brands.gone;
    // a prep's tap: the tile says it, a second tap undoes it; a toast over the box's rows for
    // 5 s after each tap said it twice (stato §25 critic (3), rule 03); Ctrl+Z undoes it too
    if (quiet) {
      const { undo } = back(done.undo);
      if (undo) keep(undo);
      return null;
    }
    say({ text: "«" + name + "»: " + label, ...back(done.undo) });
    return null;
  };
  // «Nell'Elenco» (W-56, W-159): asks nothing, the toast says what it did, «Annulla» when it wrote
  // a kept meal's name: that dish, with this as one more ricetta, till the tick or the cross (W-56)
  const [offer, setOffer] = useState<(Offered & { of: string }) | null>(null);
  const shelve = useOneTap(async (r: Row & { way?: true }) => {
    const done = await actions.toLibrary!(r.id, r.way).catch(() => null);
    if (!done) return failed();
    if (!done.ok && done.offer)
      return setOffer({ ...done.offer, kcal: done.kcal ?? {}, of: r.id });
    setOffer(null);
    const w = food.library;
    // which ricetta of its dish, the first too; the dish's own name says none
    if (done.ok && done.dish && done.way && done.way !== done.dish)
      return say({ text: w.way[done.did](done.dish, done.way), ...back(done.undo) });
    if (done.ok) return say({ text: w[done.did](done.name), ...back(done.undo) });
    if (done.refused === "gone") return failed();
    say({ text: done.refused === "empty" ? w.empty : w[done.refused](done.name ?? "") });
  });
  const told = (text: string, undo: string | null, then?: () => void) =>
    say({ text, ...back(undo, then) });
  const lineEdits = (r: Row & { minute?: number }) => ({
    ...(actions.toLibrary ? { onToLibrary: () => shelve(r) } : {}),
    ...(offer?.of === r.id
      ? {
          offer: {
            ...offer,
            yes: () => shelve({ ...r, way: true }),
            no: () => setOffer(null),
          },
        }
      : {}),
    ...(actions.repeat
      ? { repeating: { actions: actions.repeat, say: told, kept: kept.repeats } }
      : {}),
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
  const savedAs = async (
    text: string,
    saving: Promise<{ undo: string | null } | null>,
  ) => {
    const done = await saving.catch(() => null);
    if (done === null) return "Non salvato";
    say({ text, ...back(done.undo) });
    return null;
  };
  // Its note typed in its band (Q-387 (a)): saved, «Annulla» puts back the one it had.
  const renote = (r: Row, note: string) =>
    savedAs("«Nota» salvata", actions.saveEntryNote!(r.id, note));
  // A stored number changed on its tile (his §311): saved, «Annulla» puts back the one it had,
  // or takes away a first one (Q-387 (a)) — an estimate's first has none (its token null)
  const refield = (r: Row, field: string, label: string, value: number) =>
    savedAs("«" + label + "» salvato", actions.saveEntryNum!(r.id, field, value));
  // A yes/no or a choice changed on its tile: saved, «Annulla» puts back the one it had (or none).
  const rechoose = (
    r: Row,
    field: string,
    label: string,
    value: string | boolean | null,
  ) => savedAs("«" + label + "» salvato", actions.saveEntryChoice!(r.id, field, value));
  // A food added to an entry, a line taken out (his §261): saved, «Annulla» undoes it.
  const addTo = async (r: Row, key: string, name: string) => {
    if (!actions.addLine || !actions.removeLine) return;
    try {
      const made = await actions.addLine(r.id, key);
      if (made === null) return failed();
      say({ text: "«" + name + "» aggiunto a «" + called(r) + "»", ...back(made.undo) });
    } catch {
      failed();
    }
  };
  const takeOut = async (r: Row, lineId: string, name: string) => {
    if (!actions.removeLine) return;
    try {
      const gone = await actions.removeLine(r.id, lineId);
      if (gone === null) return failed();
      say({ text: "«" + name + "» tolto da «" + called(r) + "»", ...back(gone.undo) });
    } catch {
      failed();
    }
  };
  // the entry whose hour he changed last: the timeline shows it wherever it lands (W-251)
  const [moved, setMoved] = useState<string | null>(opens ?? null);
  // An entry's time from its open box (his §241 (j)): saved, then «Annulla» puts the old one back.
  const minuteOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const retime = async (r: Row, time: string | null): Promise<string | null> => {
    const done = await actions
      .setTime?.(r.id, time === null ? null : minuteOf(time))
      .catch(() => null);
    if (!done) return FAILED;
    setMoved(r.id);
    say({
      text: "«" + called(r) + "» " + (time ? "alle " + time : "senza orario"),
      ...back(done.undo),
    });
    return null;
  };
  // One end of a span from its open box (Q-387 (a)): saved, «Annulla» puts the old one back.
  const reend = async (
    r: Row,
    end: "start" | "end",
    time: string,
  ): Promise<string | null> => {
    const done = await actions.setEnd?.(r.id, end, minuteOf(time)).catch(() => null);
    if (!done) return FAILED;
    setMoved(r.id);
    const word = end === "start" ? "a letto" : "sveglia";
    say({ text: "«" + called(r) + "» " + word + " alle " + time, ...back(done.undo) });
    return null;
  };
  // Every planned row of the day, filtered or not: the action says how many.
  const plannedIds = [...rows, ...untimed]
    .filter((r) => r.status === "planned")
    .map((r) => r.id);
  const clearPlanned = async () => {
    const ids = plannedIds;
    for (const id of ids) hide(id, true);
    try {
      const { gone, undo } = await actions.removePlanned(ids);
      for (const id of ids) if (!gone.includes(id)) hide(id, false);
      if (gone.length === 0) return failed();
      say({
        text: gone.length === 1 ? "1 previsto tolto" : gone.length + " previsti tolti",
        ...back(undo, () => {
          for (const id of gone) hide(id, false);
        }),
      });
    } catch {
      for (const id of ids) hide(id, false);
      failed();
    }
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
  const ghosts: (Row & { minute: number })[] = fromPlan.map((m) => ({
    ...m,
    status: "planned",
  }));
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
    ((from: number, to: number) => {
      const mid = from + Math.round((to - from) / 2);
      const role = mealRoleAt(mid % 1440, clock.roleBounds);
      return {
        what: clock.roles.includes(role) ? "+ aggiungi" : "+ " + MEAL_ROLE_WORDS[role],
        // its «×» shuts the row's add whole: no «+» tile left under «+ aggiungi» (W-140)
        panel: (shut: () => void) => (
          <AddThings
            {...add}
            things={things}
            voti={scores}
            rankAt={mid % 1440}
            at={mid}
            onShut={shut}
          />
        ),
      };
    });
  const starts = (id: string) =>
    id === opens ? ("link" as const) : pending?.opened === id;
  const chips = offered.fam.length + offered.status.length > 0;
  // A day to come shows its parts even empty, each offering what to plan (PAT-97, his O7).
  const ahead = !!clock && !clock.gone && !now;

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
                      say={(text, undo) => say({ text, ...(undo ? { undo } : {}) })}
                    />
                  </OnRail>
                ) : ghostIds.has(r.id) ? (
                  // an entry the Piano proposes: the piece every saved planned uses, its ring
                  // too (Q-439 (a), D2; PAT-15) — not an entry yet, so the ring opens the flow
                  // that makes it (its row's own door, `block-items`)
                  <EntryRow
                    entry={r}
                    status="planned"
                    proposed
                    mode={mode}
                    onRail={onRail}
                    onIntent={() =>
                      tapPlanned(r, clock?.date ?? "", actions, say, pending, go)
                    }
                  />
                ) : (
                  <EntryRow
                    // drawn again, open, once it is the estimate just made (Q-277 (a))
                    key={r.id + (starts(r.id) ? ":open" : "")}
                    entry={r}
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
      {toast && (
        <KeyToast
          stamp={toast}
          text={toast.text}
          keys={[
            ...(toast.alt
              ? [
                  {
                    label: toast.alt.label,
                    onPress: async () => {
                      const alt = toast.alt!;
                      setToast(null);
                      try {
                        await alt.run();
                      } catch {
                        failed();
                      }
                    },
                  },
                ]
              : []),
            ...(toast.undo
              ? [{ label: "Annulla", onPress: () => void toast.undo!() }]
              : []),
          ]}
        />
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
