"use client";
/**
 * One entry on the day (V-01 rows): its Box, with «Fatto» and «Salta» when
 * it is planned and «Ripristina» when it was skipped; swiped left past a
 * third of its width, or Delete pressed on it, it goes to the trash. The
 * gesture locks to the axis it starts on, so the page still scrolls.
 * What happens next (the server, the toast's Undo) is the day's: this
 * component only says which.
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  AddTile,
  F,
  ClockPicker,
  IngredientTable,
  type IngredientRow,
  dragShift,
  type Drag,
  MealBox,
  PlanBox,
  type AndamentoData,
  type CubeData,
  type TrendData,
  type Fact,
  type BoxAct,
  type BoxEntry,
  type NutrientsData,
  type PlanAction,
  RowVoto,
  type ChoiceOption,
  brandTint,
} from "@lifeos/kit";
import { disusedChips, disusedFilter } from "@/core/catalog/disused";
import { LINE_TYPES, rankNow, thingFacts, type Thing } from "@/core/things/things";
import { mealPlan } from "@/features/box/meal";
import {
  grownField,
  grownSlot,
  hands,
  planBox,
  slotOfField,
  voceType,
} from "@/features/box/plan";
import { VOCE } from "@/core/engines/view";
import { CRITERION_SOURCES } from "@/features/food/lines-score";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";
import { add } from "@/i18n/add";

const addWords = add.inPlace;
import type { Details } from "./details";
import { STATUS_LABEL, type Status } from "./filter";
import { stepServings, typedServings } from "./servings";

/** Each cibo's marche and their packs, by cibo id (Q-238 (a)): a line's drop-down. */
type Score = NonNullable<BoxEntry["score"]>;

export type Brands = Readonly<
  Record<
    string,
    {
      /**
       * The cibo has its values cooked (FD-95): each choice offered cooked too, with the cibo's
       * cooked voto and its cooked/raw weight ratio, when known.
       */
      cooked?: { ratio?: number; score?: Score };
      marche: readonly {
        id: string;
        name: string;
        /** Its voto per 100 kcal, as its box in the Elenco (Q-292 (a)). */
        score?: NonNullable<BoxEntry["score"]>;
        /** Each confezione with its price in cents and its size, when known. */
        packs: readonly { id: string; name: string; cents?: number; size?: number }[];
      }[];
    }
  >
>;

export type RowIntent = "done" | "skipped" | "planned" | "remove";

const REMOVE_AT = 0.35;

/** A stima's misure, as its toast names them (Q-277 (a)). */
const STIMA_WORDS: Record<string, string> = {
  kcal: "Kcal",
  protein: "Proteine",
  carbs: "Carboidrati",
  fat: "Grassi",
  fiber: "Fibre",
  salt: "Sale",
};

export function EntryRow({
  entry,
  status,
  rail = true,
  startOpen = false,
  mode = "compact",
  onRail,
  onIntent,
  onServings,
  onTime,
  onLine,
  onField,
  onAddLine,
  onRemoveLine,
  cibi = [],
  rankAt,
  brands = {},
  onBrand,
}: {
  /** `l0`: a meal's thin macro bars (the boards' L0); `details`: what the open box shows. */
  entry: BoxEntry & {
    l0?: NutrientsData | null;
    /** Its key: a meal says it (`data-part`) so the day's band lights it when in view (§150). */
    id?: string;
    /** Its kind's key: the plan its box is checked against (PAT-108). */
    type?: string;
    details?: Details | null;
    /** A session in progress: «Riprendi» instead of «Fatto» and «Salta». */
    running?: boolean;
    /** A previsto's ritmo or blocco: the first tile of its action row, opening it (PAT-97). */
    origin?: { t: string; href: string } | null;
    /** A session: begun in gym mode («Inizia»), never ticked done with no set. */
    session?: boolean;
    /** A meal or intake: its multiplier ("1" when none); −/+ when open. */
    servings?: string | null;
    /**
     * Its value's tile grown (an assunzione's dose §273, a weigh-in §277): open, its Andamento
     * under the head; the head's tile is its `gauge` shut. The pasto's box (Q-33, §8.4).
     */
    grown?: AndamentoData | null;
    /** Its members as tiles under the voto (a session's exercises, §283). */
    grownFacts?: Fact[];
    /** An activity's cube in place of the Andamento (PAT-106, §285). */
    cube?: CubeData | null;
    /** A reach over time, its goal a band, in place of the Andamento (Q-183 (a)). */
    trend?: TrendData | null;
    /** A pasto's lines' cibo voti, by line id (Q-184 (a), VIS-43). */
    lineScores?: Record<string, NonNullable<BoxEntry["score"]>>;
  };
  status: Status;
  rail?: boolean;
  /** Open when first drawn: a stima just made in the add (Q-277 (a)). */
  startOpen?: boolean;
  mode?: "compact" | "times";
  onRail?: () => void;
  onIntent: (intent: RowIntent) => void;
  /** −/+ on the servings: the new value, saved by the day. */
  onServings?: (servings: string) => void;
  /**
   * Its time changed from the rail (his §244): a tap on the rail's time opens the clock under the
   * voce; «HH:MM», or null for none; saved by the day.
   */
  onTime?: (time: string | null) => void;
  /**
   * An ingredient's amount typed in the open box (his §261, as in the Elenco): its line, its name,
   * the line's new quantity (the typed amount ÷ porzioni) and the amount as shown; saved by the day.
   */
  onLine?: (lineId: string, name: string, quantity: number, shown: string) => void;
  /** A stored number changed on its tile (his §311): answers a refusal, or null. */
  onField?: (field: string, label: string, value: number) => Promise<string | null>;
  /** A cibo added from the open box's search, a line taken out by a swipe (his §261). */
  onAddLine?: (key: string, name: string) => void;
  onRemoveLine?: (lineId: string, name: string) => void;
  /**
   * The cibi a riga is added from: each with its closed box, ranked «Adesso» here (PAT-109,
   * PAT-42) — the add's own rows, so a pasto's righe add as Oggi's head does (S5).
   */
  cibi?: readonly (Pick<Thing, "key" | "id" | "name" | "type" | "uses" | "disused"> & {
    entry: BoxEntry;
  })[];
  /** The minute its cibi are ranked for: its own time; none, now. */
  rankAt?: number;
  /** Each cibo's marche and packs; a line on another (Q-238 (a)): answers a refusal, or null. */
  brands?: Brands;
  onBrand?: (
    lineId: string,
    name: string,
    key: string,
    format: string | null,
    cooked: boolean,
    label: string,
  ) => Promise<string | null>;
}) {
  // the search that adds a cibo to this voce, opened from the table's first row (his §261)
  const [adding, setAdding] = useState(false);
  // a line's «marca · confezione» drop-down, the Elenco's own (his §311, Q-53 (a); Q-238 (a)):
  // «product|pack», none for «Nessuna marca»; only this voce's line changes
  const brandChoice = (l: Details["lines"][number]): Partial<IngredientRow> => {
    const e = l.edit;
    const b = e?.item ? brands[e.item] : undefined;
    const ms = b?.marche ?? [];
    if (!e?.item || !onBrand || (ms.length === 0 && !b?.cooked)) return {};
    const cibo = e.item;
    // «product|pack|c», «c» when eaten cooked (FD-95)
    const pick = (p: string | null, f: string | null, c = false) =>
      (p ?? "") + "|" + (f ?? "") + "|" + (c ? "c" : "");
    const value = pick(e.product, e.pack, e.cooked === true);
    const per = e.unit === "ml" ? "l" : "kg";
    // one tile, and its cooked twin when the cibo has its values cooked (FD-95): «Cotto ·» first
    // (a cut name still shows it), the cibo's cooked voto, its € a kg over the cooked/raw weight (none without it)
    const tile = (
      p: string | null,
      f: string | null,
      label: string,
      tint: string,
      score: Score | undefined,
      cents?: number,
      perKg: number | null = null,
    ): ChoiceOption[] =>
      [false, ...(b?.cooked ? [true] : [])].map((c) => {
        const kg = !c
          ? perKg
          : perKg !== null && b?.cooked?.ratio
            ? perKg / b.cooked.ratio
            : null;
        const voto = c ? b?.cooked?.score : score;
        const sub = [
          ...(cents ? [F.num(cents / 100, "€")] : []),
          ...(kg === null ? [] : [F.num(kg, "€") + "/" + per]),
        ].join(" · ");
        return {
          value: pick(p, f, c),
          label: c ? food.meal.ingredients.cooked + " · " + label : label,
          tint,
          ...(sub ? { sub } : {}),
          ...(voto ? { score: voto } : {}),
          ...(f ? { values: { perKg: kg, voto: voto?.value ?? null } } : {}),
        };
      });
    // Q-292 (a): only marca · confezione, each the Elenco's own tile (its marca's colour, a
    // lighter shade per confezione, the order of the marche's ids as there) with its price and its
    // marca's voto; a bare marca only where it is this riga's own (proposal §13)
    const order = ms.map((m) => m.id).sort();
    const options: ChoiceOption[] = [
      // the cibo's own values: the same tile, no marca's colour
      ...tile(null, null, food.meal.ingredients.noBrand, "var(--muted)", undefined),
      ...ms.flatMap((m) => [
        ...tile(m.id, null, m.name, brandTint(order.indexOf(m.id)), m.score).filter(
          (o) => o.value === value,
        ),
        // the size first: a cut name still tells two confezioni apart; € a kg (or a l): cents
        // per gram × 1000 / 100
        ...m.packs.flatMap((k) =>
          tile(
            m.id,
            k.id,
            k.name + " · " + m.name,
            brandTint(order.indexOf(m.id), "confezione"),
            m.score,
            k.cents,
            k.cents && k.size ? (k.cents * 10) / k.size : null,
          ),
        ),
      ]),
    ];
    return {
      meta:
        options.find((o) => o.value === value)?.label ?? food.meal.ingredients.noBrand,
      metaChoose: {
        label: food.meal.ingredients.brand(l.label),
        value,
        options,
        sorts: [
          { key: "voto", label: food.meal.ingredients.brandSorts.voto },
          { key: "perKg", label: food.meal.ingredients.brandSorts.perKg, way: "up" },
        ],
        save: (v) => {
          const [p, f, c] = v.split("|");
          const label = options.find((o) => o.value === v)?.label ?? "";
          return onBrand(
            e.id,
            l.label,
            p ? cibo + ":" + p : cibo,
            f || null,
            c === "c",
            label,
          );
        },
      },
    };
  };
  // the clock under the voce, opened from the rail's time (his §244)
  const [timing, setTiming] = useState(false);
  // the rail, the same on both boxes: its mode, and a tap on its time opens the clock (VIS-60)
  const railing = {
    rail,
    mode,
    ...(startOpen ? { startOpen } : {}),
    ...(onRail ? { onRail } : {}),
    ...(onTime && rail ? { onTime: () => setTiming((t) => !t) } : {}),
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
  const [dx, setDx] = useState(0);
  const drag = useRef<Drag | null>(null);
  const width = useRef(1);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, axis: null };
    width.current = e.currentTarget.offsetWidth || 1;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const x = dragShift(drag.current, e);
    if (x !== null) setDx(x);
  };
  const up = () => {
    const removing = drag.current?.axis === "h" && dx < -width.current * REMOVE_AT;
    drag.current = null;
    setDx(0);
    if (removing) onIntent("remove");
  };

  const type = voceType(entry.type);
  // what every voce has (OBJ-79), each its own tile (VIS-111): stima, origine, contesto; its
  // nota a band
  const about = entry.details?.voce;
  const facts = [
    // its cost is the € tile (Q-237 (a), his 2 Dec «deve essere anche nella timeline"), not a fact
    ...(entry.details?.stats ?? [])
      .filter((x) => x.key !== "cost")
      .map((x) => ({
        // his own tracker's values go under the bare voce's one slot
        slot:
          type === VOCE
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
                // a stima just made: its kcal is the field to type first (Q-277 (a))
                ...(startOpen && x.key === "stima:kcal" && Number.isNaN(x.num)
                  ? { open: true }
                  : {}),
              },
            }
          : {}),
      })),
    ...(["estimate", "origin", "context"] as const).flatMap((k) =>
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
  // a cucinato's righe behind their door, read only (ATT-70)
  const lines = hands(type)["lines"] === "rows" ? (entry.details?.lines ?? []) : [];
  // where a previsto comes from opens it, first in its row (PAT-97; his 1 Dec, Q-180 (a))
  const origin: BoxAct[] =
    status === "planned" && entry.origin
      ? [
          {
            label: entry.origin.t,
            aria: entry.title + ": " + entry.origin.t,
            onClick: () => window.location.assign(entry.origin!.href),
          },
        ]
      : [];
  const acts: BoxAct[] = [
    ...origin,
    ...(status === "planned" && entry.running && entry.href
      ? [
          {
            label: "Riprendi",
            aria: entry.title + ": riprendi in palestra",
            onClick: () => window.location.assign(entry.href!),
          },
        ]
      : status === "planned" && entry.session && entry.href
        ? [
            {
              label: "Inizia",
              aria: entry.title + ": inizia in palestra",
              onClick: () => window.location.assign(entry.href!),
            },
            {
              label: "Salta",
              aria: entry.title + ": salta",
              onClick: () => onIntent("skipped"),
            },
          ]
        : status === "planned"
          ? [
              {
                label: "Fatto",
                aria: entry.title + ": segna fatto",
                onClick: () => onIntent("done"),
              },
              {
                label: "Salta",
                aria: entry.title + ": salta",
                onClick: () => onIntent("skipped"),
              },
            ]
          : status === "skipped"
            ? [
                {
                  label: "Ripristina",
                  aria: entry.title + ": rimetti tra i previsti",
                  onClick: () => onIntent("planned"),
                },
              ]
            : []),
  ];

  // Opened, the meal's actions row (PAT-101, ACT-03, ACT-49): the porzioni once, as a stepper,
  // and the trash at its end; deleting is also a swipe to the left (FOOD-47).
  const stepping = served !== null && !!onServings;
  const actions: PlanAction[] = [
    ...(stepping
      ? [
          {
            key: "servings",
            label: "Porzioni",
            step: {
              // «× 1,5»: the sign back, the tile drawn better (his §215; was bare, §163)
              value: F.input(Number(served), 2),
              prefix: "×",
              minus: "Meno porzioni di " + entry.title,
              plus: "Più porzioni di " + entry.title,
            },
            onMinus: () => serve(-1),
            onPlus: () => serve(1),
            // typed by hand too (W-48)
            typed: { value: F.input(Number(served), 2), onSet: serveTyped },
          },
        ]
      : []),
    {
      key: "delete",
      label: "Elimina",
      aria: "Elimina " + entry.title,
      danger: "delete" as const,
      onClick: () => onIntent("remove"),
    },
  ];
  const [open, setOpen] = useState(false);
  // The «× n» pill says what the stepper already says: once only (his §135).
  const shown =
    stepping && entry.pills
      ? { ...entry, pills: entry.pills.filter((p) => !p.t.startsWith("×\u00a0")) }
      : entry;

  return (
    <>
      <div
        className={"k-swipe" + (dx !== 0 ? " moving" : "")}
        {...(entry.l0 && entry.id ? { "data-part": entry.id } : {})}
        tabIndex={0}
        aria-label={entry.title + ": Canc per eliminare"}
        aria-keyshortcuts="Delete"
        onKeyDown={(e) => {
          if (
            e.target === e.currentTarget &&
            (e.key === "Delete" || e.key === "Backspace")
          )
            onIntent("remove");
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <span className="under" aria-hidden="true">
          Elimina
        </span>
        <div
          className="over"
          style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        >
          {entry.l0 ? (
            // A meal: the one box of every place (PAT-30); the day adds its porzioni and «Elimina».
            <MealBox
              // the Elenco's box (his §205): its dish is the title, its moment and a tick in a
              // band over it when open, its moment's icon first when shut
              entry={asMeal(shown, entry.l0.kcal?.v)}
              band={{
                label: shown.title,
                done: status === "done",
                tick: status === "done" ? STATUS_LABEL.planned : STATUS_LABEL.done,
                onTick: () => onIntent(status === "done" ? "planned" : "done"),
              }}
              data={entry.l0}
              // its stima, origine, contesto as every voce's tiles, its nota a band (ATT-144)
              {...mealPlan("meal", {
                details: entry.details ?? null,
                stepper: true,
                facts: facts.filter((f) => f.slot in (about ?? {})),
                ...(about?.note
                  ? { bands: [{ slot: "note", key: "note", note: { text: about.note } }] }
                  : {}),
              })}
              factsLabel={shown.title}
              // a stima's numbers typed in its misure (FD-92, Q-277 (a)): its one riga's
              {...(onField && facts.some((f) => f.slot === "label")
                ? {
                    save: (k: string, n: number) =>
                      onField(
                        "stima:" + (k === "fiber" ? "fibre" : k),
                        STIMA_WORDS[k] ?? k,
                        n,
                      ),
                  }
                : {})}
              // shut, the Elenco's row: its mini voto with the number over it, the kcal with its unit
              density="row"
              {...railing}
              acts={acts}
              actions={actions}
              // the same box as the Elenco's (his §199): the misure linked to the voto, its
              // ingredients as the second half — read only here until a voce's lines change in
              // place (ADR-0007)
              sources={CRITERION_SOURCES}
              {...(() => {
                const c = entry.details?.stats.find((s) => s.key === "cost");
                return c
                  ? {
                      price: {
                        v: c.value,
                        w: "",
                        shares: (entry.details?.lines ?? []).map((l) => l.cents ?? 0),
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
                          // only the amount: its kcal and price are in the misure and the cost
                          amount: l.value.split(" · ")[0] ?? l.value,
                          value: l.edit?.amount ?? 0,
                          unit: l.edit?.unit ?? "",
                          shares: [],
                          // its cibo's small voto, as the Elenco's shut row (Q-184 (a))
                          ...(l.edit && entry.lineScores?.[l.edit.id]
                            ? { score: entry.lineScores[l.edit.id] }
                            : {}),
                          // typed in place, as in the Elenco (his §261): only this voce changes
                          editable: !!(l.edit && onLine && !l.edit.stima),
                          // its «marca · confezione», changed in place as in the Elenco (Q-238 (a))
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
                        {...(onAddLine && cibi.length > 0
                          ? { onAdd: () => setAdding((a) => !a) }
                          : {})}
                        finding={
                          adding &&
                          onAddLine && (
                            <AddTile
                              results={rankNow(
                                cibi,
                                rankAt ??
                                  new Date().getHours() * 60 + new Date().getMinutes(),
                              ).map((t) => ({
                                id: t.key,
                                name: t.name,
                                type: t.type,
                                ...disusedChips(t),
                                ...thingFacts(
                                  t,
                                  rankAt ??
                                    new Date().getHours() * 60 + new Date().getMinutes(),
                                ),
                                thing: t,
                                // the riga's own row, not a box in the box (VIS-04): Q-272 (a)
                                node: (
                                  // the riga's own cells (Q-291 (a), Q-272 (a)): name · what a tap
                                  // adds · voto, as the riga it becomes — no box in the box
                                  <span className="k-itable voted" role="table">
                                    <span className="k-irow" role="row">
                                      <span className="k-iname" role="cell">
                                        <span className="k-clip">{t.name}</span>
                                      </span>
                                      <span className="k-iqty" role="cell">
                                        <span className="k-iamount fixed">
                                          {t.entry.value ?? ""}
                                        </span>
                                      </span>
                                      <span className="k-ivoto" role="cell">
                                        {t.entry.score && (
                                          <RowVoto score={t.entry.score} />
                                        )}
                                      </span>
                                    </span>
                                  </span>
                                ),
                              }))}
                              types={LINE_TYPES.filter((k) =>
                                cibi.some((t) => t.type === k),
                              ).map((k) => ({ key: k, label: addWords.types[k] }))}
                              // what he hardly uses, out until this is on (MOD-20, Q-300 (a))
                              filters={disusedFilter(cibi, common.list.disused)}
                              sorts={add.sorts}
                              onPick={(r) => {
                                setAdding(false);
                                onAddLine(r.thing.id, r.name);
                              }}
                              words={{
                                add: food.meal.ingredients.add,
                                search: food.meal.ingredients.find,
                                name: addWords.name,
                                close: addWords.close,
                                none: addWords.none,
                              }}
                              onClose={() => setAdding(false)}
                              // a new cibo is made in the Elenco's cibi (its head makes in place)
                              makeHref="/cibo/elenco?vista=cibi"
                            />
                          )
                        }
                        onSet={(key, total) => {
                          const l = entry.details?.lines.find((x) => x.edit?.id === key);
                          if (!l?.edit || !onLine || !(total > 0)) return;
                          onLine(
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
            // Every other voce, the dose's grammar (his §272–§273; Q-33 (a), target.md §8.4;
            // PAT-108, types-left §4): one line shut, its value's tile the instrument when it
            // has one; open, the same line, the tile grown under it, its other values and what
            // every voce has as tiles, one actions row with the tick — no sentence, no page.
            <PlanBox
              // open, the head drops a value a tile below says and edits: said once (rule 03;
              // his 1 Dec, the passi's «8.000» twice)
              entry={
                open &&
                shown.value &&
                (facts.some((f) => f.shown === shown.value && "edit" in f) ||
                  // a stima's kcal: its tile below says it and takes it (rule 03)
                  facts.some((f) => f.slot === "label"))
                  ? { ...shown, value: "" }
                  : shown
              }
              onOpened={setOpen}
              {...(() => {
                const c = entry.details?.stats.find((s) => s.key === "cost");
                return c ? { price: { v: c.value, w: "" } } : {};
              })()}
              density="row"
              {...railing}
              acts={acts}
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
                instruments: entry.cube
                  ? [{ slot: grownSlot(type) ?? "grown", key: "cube", cube: entry.cube }]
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
                            andamento: entry.grown,
                          },
                        ]
                      : [],
                ...(facts.length > 0 ? { facts } : {}),
                // a diario's title is its nota: said once (rule 3)
                ...(about?.note && about.note !== entry.title && about.note !== entry.meta
                  ? { bands: [{ slot: "note", key: "note", note: { text: about.note } }] }
                  : {}),
              })}
              {...(facts.length > 0 ? { factsLabel: entry.title } : {})}
              actions={[
                ...actions,
                {
                  key: "tick",
                  label: status === "done" ? STATUS_LABEL.planned : STATUS_LABEL.done,
                  icon: "done" as const,
                  pressed: status === "done",
                  onClick: () => onIntent(status === "done" ? "planned" : "done"),
                },
              ]}
            />
          )}
        </div>
      </div>
      {timing && onTime && (
        <div className={"k-railed" + (mode === "times" ? " wide" : "")}>
          <ClockPicker
            value={entry.time ?? null}
            onSave={(t) => {
              setTiming(false);
              if (t !== entry.time) onTime(t);
            }}
            onClear={() => {
              setTiming(false);
              if (entry.time) onTime(null);
            }}
            onCancel={() => setTiming(false)}
          />
        </div>
      )}
    </>
  );
}

/** A day's meal as the Elenco's box (his §205): its dish the title, the moment goes to the band. */
function asMeal<
  T extends { title: string; meta?: string; value?: string; nameHref?: string },
>(e: T, kcal?: number): T {
  const dish = e.meta?.split(" · ")[0];
  const value = kcal !== undefined ? { value: F.num(Math.round(kcal), "kcal") } : {};
  if (!dish) return { ...e, ...value };
  const { meta: _meta, ...rest } = e;
  // open, its name goes to its pasto or its one cibo, by id (`mealHref`, W-50 (1)); else the
  // name searched in the pasti (his §160, §210)
  const nameHref =
    e.nameHref ?? "/cibo/elenco?vista=pasti&cerca=" + encodeURIComponent(dish);
  return { ...rest, title: dish, nameHref, ...value } as T;
}
