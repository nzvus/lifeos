"use client";
/**
 * A pasto's «Ingredienti» band in its Elenco box (his §169, §172): the kit's `IngredientTable` —
 * each food once, its name's background shared out among the parents it comes from in exact
 * proportion (each parent's foods × its multiplier, MOD-23), the rest its own; its amount typed in
 * place (a total: the pasto's own part is what is left once its parents' is taken out, never
 * below it); a row swiped left takes its own part out. The first row turns the band into a search
 * of the cibi; a pick adds 100 g.
 */
import { useEffect, useState, type ComponentProps } from "react";
import { F, IngredientTable, MealBox, type IngredientRow } from "@lifeos/kit";
import {
  marcaOf,
  marcaOptions,
  marcaPick,
  marcaSorts,
  type MarcaChoices,
} from "@/features/box/marca-choice";
import { useStatiRows, type KeepLine, type StatiOf } from "@/features/box/stati-row";
import { LineAddRead, type ReadLines } from "@/features/add/LineAdd";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import type { LibraryRow, MealFood } from "./library";

const w = food.meal.ingredients;
const ADDED = 100;

type Groups = NonNullable<NonNullable<LibraryRow["meal"]>["ingredients"]>;
type Line = {
  f: MealFood;
  /** Each genitore bringing it: its share, and whether it is a stored line (W-28). */
  parents: { tone: number; q: number; id: string; stored: boolean }[];
  own: number;
};

/** Each food once: what each parent brings (by its tone) and what is its own. Pure. */
export function ingredientLines(g: Groups): Line[] {
  const by = new Map<string, Line>();
  const line = (f: MealFood) => {
    const l = by.get(f.key) ?? { f, parents: [], own: 0 };
    by.set(f.key, l);
    return l;
  };
  g.parents.forEach((p, tone) => {
    for (const f of p.foods)
      line(f).parents.push({ tone, q: f.quantity, id: p.id, stored: !!p.stored });
  });
  for (const f of g.own) line(f).own += f.quantity;
  return [...by.values()];
}

/** A pasto's price from its lines (W-40 zone 5): «≈ 1,20 €», and how many lines have none. */
/** A line's total: what its genitori bring and its own. */
const totalOf = (l: Line) => l.parents.reduce((a, p) => a + p.q, 0) + l.own;
/** A line's cost in cents, from its price per 100 (W-40 zone 5); null where it has none. */
const lineCents = (l: Line) =>
  l.f.centsPer100 ? (totalOf(l) * l.f.centsPer100) / 100 : null;

export function mealPrice(
  ingredients: Groups,
): { v: string; w: string; shares: number[] } | null {
  const cs = ingredientLines(ingredients).map(lineCents);
  const priced = cs.reduce<number>((a, c) => a + (c ?? 0), 0);
  if (priced <= 0) return null;
  const missing = cs.filter((c) => c === null).length;
  return {
    v: "≈ " + F.num(Math.round(priced) / 100, "€"),
    w: missing ? missing + " senza prezzo" : "",
    shares: cs.map((c) => c ?? 0),
  };
}

/** A pasto's stati in its Elenco box: its cibi's, read on open, and each riga's pick held. */
type PastoStati = {
  statiOf: Record<string, StatiOf>;
  row: ReturnType<typeof useStatiRows>;
};

/** A riga's cibo (`food` or `food:product`). */
const ciboOf = (l: Line) => l.f.key.split(":")[0]!;

/**
 * A saved pasto's box in the Elenco with its stati (Q-410 (a), Q-412 (a)): its own righe's cibi
 * with their stati read when the box opens (W-10: never with the list) and again when a cibo
 * joins or leaves or a preset changes; the keeping row («In frigo · In freezer · Scaldato») in
 * the box's own slot, as on a day (stato §29, PAT-113) — a tap sets each own riga's preset
 * (totals = parts), the righe's own rows at once: one state for both.
 */
export function PastoBox({
  id,
  name,
  groups,
  server,
  table,
  ...box
}: Omit<ComponentProps<typeof MealBox>, "ingredients" | "stati"> & {
  id: string;
  name: string;
  groups: Groups | undefined;
  server: VerbServer["kin"];
  /** Its «Ingredienti» band, given its stati; none: no two halves. */
  table?: Omit<ComponentProps<typeof MealIngredients>, "stati" | "id" | "ingredients">;
}) {
  const [open, setOpen] = useState(false);
  const [statiOf, setStatiOf] = useState<Record<string, StatiOf>>({});
  const [voti, setVoti] = useState<Record<string, number>>({});
  const row = useStatiRows();
  const setStati = server?.stati;
  const readStati = setStati ? server.statiOf : undefined;
  const readVoti = setStati ? server.keepVoti : undefined;
  const own = groups ? ingredientLines(groups).filter((l) => l.parents.length === 0) : [];
  // what the read rests on: its own righe and their presets
  const stamp = own.map((l) => l.f.key + "=" + (l.f.stati?.join("+") ?? "")).join(",");
  useEffect(() => {
    if (!open || !readStati || !stamp) return;
    let live = true;
    const keys = stamp.split(",").map((x) => x.split("=")[0]!);
    void readStati(id).then((s) => live && setStatiOf(s));
    void readVoti?.(id, keys).then((v) => live && setVoti(v));
    return () => {
      live = false;
    };
  }, [id, open, stamp, readStati, readVoti]);
  const lines: KeepLine[] = setStati
    ? own.flatMap((l) => {
        const st = statiOf[ciboOf(l)];
        return st
          ? [
              {
                lineId: l.f.key,
                label: l.f.name,
                st,
                saved: l.f.stati,
                save: async (on: readonly string[]) =>
                  (await setStati(id, l.f.key, on)) ? null : food.brands.gone,
              },
            ]
          : [];
      })
    : [];
  const keeping = open ? row.keeping(name, lines, voti) : null;
  return (
    <MealBox
      {...box}
      onOpened={setOpen}
      {...(keeping ? { stati: { ...keeping, lit: null } } : {})}
      {...(table && groups
        ? {
            ingredients: (
              <MealIngredients
                {...table}
                id={id}
                ingredients={groups}
                stati={{ statiOf, row }}
              />
            ),
          }
        : {})}
    />
  );
}

export function MealIngredients({
  id,
  ingredients,
  readCibi,
  server,
  brandsOf,
  said,
  stati,
}: {
  /** Its cibi's stati and each riga's pick, held by its box (`PastoBox`); none: no stati. */
  stati?: PastoStati;
  /** «Salvato · Annulla» after a change, its undo given (PAT-13, PAT-21). */
  said?: (undo: () => void) => void;
  id: string;
  ingredients: Groups;
  /** The cibi «+» offers, read when it opens (`LineAdd`, PAT-109); none: no «+». */
  readCibi?: ReadLines | undefined;
  /** Each cibo's marche by its id, for a line's marca held (his §311, Q-51 (a)). */
  brandsOf?: ReadonlyMap<string, MarcaChoices>;
  server: NonNullable<VerbServer["kin"]>;
}) {
  const [adding, setAdding] = useState(false);
  const lines = ingredientLines(ingredients);
  const statiOf = stati?.statiOf ?? {};
  const statiRow = stati?.row;
  const priced = lines.reduce((a, l) => a + (lineCents(l) ?? 0), 0);
  const rows: IngredientRow[] = lines.map((l) => {
    const total = totalOf(l);
    const c = lineCents(l);
    return {
      key: l.f.key,
      name: l.f.name,
      ...(l.f.brand ? { meta: l.f.brand } : {}),
      ...brandChoice(l),
      amount: F.num(total, l.f.unit),
      value: +total.toFixed(1),
      unit: l.f.unit,
      shares: l.parents.map((p) => ({
        tone: p.tone,
        w: total > 0 ? (p.q / total) * 100 : 0,
      })),
      editable: true,
      ...(l.f.href ? { href: l.f.href } : {}),
      ...(l.f.score ? { score: l.f.score } : {}),
      ...(c !== null && priced > 0
        ? { cost: { text: F.num(c / 100, "€"), w: (c / priced) * 100 } }
        : {}),
    };
  });
  const byKey = new Map(lines.map((l) => [l.f.key, l]));
  // what the pasto stores for a food: the total less what its stored genitori bring (a genitore
  // only found by MOD-23's rule is not a line: its share is in the pasto's own line)
  const fromStored = (l: Line) =>
    l.parents.filter((p) => p.stored).reduce((a, p) => a + p.q, 0);
  const storedNow = (l: Line) => totalOf(l) - fromStored(l);
  /**
   * A food set to a total (0: taken out). Under what its stored genitori bring, they are let go
   * first — their foods become the pasto's own, the link ends (his W-28, Q-117 (a), 30 Nov) —
   * then the food takes the total. No «Annulla» for a genitore let go: «+ genitore» brings it back.
   */
  async function setTotal(l: Line, total: number) {
    const holding = l.parents.filter((p) => p.stored);
    if (total < fromStored(l) - 0.05 && holding.length > 0) {
      if (!server.detach) return;
      for (const p of holding) if (!(await server.detach(id, p.id))) return;
      await server.food(id, l.f.key, total > 0.05 ? +total.toFixed(1) : null);
      return;
    }
    const own = total - fromStored(l);
    void change(l.f.key, own > 0.05 ? +own.toFixed(1) : null, storedNow(l));
  }
  // a line's own amount set or taken out, then «Salvato · Annulla»: the old amount back (PAT-21)
  async function change(key: string, to: number | null, was: number) {
    if (!(await server.food(id, key, to))) return;
    said?.(() => void server.food(id, key, was > 0.05 ? +was.toFixed(1) : null));
  }
  // its own line on another of its cibo's marche, or none; a parent's line changes in the parent
  function brandChoice(l: Line): Partial<IngredientRow> {
    const [cibo, product] = l.f.key.split(":") as [string, string | undefined];
    const b = brandsOf?.get(cibo) ?? { marche: [] };
    const brand = server.brand;
    const setStati = server.stati;
    const st = setStati && statiRow ? statiOf[cibo] : undefined;
    if (!brand || (b.marche.length === 0 && !st) || l.parents.length > 0) return {};
    const was = l.f.pack?.id ?? null;
    const value = marcaPick(product ?? null, was);
    // the day's own tiles, by the day's own builder (W-146: one code in both places)
    const options = marcaOptions(b, value, l.f.unit);
    return {
      meta: options.find((o) => o.value === value)?.label ?? w.noBrand,
      metaChoose: {
        label: w.brand(l.f.name),
        value,
        options,
        // its preset stati under the choices, the day's own row: a tap saves it on the pasto's
        // line with no toast, a second tap undoes it (Q-410 (a), PAT-113)
        ...(st && setStati && statiRow
          ? {
              stati: statiRow(l.f.key, l.f.name, st, l.f.stati, async (on) =>
                (await setStati(id, l.f.key, on)) ? null : food.brands.gone,
              ),
            }
          : {}),
        sorts: marcaSorts(),
        save: async (v) => {
          const { product: p, pack: f } = marcaOf(v);
          if (!(await brand(id, l.f.key, p, f))) return food.brands.gone;
          // «Annulla»: the line, now under the new marca and pack, goes back to the old ones
          said?.(() => void brand(id, p ? cibo + ":" + p : cibo, product ?? null, was));
          return null;
        },
      },
    };
  }
  return (
    <IngredientTable
      rows={rows}
      words={{ add: w.add, edit: w.edit, remove: w.swipe, open: w.open }}
      {...(readCibi ? { onAdd: () => setAdding((a) => !a) } : {})}
      finding={
        adding &&
        readCibi && (
          <LineAddRead
            read={readCibi}
            onPick={(c) => {
              setAdding(false);
              void server.food(id, c.id, ADDED);
            }}
            onClose={() => setAdding(false)}
          />
        )
      }
      onSet={(key, total) => {
        const l = byKey.get(key);
        if (l) void setTotal(l, total);
      }}
      onRemove={(key) => {
        const l = byKey.get(key);
        if (l) void setTotal(l, 0);
      }}
    />
  );
}
