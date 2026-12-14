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
import type { CheckedLine, LineBrand } from "@lifeos/core/entries";
import { food } from "@/i18n/food";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  F,
  Glyph,
  ICONS,
  type BoxEntry,
  type GlyphOf,
  type NutrientsData,
  NO_HELD,
  ToastSlot,
  useHeld,
  type Held,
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
import { AddThings, type HeldAdd } from "@/features/add/AddThings";
import { pendingRows, usePending } from "@/features/add/pending";
import { tapPlanned, type PlanLog } from "./plan-tap";

type Row = BoxEntry & {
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

export type DayActions = PlanLog & {
  changeStatus: (id: string, status: Status) => Promise<Status | null>;
  removeEntry: (id: string) => Promise<boolean>;
  /** −/+ on an open meal: answers the servings it had, null when not saved. */
  setServings: (id: string, servings: string) => Promise<string | null>;
  bringBack: (id: string) => Promise<boolean>;
  /** «Togli i previsti»: answers the ids that went to the trash. */
  removePlanned: (ids: string[]) => Promise<string[]>;
  bringBackAll: (ids: string[]) => Promise<boolean>;
  /** «tieni le 20:00»: the planned time back on an entry ticked done; answers its time. */
  swapTime?: (id: string) => Promise<string | null>;
  /** An entry's time from the timeline (his §241 (j)): answers the minute it had, for «Annulla». */
  setTime?: (id: string, minute: number | null) => Promise<number | null | undefined>;
  /** One end of a span (a sleep's bed or wake, Q-387 (a)): answers the minute it had. */
  setEnd?: (
    id: string,
    end: "start" | "end",
    minute: number,
  ) => Promise<number | undefined>;
  /** His hours for an entry's time, read when its clock opens (Q-493 C3): 24 shares, or none. */
  band?: (id: string, which: "time" | "start" | "end") => Promise<number[] | null>;
  /** A food added to an entry, a line taken out and put back (his §261). */
  addLine?: (id: string, key: string, quantity?: number) => Promise<string | null>;
  removeLine?: (id: string, lineId: string) => Promise<CheckedLine | null>;
  restoreLine?: (id: string, line: CheckedLine) => Promise<boolean>;
  setLineQuantity?: (
    id: string,
    lineId: string,
    quantity: number,
  ) => Promise<number | null>;
  /** A line on another brand and pack (Q-238 (a)): answers it as it was, for «Annulla». */
  setLineBrand?: (
    id: string,
    lineId: string,
    key: string,
    format: string | null,
    preps?: readonly string[] | null,
  ) => Promise<LineBrand | null>;
  putLineBrand?: (id: string, lineId: string, line: LineBrand) => Promise<boolean>;
  /** A session's set changed on its cube, its times kept (W-129 (23), ACT-13, TR-13). */
  serie?: SetActions;
  /** One stored number of an entry changed on its tile (his §311): answers the one it had. */
  saveEntryNum?: (
    id: string,
    field: string,
    value: number | null,
  ) => Promise<number | null | undefined>;
  /** An entry's note typed in its band (Q-387 (a)): answers the one it had ("" none). */
  saveEntryNote?: (id: string, note: string) => Promise<string | undefined>;
  /** A yes/no or a choice of an entry changed on its tile (Q-386 (a)): answers the one it had. */
  saveEntryChoice?: (
    id: string,
    field: string,
    value: string | boolean | null,
  ) => Promise<string | boolean | null | undefined>;
};
type Toast = {
  text: string;
  undo?: () => Promise<unknown>;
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
  clock,
  cibi: heldFoods,
  brands: heldBrands,
  add,
}: {
  /** The add in place on an empty time (Q-58 (a)): the things the page brought (Q-265 (a)). */
  add?: HeldAdd<"onClose" | "rankAt" | "at">;
  /** The foods to add to an entry from its open box (his §261), with their closed boxes (S5). */
  cibi?: Held<NonNullable<Parameters<typeof EntryRow>[0]["cibi"]>[number]>;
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
  /** An entry ticked done from ⊕ (capture.md §6): its toast, with «Annulla», on arrival. */
  arrived?: { id?: string; text: string } | null;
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
  const foods = useHeld(heldFoods ?? NO_HELD);
  const things = useHeld(add?.things ?? NO_HELD);
  const scores = useHeld(add?.voti ?? NO_HELD);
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
  const say = (t: Toast) => {
    clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  };
  // Once: the toast of what ⊕ ticked, and the address without `?fatto=` (a reload says nothing).
  useEffect(() => {
    if (!arrived) return;
    const id = arrived.id;
    say(
      id
        ? { text: arrived.text, undo: () => actions.changeStatus(id, "planned") }
        : { text: arrived.text },
    );
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const failed = () => say({ text: "Non è stato salvato. Riprova." });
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
        if (!(await actions.removeEntry(r.id))) {
          hide(r.id, false);
          failed();
          return;
        }
        say({
          text: "«" + r.title + "» eliminato",
          undo: async () => {
            if (await actions.bringBack(r.id)) hide(r.id, false);
          },
        });
        return;
      }
      const before = await actions.changeStatus(r.id, intent);
      if (before === null) return failed();
      // Ticked done today from a planned time: it took now; the toast offers the planned one.
      const swap = actions.swapTime;
      const offer =
        intent === "done" && before === "planned" && now && r.time && r.time !== now.label
          ? r.time
          : null;
      say({
        text:
          "«" +
          r.title +
          "» " +
          DONE_WORDS[intent] +
          (offer ? " alle " + now!.label : ""),
        undo: () => actions.changeStatus(r.id, before),
        ...(offer && swap
          ? {
              alt: {
                label: "tieni le " + offer,
                run: async () => {
                  const at = await swap(r.id);
                  if (at === null) return failed();
                  say({ text: "«" + r.title + "» alle " + at, undo: () => swap(r.id) });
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
      const before = await actions.setServings(r.id, servings);
      if (before === null) return failed();
      say({
        text: "«" + r.title + "» × " + F.input(Number(servings), 2),
        undo: () => actions.setServings(r.id, before),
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
  ) => {
    if (!actions.setLineQuantity) return;
    try {
      const before = await actions.setLineQuantity(r.id, lineId, quantity);
      if (before === null) return failed();
      say({
        text: "«" + name + "» " + shown,
        undo: () => actions.setLineQuantity!(r.id, lineId, before),
      });
    } catch {
      failed();
    }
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
    if (!actions.setLineBrand || !actions.putLineBrand) return null;
    const was = await actions
      .setLineBrand(r.id, lineId, key, format, preps)
      .catch(() => null);
    if (was === null) return food.brands.gone;
    // a prep's tap: the tile says it, a second tap undoes it; a toast over the box's rows for
    // 5 s after each tap said it twice (stato §25 critic (3), rule 03)
    if (quiet) return null;
    say({
      text: "«" + name + "»: " + label,
      undo: () => actions.putLineBrand!(r.id, lineId, was),
    });
    return null;
  };
  // what an open entry changes in place, the same on the timed and the untimed rows
  const lineEdits = (r: Row & { minute?: number }) => ({
    cibi: foods,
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
    ...(actions.setLineBrand && actions.putLineBrand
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
    ...(actions.setTime ? { onTime: (t: string | null) => retime(r, t) } : {}),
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
  // Its note typed in its band (Q-387 (a)): saved, «Annulla» puts back the one it had.
  const renote = async (r: Row, note: string) => {
    const before = await actions.saveEntryNote!(r.id, note).catch(() => undefined);
    if (before === undefined) return "Non salvato";
    say({ text: "«Nota» salvata", undo: () => actions.saveEntryNote!(r.id, before) });
    return null;
  };
  // A stored number changed on its tile (his §311): saved, «Annulla» puts back the one it had,
  // or takes away a first one (Q-387 (a)) — an estimate's has no undo there
  const refield = async (r: Row, field: string, label: string, value: number) => {
    const before = await actions.saveEntryNum!(r.id, field, value).catch(() => undefined);
    if (before === undefined) return "Non salvato";
    say({
      text: "«" + label + "» salvato",
      ...(before !== null || !field.startsWith("stima:")
        ? { undo: () => actions.saveEntryNum!(r.id, field, before) }
        : {}),
    });
    return null;
  };
  // A yes/no or a choice changed on its tile: saved, «Annulla» puts back the one it had (or none).
  const rechoose = async (
    r: Row,
    field: string,
    label: string,
    value: string | boolean | null,
  ) => {
    const before = await actions.saveEntryChoice!(r.id, field, value).catch(
      () => undefined,
    );
    if (before === undefined) return "Non salvato";
    say({
      text: "«" + label + "» salvato",
      undo: () => actions.saveEntryChoice!(r.id, field, before),
    });
    return null;
  };
  // A food added to an entry, a line taken out (his §261): saved, «Annulla» undoes it.
  const addTo = async (r: Row, key: string, name: string) => {
    if (!actions.addLine || !actions.removeLine) return;
    try {
      const made = await actions.addLine(r.id, key);
      if (made === null) return failed();
      say({
        text: "«" + name + "» aggiunto a «" + r.title + "»",
        undo: () => actions.removeLine!(r.id, made),
      });
    } catch {
      failed();
    }
  };
  const takeOut = async (r: Row, lineId: string, name: string) => {
    if (!actions.removeLine || !actions.restoreLine) return;
    try {
      const gone = await actions.removeLine(r.id, lineId);
      if (gone === null) return failed();
      say({
        text: "«" + name + "» tolto da «" + r.title + "»",
        undo: () => actions.restoreLine!(r.id, gone),
      });
    } catch {
      failed();
    }
  };
  // An entry's time from its open box (his §241 (j)): saved, then «Annulla» puts the old one back.
  const retime = async (r: Row, time: string | null) => {
    if (!actions.setTime) return;
    const minute = (t: string | null) =>
      t === null ? null : Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    try {
      const before = await actions.setTime(r.id, minute(time));
      if (before === undefined) return failed();
      say({
        text: "«" + r.title + "» " + (time ? "alle " + time : "senza orario"),
        undo: () => actions.setTime!(r.id, before),
      });
    } catch {
      failed();
    }
  };
  // One end of a span from its open box (Q-387 (a)): saved, «Annulla» puts the old one back.
  const reend = async (r: Row, end: "start" | "end", time: string) => {
    if (!actions.setEnd) return;
    const minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    try {
      const before = await actions.setEnd(r.id, end, minute);
      if (before === undefined) return failed();
      say({
        text:
          "«" +
          r.title +
          "» " +
          (end === "start" ? "a letto" : "sveglia") +
          " alle " +
          time,
        undo: () => actions.setEnd!(r.id, end, before),
      });
    } catch {
      failed();
    }
  };
  // Every planned row of the day, filtered or not: the action says how many.
  const plannedIds = [...rows, ...untimed]
    .filter((r) => r.status === "planned")
    .map((r) => r.id);
  const clearPlanned = async () => {
    const ids = plannedIds;
    for (const id of ids) hide(id, true);
    try {
      const gone = await actions.removePlanned(ids);
      for (const id of ids) if (!gone.includes(id)) hide(id, false);
      if (gone.length === 0) return failed();
      say({
        text: gone.length === 1 ? "1 previsto tolto" : gone.length + " previsti tolti",
        undo: async () => {
          if (await actions.bringBackAll(gone)) for (const id of gone) hide(id, false);
        },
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
      if (saved) setSel(restore(JSON.parse(saved), offered));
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
  const chips = offered.fam.length + offered.status.length > 0;
  // A day to come shows its parts even empty, each offering what to plan (PAT-97, his O7).
  const ahead = !!clock && !clock.gone && !now;

  const filters = chips ? (
    <nav className="k-chips" aria-label="Filtra la giornata">
      {offered.fam.map((f) => {
        const label = ICONS.domains[f.value]?.label ?? f.value;
        return (
          <button
            key={f.value}
            type="button"
            className="k-chip"
            aria-pressed={sel.fam.includes(f.value)}
            aria-label={label + ", " + f.count}
            onClick={() => choose("fam", f.value)}
          >
            <Glyph of={{ fam: f.value }} size="s" />
            <span className="k-meta">{f.count}</span>
          </button>
        );
      })}
      {offered.status.map((s) => (
        <button
          key={s.value}
          type="button"
          className="k-chip"
          aria-pressed={sel.status.includes(s.value)}
          onClick={() => choose("status", s.value)}
        >
          {STATUS_LABEL[s.value as Status]}
          <span className="k-meta">{s.count}</span>
        </button>
      ))}
      {active && (
        <button
          type="button"
          className="k-chip"
          onClick={() => {
            setSel(NONE);
            try {
              localStorage.removeItem(KEY);
            } catch {
              // Nothing remembered to clear.
            }
          }}
        >
          Azzera
        </button>
      )}
    </nav>
  ) : null;

  return (
    <>
      {shown.length === 0 && shownUntimed.length === 0 && !ahead ? (
        <>
          {filters}
          <p className="k-empty k-meta">Nessuna voce con questi filtri.</p>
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
                  <div id="acqua" className="k-anchor">
                    <WaterRow water={water} mode={mode} onRail={onRail} />
                  </div>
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
                      tapPlanned(r, clock?.date ?? "", actions, say, pending)
                    }
                  />
                ) : (
                  <EntryRow
                    // drawn again, open, once it is the estimate just made (Q-277 (a))
                    key={r.id + (pending?.opened === r.id ? ":open" : "")}
                    entry={r}
                    status={r.status}
                    mode={mode}
                    onRail={onRail}
                    onIntent={(i) => act(r, i)}
                    onServings={(v) => serve(r, v)}
                    startOpen={pending?.opened === r.id}
                    {...lineEdits(r)}
                  />
                )
              }
            />
          )}
          {shownUntimed.length > 0 && (
            // Below the day's end, aligned with the bands, with no rail (UI-77); the same
            // card as a timed entry, its icon bare (UI-81: a tile only on button rows).
            <section className="k-stack g3 k-untimed" aria-label="Senza orario">
              <span className="k-meta">Senza orario</span>
              {shownUntimed.map((e) => (
                <EntryRow
                  key={e.id + (pending?.opened === e.id ? ":open" : "")}
                  entry={e}
                  status={e.status}
                  rail={false}
                  onIntent={(i) => act(e, i)}
                  onServings={(v) => serve(e, v)}
                  startOpen={pending?.opened === e.id}
                  {...lineEdits(e)}
                />
              ))}
            </section>
          )}
        </>
      )}
      {plannedIds.length > 0 && (
        // outside the rail: full width, no rail indent (his §333, W-11, W-12)
        <div className="k-fillrow" aria-label="Azioni sulla giornata">
          <button type="button" className="k-btn act" onClick={clearPlanned}>
            Togli i previsti ({plannedIds.length})
          </button>
        </div>
      )}
      {toast && (
        <ToastSlot stamp={toast}>
          <div className="k-toastbar">
            <div className="k-toast" role="status">
              <span>{toast.text}</span>
              {toast.alt && (
                <button
                  type="button"
                  className="k-btn link"
                  onClick={async () => {
                    const alt = toast.alt!;
                    setToast(null);
                    try {
                      await alt.run();
                    } catch {
                      failed();
                    }
                  }}
                >
                  {toast.alt.label}
                </button>
              )}
              {toast.undo && (
                <button
                  type="button"
                  className="k-btn link"
                  onClick={async () => {
                    const undo = toast.undo!;
                    setToast(null);
                    try {
                      await undo();
                    } catch {
                      failed();
                    }
                  }}
                >
                  Annulla
                </button>
              )}
            </div>
          </div>
        </ToastSlot>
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
