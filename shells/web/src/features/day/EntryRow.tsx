"use client";
/**
 * One entry on the day (V-01 rows): its Box, a planned's key a ring on its rail (PAT-15); swiped
 * left past a third of its width, or Delete pressed on it, it goes to the trash. The gesture locks
 * to the axis it starts on, so the page still scrolls. What happens next (the server, the toast's
 * Undo) is the day's: this component only says which.
 */
import type { SetActions } from "./set-fix";
import { useGround } from "./session-ground";
import type { SetPart } from "@/features/training/done-set";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  F,
  ClockPicker,
  IngredientTable,
  type IngredientRow,
  dragShift,
  type Drag,
  MealBox,
  PlanBox,
  type ProgressData,
  type CubeData,
  type TrendData,
  type Fact,
  type BoxEntry,
  type NutrientsData,
  type PlanAction,
  useGo,
  SwipeRow,
  OnRail,
  dockTop,
  withSource,
} from "@lifeos/kit";
import { usePrepsRows } from "@/features/box/preps-row";
import {
  brandOf,
  brandOptions,
  brandPick,
  brandSorts,
} from "@/features/box/brand-choice";
import type { Brands, OnBrand } from "./brands";
import type { Opened } from "@lifeos/core/band/opened";
import type { Thing } from "@lifeos/core/things/things";
import { mealPlan } from "@/features/box/meal";
import { LineAdd } from "@/features/add/LineAdd";
import {
  grownField,
  grownSlot,
  hands,
  planBox,
  slotOfField,
  entryType,
} from "@/features/box/plan";
import { ENTRY } from "@lifeos/core/engines/view";
import { CRITERION_SOURCES } from "@/features/food/lines-score";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";

import { libraryAct, noteAct, railKey } from "./entry-acts";
import { useDraw, useDrawKeys } from "./draw";
import { useEntryClock, type ClockFor } from "./entry-clock";
import { useRepeat, type Repeating } from "./repeat";
import type { RepeatRow } from "./repeat-row";
import type { EntryAdvised } from "./advised";
import type { Details } from "./details";
import { useAsideTile, offerActs, offerWays, type Offered } from "./offer";
import { STATUS_LABEL, type Status } from "./filter";
import { mealEstimateBox } from "./meal-estimate-box";
import { asMeal, called } from "./called";
import { NAMES } from "./words";
import { stepServings, typedServings } from "./servings";

export type { Brands } from "./brands";

export type RowIntent = "done" | "skipped" | "planned" | "remove";

const REMOVE_AT = 0.35;

export function EntryRow({
  entry: given,
  status,
  rail: railed = true,
  proposed = false,
  startOpen = false,
  mode = "compact",
  onRail,
  onIntent,
  onServings,
  onTime: retimes,
  onEnd,
  onBand,
  onLine,
  onField,
  onChoice,
  onNote,
  onAddLine,
  onRemoveLine,
  onToLibrary,
  offer,
  repeating,
  cibi: foods = [],
  rankAt,
  brands = {},
  onBrand,
  serie: set,
  onRefused,
  onSetFail: onSetFail,
}: {
  /** `l0`: a meal's thin macro bars (the boards' L0); `details`: what the open box shows. */
  entry: BoxEntry &
    RepeatRow & {
      l0?: NutrientsData | null;
      /** Its key: a meal says it (`data-part`) so the day's band lights it when in view (§150). */
      id?: string;
      /** Its kind's key: the plan its box is checked against (PAT-108). */
      type?: string;
      details?: Details | null;
      /** A session in progress: «Riprendi» instead of «Fatto» and «Salta». */
      running?: boolean;
      /** A planned's ritmo or blocco: the first tile of its action row, opening it (PAT-97). */
      origin?: { t: string; href: string } | null;
      /** A session: begun in gym mode («Inizia»), never ticked done with no set. */
      session?: boolean;
      /** A meal or intake: its multiplier ("1" when none); −/+ when open. */
      servings?: string | null;
      /**
       * Its value's tile grown (an intake's dose §273, a weigh-in §277): open, its Progress
       * under the head; the head's tile is its `gauge` shut. The meal's box (Q-33, §8.4).
       */
      grown?: ProgressData | null;
      /** Its members as tiles under the score (a session's exercises, §283). */
      grownFacts?: Fact[];
      /** An activity's cube in place of the Progress (PAT-106, §285). */
      cube?: CubeData | null;
      /** Its exercises's set by the cube's part key: a done one changed on the cube (W-129 (23)). */
      serie?: Record<string, SetPart>;
      /** Its pausa after a warm-up and its change of exercise, as the gym's card draws them. */
      pauses?: { warmupRestS: number; transitionS: number };
      /** A reach over time, its goal a band, in place of the Progress (Q-183 (a)). */
      trend?: TrendData | null;
      /** A meal's lines' food scores, by line id (Q-184 (a), VIS-43). */
      lineScores?: Record<string, NonNullable<BoxEntry["score"]>>;
      /** «The advised» hours for each clock it opens (Q-503 (a), Q-505 (A); `advised.ts`). */
      advised?: EntryAdvised | undefined;
      /** What the band says beside its number (BD-40, BD-44): drawn by no piece yet. */
      band?: Opened;
    };
  status: Status;
  rail?: boolean;
  /** One the Piano proposes, not saved yet (Q-439 (a)): only a repeat's is taken out (PL-44). */
  proposed?: boolean;
  /** Open when first drawn: an estimate just made in the add (Q-277 (a)), or come for («link»). */
  startOpen?: boolean | "link";
  mode?: "compact" | "times";
  onRail?: () => void;
  onIntent: (intent: RowIntent) => void;
  /** −/+ on the servings: the new value, saved by the day. */
  onServings?: (servings: string) => void;
  /**
   * Its time changed from the rail (his §244): a tap on the rail's time opens the clock under the
   * entry; «HH:MM», or null for none; saved by the day.
   */
  onTime?: (time: string | null) => Promise<string | null>;
  /**
   * One end of its span changed on its open box (a sleep's bed or wake, Q-387 (a)): a tap on
   * that time opens the rail's clock under the entry; «HH:MM», saved by the day.
   */
  onEnd?: (end: "start" | "end", time: string) => Promise<string | null>;
  /** His hours for the time its clock opens on, read then (Q-493 C3): 24 shares, or none. */
  onBand?: (which: ClockFor) => Promise<number[] | null>;
  /**
   * An ingredient's amount typed in the open box (his §261, as in the Library): its line, its name,
   * the line's new quantity (the typed amount ÷ porzioni) and the amount as shown; saved by the day.
   */
  onLine?: (
    lineId: string,
    name: string,
    quantity: number,
    shown: string,
  ) => Promise<string | null>;
  /** A stored number changed on its tile (his §311): answers a refusal, or null. */
  onField?: (field: string, label: string, value: number) => Promise<string | null>;
  /** A yes/no or a choice changed on its tile (Q-51 (a), Q-386 (a)): a refusal, or null. */
  onChoice?: (
    field: string,
    label: string,
    value: string | boolean | null,
  ) => Promise<string | null>;
  /** Its note typed in its band (Q-387 (a)): a refusal, or null. */
  onNote?: (note: string) => Promise<string | null>;
  /** A food added from the open box's search, whether it is saved; a line taken out by a swipe (his §261). */
  onAddLine?: (key: string, name: string) => Promise<boolean>;
  onRemoveLine?: (lineId: string, name: string) => void;
  /** «Nell'Elenco» (W-56, Q-263 (a)): a key of its actions row where its type has it. */
  onToLibrary?: () => void;
  /** Its name is a kept meal's: that dish with this as one more ricetta, to say yes or no (W-56). */
  offer?: (Offered & { yes: () => void; no: () => void }) | undefined;
  /** «Ripeti» (PL-44): its actions and the day's toast. */
  repeating?: Repeating;
  /**
   * The foods a line is added from: each with its closed box, ranked «Adesso» here (PAT-109,
   * PAT-42) — the add's own rows, so a meal's lines add as Today's head does (S5).
   */
  cibi?: readonly (Pick<Thing, "key" | "id" | "name" | "type" | "uses" | "disused"> & {
    entry: BoxEntry;
  })[];
  /** The minute its foods are ranked for: its own time; none, now. */
  rankAt?: number;
  /** Each food's brands and packs; a line on another (Q-238 (a)): answers a refusal, or null. */
  brands?: Brands;
  onBrand?: OnBrand;
  /** A done set's numbers changed on its cube (W-129 (23)), and the words of a refusal. */
  serie?: SetActions;
  onSetFail?: (error: string) => void;
  /** Says a refusal its own piece cannot (the clock is shut by then). */
  onRefused?: (why: string) => void;
}) {
  // pictures only (W-283 (4)): a repeat's row and one with no hour, with what they lack
  const draw = useDraw();
  const ghost = !!draw && proposed && !!given.comesBack;
  const untimed = !!draw && !railed;
  const onTime = ghost && draw !== 2 ? async () => null : retimes;
  const rail = railed || (untimed && draw !== 2);
  const entry = ghost
    ? { ...given, pills: [] }
    : untimed && rail
      ? { ...given, time: "—" }
      : given;
  const drawn2 = useDrawKeys(draw, { time: given.time ?? null, ghost, untimed });
  // a finished session drawn as the gym draws it, its set changed in place (W-129 (23))
  const [open, setOpen] = useState(false);
  // only a done session is changed here; one in corso is the gym's (Q-435 (a))
  const fix = { actions: status === "done" ? set : undefined, failed: onSetFail };
  const { drawn, keeper } = useGround(entry, fix, open);
  // the search that adds a food to this entry, opened from the table's first row (his §261)
  const [adding, setAdding] = useState(false);
  // a food on its way: the search waits for the answer, and stays where it was not saved
  const [sending, setSending] = useState(false);
  // a line's «marca · confezione» drop-down, the Library's own (his §311, Q-53 (a); Q-238 (a)):
  // «product|pack», none for «Nessuna marca»; only this entry's line changes
  const brandChoice = (l: Details["lines"][number]): Partial<IngredientRow> => {
    const e = l.edit;
    const b = e?.item ? brands[e.item] : undefined;
    const ms = b?.marche ?? [];
    if (!e?.item || !onBrand || (ms.length === 0 && !b?.stati)) return {};
    const foodItem = e.item;
    const value = brandPick(e.product, e.pack);
    const key = (p: string | null) => (p ? foodItem + ":" + p : foodItem);
    // Q-292 (a): only brand · confezione, each the Library's own tile; one builder with a saved
    // meal's line in the Library (W-146)
    const options = brandOptions({ ...b, marche: ms }, value, e.unit, e.stati ?? []);
    return {
      meta:
        options.find((o) => o.value === value)?.label ?? food.meal.ingredients.noBrand,
      metaChoose: {
        label: food.meal.ingredients.brand(l.label),
        value,
        options,
        // a tap saves the line as eaten after its preps, on the brand it has (Q-332 (a))
        ...(b?.stati
          ? {
              stati: prepsRow(e.id, l.label, b.stati, e.stati, (on, said) =>
                onBrand(e.id, l.label, key(e.product), e.pack, on, said, true),
              ),
            }
          : {}),
        sorts: brandSorts(),
        save: (v) => {
          const to = brandOf(v);
          const label = options.find((o) => o.value === v)?.label ?? "";
          // its preps go with it to the new brand
          return onBrand(e.id, l.label, key(to.product), to.pack, e.stati ?? null, label);
        },
      },
    };
  };
  // each line's preps: shown at once, saved by a tap (Q-332 (a))
  const prepsRow = usePrepsRows();
  // the clock under the entry: the rail's time or one end of its span (Q-387 (a))
  const { clockOf, setClock, toggle, grown, clockAt, band } = useEntryClock(
    entry.grown,
    given.time ?? null,
    !!onEnd,
    onBand,
    onEnd,
  );
  // the rail, the same on both boxes: its mode, and a tap on its time opens the clock (VIS-60)
  // a planned's one key, on its rail and on a slide to the right (PAT-15)
  const rkey = railKey(entry, status, onIntent, useGo());
  const flip = () => onIntent(status === "done" ? "planned" : "done");
  const railing = {
    rail,
    mode,
    ...(startOpen ? { startOpen: true } : {}),
    ...(onRail ? { onRail } : {}),
    ...(onTime && rail ? { onTime: () => toggle("time"), onTimeSave: onTime } : {}),
    ...(rkey && railed ? { railKey: rkey } : {}),
  };
  // Shown at once, the server's value when it comes back (optimistic, UI-59).
  const [served, setServed] = useState(entry.servings ?? null);
  useEffect(() => setServed(entry.servings ?? null), [entry.servings]);
  const serve = (dir: 1 | -1) => {
    if (served === null || !onServings) return;
    const next = stepServings(served, dir);
    if (next === served) return;
    setServed(next);
    onServings(next);
  };
  const serveTyped = (n: number) => {
    if (served === null || !onServings) return;
    const next = typedServings(n);
    if (next === served) return;
    setServed(next);
    onServings(next);
  };
  const stays = proposed && !entry.comesBack;
  const [dx, setDx] = useState(0);
  const drag = useRef<Drag | null>(null);
  const width = useRef(1);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, axis: null };
    width.current = e.currentTarget.offsetWidth || 1;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    // a planned slides to the right too: its rail's key (PAT-15)
    const x = dragShift(drag.current, e, !!rkey);
    if (x !== null) setDx(stays ? Math.max(0, x) : x);
  };
  const up = () => {
    // the drag's own shift, not the drawn one: on a busy page it is behind (`Drag`)
    const x = drag.current?.dx ?? 0;
    const far = (stays ? Math.max(0, x) : x) / width.current;
    drag.current = null;
    setDx(0);
    if (far < -REMOVE_AT) onIntent("remove");
    else if (far > REMOVE_AT) rkey?.onClick();
  };

  const type = entryType(entry.type);
  // what every entry has (OBJ-79), each its own tile (VIS-111): estimate, origine, context; its
  // note a band
  const about = entry.details?.voce;
  // its note: on an entry whose box does its old page's work (Q-387 (a)) a key in the actions row,
  // typed there (PAT-13 R9, Q-392 (a); his W-134), even empty; elsewhere, written, a band to
  // read; never when it is the title (a faccenda's); open, the meta that only says it again goes
  // (rule 03)
  const editsNote = !!onNote && !!entry.details?.inPlace && about?.note !== entry.title;
  const noteBand =
    !editsNote &&
    about?.note !== entry.title &&
    !!about?.note &&
    about.note !== entry.meta;
  const noteSaid =
    editsNote &&
    !!about?.note &&
    !!entry.meta &&
    about.note.startsWith(entry.meta.replace(/…$/, ""));
  const facts = [
    // its cost is the € tile (Q-237 (a), his 2 Dec «deve essere anche nella timeline"), not a fact
    ...(entry.details?.stats ?? [])
      .filter((x) => x.key !== "cost")
      .map((x) => ({
        // his own tracker's values go under the bare entry's one slot
        slot:
          type === ENTRY
            ? "field"
            : x.key.startsWith("stima:")
              ? "label"
              : slotOfField(type, x.key),
        key: x.label,
        label: x.label,
        shown: x.value,
        ...(x.num !== undefined && onField
          ? {
              edit: {
                value: x.num,
                save: (n: number) => onField(x.key, x.label, n),
                ...(x.whole ? { digits: 0 } : {}),
                ...(x.grouped ? { grouped: true } : {}),
                // an estimate just made: its kcal is the field to type first (Q-277 (a))
                ...(startOpen && x.key === "stima:kcal" && Number.isNaN(x.num)
                  ? { open: true }
                  : {}),
              },
            }
          : {}),
        ...(x.choice && onChoice
          ? {
              choose: {
                value: x.choice.value,
                options: x.choice.options,
                // not set yet: «—» first, a tap sets it (Q-387 (a))
                ...(x.choice.unset ? { none: "—" } : {}),
                save: (v: string) =>
                  onChoice(
                    x.key,
                    x.label,
                    v === "" ? null : x.choice!.bool ? v === "true" : v,
                  ),
              },
            }
          : {}),
        // its drawing behind, its family's colour (W-125 A)
        ...(x.drawn
          ? {
              drawn: {
                glyph: { field: x.drawn.field },
                fam: x.drawn.fam,
                quiet: x.drawn.quiet,
              },
            }
          : {}),
      })),
    // never how sure it is («Stima 60 %»): the user's 24 Dec
    ...(["origin", "context"] as const).flatMap((k) =>
      about?.[k]
        ? [{ slot: k, key: k, label: common.slots[k] ?? k, shown: about[k]! }]
        : [],
    ),
    // its grown value's tiles (a reach's days at the goal, its burn): the value's own slot
    ...(entry.grownFacts ?? []).map((f) => ({
      ...f,
      slot: grownField(type)?.slot ?? f.key,
    })),
  ];
  // a cucinato's lines behind their door, read only (ATT-70)
  const lines = hands(type)["lines"] === "rows" ? (entry.details?.lines ?? []) : [];

  // a stima's name, numbers and price are typed in its box (W-56)
  const { weight, source, ...typed } = mealEstimateBox(entry, onField, onChoice) ?? {};
  const mealEstimate = "onRename" in typed || "asks" in typed ? typed : undefined;

  // Opened, the meal's actions row (PAT-101, ACT-03, ACT-49): the porzioni once, as a stepper,
  // and the trash at its end; deleting is also a swipe to the left (FOOD-47).
  const stepping = served !== null && !!onServings;
  const again = useRepeat({ ...entry, title: called(entry) }, repeating);
  const own: PlanAction[] = [
    ...drawn2,
    ...(stepping
      ? [
          {
            key: "servings",
            label: "Porzioni",
            step: {
              // «× 1,5»: the sign back, the tile drawn better (his §215; was bare, §163)
              value: F.input(Number(served), 2),
              prefix: "×",
              minus: "Meno porzioni di " + called(entry),
              plus: "Più porzioni di " + called(entry),
            },
            onMinus: () => serve(-1),
            onPlus: () => serve(1),
            // typed by hand too (W-48)
            typed: { value: F.input(Number(served), 2), onSet: serveTyped },
          },
        ]
      : []),
    ...(proposed ? [] : [...libraryAct(entry.type, onToLibrary), ...again]),
    ...(stays || ghost
      ? []
      : [
          {
            key: "delete",
            label: "Elimina",
            aria: "Elimina " + called(entry),
            danger: "delete" as const,
            onClick: () => onIntent("remove"),
          },
        ]),
  ];
  // offered as a ricetta, the tick and the cross alone, as two meals joined (R1, W-159)
  const actions = offer ? offerActs(offer) : own;
  const told = (saved: Promise<string | null>) =>
    void saved.then((why) => why && onRefused?.(why));
  const aside = useAsideTile(entry.id ?? "", entry.details?.aside, onChoice, told);
  // an entry just added starts open: the page scrolls until its last row, the amount, is 8 px
  // above the dock (his W-119, Q-382 (a)); already in sight, nothing moves. Drawn first as the
  // pick's short line, it grows when the server's entry comes: checked again as it grows, 3 s
  const self = useRef<HTMLDivElement>(null);
  const opensAt = useRef(startOpen);
  useEffect(() => {
    const el = self.current;
    if (!opensAt.current || !el) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const reveal = () => {
      const r = el.getBoundingClientRect();
      const floor = dockTop() - 8;
      if (r.top >= 0 && r.bottom <= floor) return;
      const by = r.bottom - floor;
      // come for and taller than the screen: its head, under the day's band (96, `.k-crit`)
      const top = startOpen === "link" ? Math.min(by, r.top - 96) : by;
      window.scrollBy({ top, behavior: still ? "auto" : "smooth" });
    };
    const grows =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reveal);
    grows?.observe(el);
    const go = requestAnimationFrame(reveal);
    const stop = setTimeout(() => grows?.disconnect(), 3000);
    return () => {
      cancelAnimationFrame(go);
      clearTimeout(stop);
      grows?.disconnect();
    };
  }, []);
  // The «× n» pill says what the stepper already says: once only (his §135).
  const shown =
    stepping && entry.pills
      ? { ...entry, pills: entry.pills.filter((p) => !p.t.startsWith("×\u00a0")) }
      : entry;

  return (
    <>
      {keeper}
      <SwipeRow
        ref={self}
        by={dx}
        under={{ right: rkey?.word, left: "Elimina" }}
        {...(entry.l0 && entry.id ? { part: entry.id } : {})}
        {...(stays
          ? {}
          : {
              label: called(entry) + ": Canc per eliminare",
              onRemove: () => onIntent("remove"),
            })}
        finger={{ down, move, up }}
      >
        {entry.l0 ? (
          // A meal: the one box of every place (PAT-30); the day adds its porzioni and «Elimina».
          <MealBox
            // the Library's box (his §205): its dish is the title, its moment and a tick in a
            // band over it when open, its moment's icon first when shut
            // a stima's title is typed (a hold), so it is no link while open
            {...mealEstimate}
            entry={asMeal(shown, entry.l0.kcal?.v, !!mealEstimate?.onRename)}
            band={{
              // no moment yet (nothing typed): its name is the title under it, never twice
              label:
                mealEstimate &&
                shown.title === (entry.details?.named ?? entry.details?.lines[0]?.label)
                  ? NAMES.meal!
                  : shown.title,
              done: status === "done",
              tick: status === "done" ? STATUS_LABEL.planned : STATUS_LABEL.done,
              // a planned's key is the ring on its rail, said once (Q-404 (a), rule 03)
              ...(rkey ? {} : { onTick: flip }),
            }}
            data={withSource(entry.l0, source)}
            // its estimate, origine, context as every entry's tiles, its note a band (ATT-144)
            {...mealPlan("meal", {
              details: entry.details ?? null,
              stepper: true,
              facts: [
                ...(weight ? [{ slot: "label", ...weight }] : []),
                ...facts.filter((f) => f.slot in (about ?? {})),
              ],
              ...(about?.note
                ? { bands: [{ slot: "note", key: "note", note: { text: about.note } }] }
                : {}),
            })}
            factsLabel={shown.title}
            {...(offer
              ? offerWays(
                  offer,
                  // one porzione's, as the ricette beside it
                  entry.l0.kcal && entry.l0.kcal.v / (Number(entry.servings) || 1),
                  mealPlan("meal", { details: entry.details ?? null }).slots,
                )
              : {})}
            // shut, the Library's row: its mini score with the number over it, the kcal with its unit
            density="row"
            {...railing}
            actions={actions}
            // the same box as the Library's (his §199): the measures linked to the score, its
            // ingredients as the second half — read only here until an entry's lines change in
            // place (ADR-0007)
            sources={CRITERION_SOURCES}
            {...(() => {
              const c = entry.details?.stats.find((s) => s.key === "cost");
              if (mealEstimate?.price) return {};
              return c
                ? {
                    price: {
                      v: c.value,
                      w: "",
                      shares: (entry.details?.lines ?? []).map((l) => l.cents ?? 0),
                      costs: (entry.details?.lines ?? []).map((l) => ({
                        label: l.label,
                        shown: l.cents === undefined ? "—" : F.num(l.cents / 100, "€"),
                      })),
                    },
                  }
                : {};
            })()}
            {...(entry.details?.lines.length
              ? {
                  words: food.meal.views,
                  ingredients: (
                    <IngredientTable
                      rows={entry.details.lines.map((l, i) => ({
                        key: l.edit?.id ?? l.label + ":" + i,
                        name: l.label,
                        // only the amount: its kcal and price are in the measures and the cost
                        amount: l.value.split(" · ")[0] ?? l.value,
                        value: l.edit?.amount ?? 0,
                        unit: l.edit?.unit ?? "",
                        // its food's small score, as the Library's shut row (Q-184 (a))
                        ...(l.edit && entry.lineScores?.[l.edit.id]
                          ? { score: entry.lineScores[l.edit.id] }
                          : {}),
                        // typed in place, as in the Library (his §261): only this entry changes
                        editable: !!(l.edit && onLine && !l.edit.mealEstimate),
                        // its «marca · confezione», changed in place as in the Library (Q-238 (a))
                        ...brandChoice(l),
                        ...(l.href ? { href: l.href } : {}),
                        ...(l.cents !== undefined &&
                        entry.details!.lines.some((x) => x.cents)
                          ? {
                              cost: {
                                text: F.num(l.cents / 100, "€"),
                                w:
                                  (l.cents /
                                    entry.details!.lines.reduce(
                                      (a, x) => a + (x.cents ?? 0),
                                      0,
                                    )) *
                                  100,
                              },
                            }
                          : {}),
                      }))}
                      words={{
                        add: food.meal.ingredients.add,
                        edit: food.meal.ingredients.edit,
                        remove: food.meal.ingredients.swipe,
                      }}
                      {...(onAddLine && foods.length > 0
                        ? { onAdd: () => setAdding((a) => !a) }
                        : {})}
                      {...aside}
                      finding={
                        adding &&
                        onAddLine && (
                          <LineAdd
                            cibi={foods}
                            rankAt={rankAt}
                            busy={sending}
                            onPick={async (t) => {
                              setSending(true);
                              const saved = await onAddLine(t.id, t.name);
                              setSending(false);
                              if (saved) setAdding(false);
                            }}
                            onClose={() => setAdding(false)}
                          />
                        )
                      }
                      onSet={(key, total) => {
                        const l = entry.details?.lines.find((x) => x.edit?.id === key);
                        if (!l?.edit || !onLine || !(total > 0)) return;
                        return onLine(
                          l.edit.id,
                          l.label,
                          +(total / l.edit.servings).toFixed(2),
                          F.num(total, l.edit.unit),
                        );
                      }}
                      onRemove={(key) => {
                        const l = entry.details?.lines.find((x) => x.edit?.id === key);
                        if (l?.edit && onRemoveLine) onRemoveLine(l.edit.id, l.label);
                      }}
                    />
                  ),
                }
              : {})}
          />
        ) : (
          // Every other entry, the dose's grammar (his §272–§273; Q-33 (a), target.md §8.4;
          // PAT-108, types-left §4): one line shut, its value's tile the instrument when it
          // has one; open, the same line, the tile grown under it, its other values and what
          // every entry has as tiles, one actions row with the tick — no sentence, no page.
          <PlanBox
            // open, the head drops a value a tile below says and edits: said once (rule 03;
            // his 1 Dec, the steps's «8.000» twice)
            entry={
              open &&
              shown.value &&
              (facts.some((f) => f.shown === shown.value && "edit" in f) ||
                // an estimate's kcal: its tile below says it and takes it (rule 03)
                facts.some((f) => f.slot === "label"))
                ? { ...shown, value: "", ...(noteSaid ? { meta: "" } : {}) }
                : open && noteSaid
                  ? { ...shown, meta: "" }
                  : shown
            }
            onOpened={setOpen}
            // a stima still waiting for its numbers, renamed where its name is the title
            {...(mealEstimate?.onRename && shown.title === entry.details?.lines[0]?.label
              ? { onRename: mealEstimate.onRename }
              : {})}
            {...(() => {
              const c = entry.details?.stats.find((s) => s.key === "cost");
              return c ? { price: { v: c.value, w: "" } } : {};
            })()}
            density="row"
            {...railing}
            // its instrument and its other values (a weigh-in's conditions, its waist: one
            // sideways row of tiles) as data, by slot key: the box draws the approved pieces
            // (PAT-108)
            {...planBox(type, {
              ...(lines.length > 0
                ? {
                    doors: {
                      lines: {
                        rows: lines.map((l) => ({
                          fam: entry.fam,
                          title: l.label,
                          value: l.value,
                        })),
                      },
                    },
                  }
                : {}),
              instruments: drawn
                ? [
                    {
                      slot: grownSlot(type) ?? "grown",
                      key: "cube",
                      ...drawn,
                    },
                  ]
                : entry.trend
                  ? [
                      {
                        slot: grownSlot(type) ?? "grown",
                        key: "trend",
                        trend: entry.trend,
                      },
                    ]
                  : entry.grown
                    ? [
                        {
                          slot: grownSlot(type) ?? "grown",
                          key: "grown",
                          andamento: grown!,
                        },
                      ]
                    : [],
              ...(facts.length > 0 ? { facts } : {}),
              // a diario's title is its note: said once (rule 3)
              ...(noteBand
                ? {
                    bands: [
                      {
                        slot: "note",
                        key: "note",
                        note: { text: about?.note ?? "" },
                      },
                    ],
                  }
                : {}),
            })}
            {...(facts.length > 0 ? { factsLabel: entry.title } : {})}
            actions={[
              ...actions,
              ...noteAct(about?.note ?? "", editsNote ? onNote : undefined),
              // a done's way back; a planned's key is on its rail, a session's too (Q-405 (a))
              ...(rkey ? [] : [null]).map(() => ({
                key: "tick",
                label: status === "done" ? STATUS_LABEL.planned : STATUS_LABEL.done,
                icon: "done" as const,
                pressed: status === "done",
                onClick: flip,
              })),
            ]}
          />
        )}
      </SwipeRow>
      {clockOf && (clockOf === "time" ? onTime : onEnd) && (
        <OnRail as="clock" wide={mode === "times"}>
          <ClockPicker
            key={clockOf}
            value={clockAt}
            band={band}
            advised={entry.advised?.[clockOf]}
            onSave={(t) => {
              setClock(null);
              if (t === clockAt) return;
              told(clockOf === "time" ? onTime!(t) : onEnd!(clockOf, t));
            }}
            // a span's end must stay: no «Senza orario» there
            {...(clockOf === "time" && !ghost && !untimed
              ? {
                  onClear: () => {
                    setClock(null);
                    if (entry.time) told(onTime!(null));
                  },
                }
              : {})}
            onCancel={() => setClock(null)}
          />
        </OnRail>
      )}
    </>
  );
}
