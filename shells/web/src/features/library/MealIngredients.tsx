"use client";
/**
 * A meal's «Ingredienti» band in its Library box (his §169, §172): the kit's `IngredientTable` —
 * first the meals it holds, each its own row of the Library and its × k (MOD-23, Q-630 (a)): a tap
 * goes to that meal, or, where it is made in more ways, opens its ricette under it, another one a tap
 * away (Q-695 (a)); then its own foods, each amount typed in place. A row swiped left goes out,
 * a held meal's foods with it. The first row turns the band into one search of the foods and the
 * saved meals (W-159: a meal is put inside another from here).
 */
import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { F, IngredientTable, MealBox, stored, type IngredientRow } from "@lifeos/kit";
import {
  brandOf,
  brandOptions,
  brandPick,
  brandSorts,
  type BrandChoices,
} from "@/features/box/brand-choice";
import { RICETTA, usePrepsRows, type PrepsOf } from "@/features/box/preps-row";
import { LineAddRead, type ReadLines } from "@/features/add/LineAdd";
import { askOnce, type Lost } from "@/features/day/ask-once";
import type { Asked } from "@lifeos/core/sync/asked";
import type { Answer, VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import { canBeHeld } from "@lifeos/core/things/things";
import { useDaysPlace, type DaysGiven } from "./days-place";
import { foodsCents, lineAt, lineIds } from "./held";
import type { LibraryRow, MealFood } from "./library";
import type { HeldWays } from "./ways";

const w = food.meal.ingredients;

type Groups = NonNullable<NonNullable<LibraryRow["meal"]>["ingredients"]>;

/** By meal, or by the line held: the changes of what it holds whose answer never came. */
const lostHolds = new Map<string, { lost: Lost }>();

/** Asked again after a lost answer it is the same one, stored once. */
async function once(
  key: string,
  what: string,
  send: (by: Asked) => Promise<Answer>,
): Promise<Answer> {
  let no: Answer | null = null;
  const done = await askOnce(lostHolds, key, { lost: [] }, what, async (by) => {
    const r = await send(by);
    if (r.ok) return r;
    no = r;
    return null;
  });
  return done ?? no!;
}

/** A meal put inside another. */
export const holdOnce = (
  hold: NonNullable<VerbServer["meal"]>["hold"],
  mealId: string,
  heldId: string,
) => once(mealId, heldId, (by) => hold(mealId, heldId, by));

/** A held meal on another ricetta of its dish. */
export const swapOnce = (
  swap: NonNullable<NonNullable<VerbServer["meal"]>["swap"]>,
  mealId: string,
  heldId: string,
  toId: string,
) => once(mealId + ":" + heldId, toId, (by) => swap(mealId, heldId, toId, by));

/** Every food of a meal once, what its held meals bring and its own summed. Pure. */
export function mealFoods(g: Groups): MealFood[] {
  const by = new Map<string, MealFood>();
  for (const f of [...g.held.flatMap((h) => h.foods), ...g.own]) {
    const had = by.get(f.key);
    by.set(f.key, had ? { ...had, quantity: had.quantity + f.quantity } : f);
  }
  return [...by.values()];
}

/** A food's cost in cents, from its price per 100 (W-40 zone 5); null where it has none. */
const cents = (f: MealFood) =>
  f.centsPer100 ? (f.quantity * f.centsPer100) / 100 : null;

/** A meal's price from its foods (W-40 zone 5): «≈ 1,20 €», and how many have none. */
export function mealPrice(ingredients: Groups): {
  v: string;
  w: string;
  shares: number[];
  costs: { label: string; shown: string }[];
} | null {
  const lines = mealFoods(ingredients);
  const cs = lines.map(cents);
  const priced = foodsCents(lines);
  if (priced <= 0) return null;
  const missing = cs.filter((c) => c === null).length;
  return {
    v: "≈ " + F.num(Math.round(priced) / 100, "€"),
    w: missing ? missing + " senza prezzo" : "",
    shares: cs.map((c) => c ?? 0),
    // each line's cost, named: the € tile's own tiles (Q-469 (S))
    costs: cs.map((c, i) => ({
      label: lines[i]!.name,
      shown: c === null ? "—" : F.num(c / 100, "€"),
    })),
  };
}

/** A meal's preps in its Library box: its foods's, read on open, and each line's pick held. */
type MealPreps = {
  prepsOf: Record<string, PrepsOf>;
  row: ReturnType<typeof usePrepsRows>;
};

/**
 * A saved meal's box in the Library with its preps (Q-410 (a)): its own lines's foods with their
 * preps read when the box opens (W-10: never with the list) and again when a food joins or
 * leaves or a preset changes. Keeping and warming are picked line by line, never for the whole
 * meal (his W-102, 6 Dec; PAT-113).
 */
export function LibraryMealBox({
  id,
  groups,
  server,
  table,
  usedIn,
  onOpenChange,
  thing,
  days,
  told,
  ...box
}: Omit<ComponentProps<typeof MealBox>, "ingredients" | "time"> &
  DaysGiven & {
    /** Whose days they are: the dish, `as` the ricetta on; none: not drawn. */
    thing?: { id: string; title: string; as?: string; empty?: boolean };
    id: string;
    groups: Groups | undefined;
    server: VerbServer["meal"];
    /** Told when it opens and shuts: a dish then shows its ricetta on (`MealWays`). */
    onOpenChange?: (open: boolean) => void;
    /** Its «Ingredienti» band, given its preps; none: no two halves. */
    table?: Omit<ComponentProps<typeof MealIngredients>, "stati" | "id" | "ingredients">;
    /** A stima has no ingredienti: its second half is «Usato in», as a food's (W-56). */
    usedIn?: ReactNode;
  }) {
  const [open, setOpen] = useState(false);
  const onOpened = useCallback(
    (o: boolean) => {
      setOpen(o);
      onOpenChange?.(o);
    },
    [onOpenChange],
  );
  const time = useDaysPlace(
    { ...(days ? { days } : {}), ...(told ? { told } : {}) },
    { ...(thing ?? { id, title: "" }), open, off: !thing },
  );
  const [prepsOf, setPrepsOf] = useState<Record<string, PrepsOf>>({});
  const row = usePrepsRows();
  const setPreps = server?.stati;
  const readPreps = setPreps ? server.prepsOf : undefined;
  const own = groups?.own ?? [];
  // what the read rests on: its own lines and their presets
  const stamp = own.map((f) => f.key + "=" + (f.stati?.join("+") ?? "")).join(",");
  useEffect(() => {
    if (!open || !readPreps || !stamp) return;
    let live = true;
    void readPreps(id).then((s) => live && setPrepsOf(s));
    return () => {
      live = false;
    };
  }, [id, open, stamp, readPreps]);
  return (
    <MealBox
      {...box}
      onOpened={onOpened}
      {...time}
      {...(table && groups
        ? {
            ingredients: (
              <MealIngredients
                {...table}
                id={id}
                ingredients={groups}
                stati={{ prepsOf: prepsOf, row }}
              />
            ),
          }
        : usedIn
          ? { ingredients: usedIn }
          : {})}
    />
  );
}

export function MealIngredients({
  id,
  ingredients,
  readFoods: readFoods,
  server,
  brandsOf,
  saved,
  refused,
  heldRow,
  heldWays,
  onHeld,
  not,
  stati: preps,
  still = false,
}: {
  /** Shown and not changed here (a meal being joined, not yet). */
  still?: boolean;
  /** Its foods's preps and each line's pick, held by its box (`PastoBox`); none: no preps. */
  stati?: MealPreps;
  /** «Salvato · Annulla» after a change, by the door's own undo (PAT-13, PAT-21); a refusal in
   *  his words, or null. */
  saved: (answer: Promise<Answer>) => Promise<string | null>;
  /** Says a refusal no field shows (a meal put in, a line swiped out). */
  refused: (why: string) => void;
  id: string;
  ingredients: Groups;
  /** The foods and meals «+» offers, read when it opens (`LineAdd`, PAT-109); none: no «+». */
  readFoods?: ReadLines | undefined;
  /** A meal's own row of the Library, for one held here (`ShutBox`, PAT-110). */
  heldRow: (id: string, name?: string) => ReactNode;
  /** A held meal's ricette, where it is made in more ways (Q-695 (a)). */
  heldWays?: (id: string) => HeldWays | undefined;
  /** A held meal tapped: the list goes to it. */
  onHeld: (id: string) => void;
  /** The meals never offered here: the meal itself, what it holds, what holds it. */
  not: ReadonlySet<string>;
  /** Each food's brands by its id, for a line's brand held (his §311, Q-51 (a)). */
  brandsOf?: ReadonlyMap<string, BrandChoices>;
  server: NonNullable<VerbServer["meal"]>;
}) {
  const [adding, setAdding] = useState(false);
  const prepsOf = preps?.prepsOf ?? {};
  const prepsRow = preps?.row;
  const priced = mealFoods(ingredients).reduce((a, f) => a + (cents(f) ?? 0), 0);
  // a held line by its dish, the same line whichever ricetta is on it
  const heldIds = (ids: readonly string[]) =>
    lineIds(ids.map((x) => ({ key: heldWays?.(x)?.dish ?? x })));
  const holds = ingredients.held.map((h) => h.id);
  const heldAt = heldIds(holds);
  // the one just put in shows its ricette, as a voce just added does on the day
  const [came, setCame] = useState<string>();
  const heldLines: IngredientRow[] = ingredients.held.map((h, i) => {
    const its = heldWays?.(h.id);
    return {
      key: h.id,
      line: heldAt[i]!,
      name: h.name,
      amount: "×\u00a0" + F.input(h.k, 2),
      value: h.k,
      unit: "",
      editable: !still,
      held: { node: heldRow(h.id, its?.title) ?? h.name, onOpen: () => onHeld(h.id) },
      ...(its && !still ? wayChoice(h, its, heldAt[i] === came) : {}),
    };
  });
  /** A held meal's ricette as its line's choices, those it may hold; one alone is no choice. */
  function wayChoice(
    { id: on, name }: Groups["held"][number],
    its: HeldWays,
    open: boolean,
  ): Partial<IngredientRow> {
    const swap = server.swap;
    const options = its.options.filter((o) => o.value === on || !not.has(o.value));
    if (!swap || options.length < 2) return {};
    return {
      metaChoose: {
        ...{ label: food.meal.ways.row(its.name), value: on, options, open },
        save: (to) => kept(swapOnce(swap, id, on, to)),
      },
      held: {
        node: heldRow(on, its.title) ?? name,
        open: heldRow(on, its.name),
        href: its.href,
        onOpen: () => onHeld(on),
      },
    };
  }
  const lines = lineIds(ingredients.own);
  const rows: IngredientRow[] = ingredients.own.map((f, i) => {
    const c = cents(f);
    return {
      key: f.key,
      line: lines[i]!,
      name: f.name,
      ...(f.brand ? { meta: f.brand } : {}),
      ...(still ? {} : brandChoice(f)),
      amount: F.num(f.quantity, f.unit),
      value: +f.quantity.toFixed(1),
      unit: f.unit,
      editable: !still,
      ...(f.href ? { href: f.href } : {}),
      ...(f.score ? { score: f.score } : {}),
      ...(c !== null && priced > 0
        ? { cost: { text: F.num(c / 100, "€"), w: (c / priced) * 100 } }
        : {}),
    };
  });
  /** A line's amount set, or taken out (null), then «Salvato · Annulla» (PAT-21); a refusal's words. */
  async function set(line: string, to: number | null): Promise<string | null> {
    // a held meal's × k; out, its foods go with it
    const held = holds[heldAt.indexOf(line)];
    if (held) return saved(server.held(id, held, to));
    const f = ingredients.own[lines.indexOf(line)];
    if (!f) return food.brands.gone;
    return kept(server.food(id, lineAt(f), to === null ? null : +to.toFixed(1)));
  }
  /** A line's change saved; refused, the line or its brand is no longer there. */
  const kept = async (answer: Promise<Answer>) =>
    (await saved(answer)) === null ? null : food.brands.gone;
  const tell = (answer: Promise<string | null>) =>
    void answer.then((why) => why && refused(why));
  /** A food picked goes in at its usual amount: no toast, its line is seen. */
  const pickFood = async (foodId: string) =>
    (await server.food(id, foodId, "usual")).ok || food.brands.gone;
  // its line on another of its food's brands, or none; a held meal's line changes in that meal
  function brandChoice(f: MealFood): Partial<IngredientRow> {
    const [foodKey, product] = f.key.split(":") as [string, string | undefined];
    const b = brandsOf?.get(foodKey) ?? { marche: [] };
    const brand = server.brand;
    const setPreps = server.stati;
    const st = setPreps && prepsRow ? prepsOf[foodKey] : undefined;
    if (!brand || (b.marche.length === 0 && !st)) return {};
    const was = f.pack?.id ?? null;
    const value = brandPick(product ?? null, was);
    // the day's own tiles, by the day's own builder (W-146: one code in both places)
    const options = brandOptions(b, value, f.unit, f.stati ?? []);
    return {
      meta: options.find((o) => o.value === value)?.label ?? w.noBrand,
      metaChoose: {
        label: w.brand(f.name),
        value,
        options,
        // its preset preps under the choices: a tap saves it on the meal's line with no toast, a
        // second tap undoes it (Q-410 (a), PAT-113)
        ...(st && setPreps && prepsRow
          ? {
              // the ricetta's own kind only: how each line is made (Q-456 (a))
              stati: prepsRow(
                lineAt(f),
                f.name,
                st,
                f.stati,
                async (on) =>
                  (await stored(async () => {
                    return (await setPreps(id, lineAt(f), on)) || food.brands.gone;
                  }, refused))
                    ? null
                    : food.brands.gone,
                RICETTA,
              ),
            }
          : {}),
        sorts: brandSorts(),
        save: (v) => {
          const { product: p, pack } = brandOf(v);
          return kept(brand(id, lineAt(f), p, pack));
        },
      },
    };
  }
  return (
    <IngredientTable
      rows={[...heldLines, ...rows]}
      words={{ add: w.add, edit: w.edit, remove: w.swipe, open: w.open }}
      {...(readFoods && !still ? { onAdd: () => setAdding((a) => !a) } : {})}
      finding={
        adding &&
        readFoods && (
          <LineAddRead
            read={readFoods}
            meals
            not={not}
            onPick={(c) => {
              setAdding(false);
              if (canBeHeld(c)) setCame(heldIds([...holds, c.id]).at(-1));
              if (canBeHeld(c)) tell(saved(holdOnce(server.hold, id, c.id)));
              else void stored(() => pickFood(c.id), refused);
            }}
            onClose={() => setAdding(false)}
          />
        )
      }
      onSet={set}
      onRemove={(line) => tell(set(line, null))}
    />
  );
}
