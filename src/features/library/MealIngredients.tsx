"use client";
/**
 * A pasto's «Ingredienti» band in its Elenco box (his §169, §172): the kit's `IngredientTable` —
 * each food once, its name's background shared out among the parents it comes from in exact
 * proportion (each parent's foods × its multiplier, MOD-23), the rest its own; its amount typed in
 * place (a total: the pasto's own part is what is left once its parents' is taken out, never
 * below it); a row swiped left takes its own part out. The first row turns the band into a search
 * of the cibi; a pick adds 100 g.
 */
import { useState } from "react";
import { brandTint, F, IngredientTable, type IngredientRow } from "@lifeos/kit";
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

export function MealIngredients({
  id,
  ingredients,
  readCibi,
  server,
  brandsOf,
  said,
}: {
  /** «Salvato · Annulla» after a change, its undo given (PAT-13, PAT-21). */
  said?: (undo: () => void) => void;
  id: string;
  ingredients: Groups;
  /** The cibi «+» offers, read when it opens (`LineAdd`, PAT-109); none: no «+». */
  readCibi?: ReadLines | undefined;
  /** Each cibo's marche by its id, for a line's marca held (his §311, Q-51 (a)). */
  brandsOf?: ReadonlyMap<
    string,
    readonly {
      id: string;
      name: string;
      /** Each confezione, with its price in cents and its size when known (W-146). */
      packs?: readonly { id: string; name: string; cents?: number; size?: number }[];
    }[]
  >;
  server: NonNullable<VerbServer["kin"]>;
}) {
  const [adding, setAdding] = useState(false);
  const lines = ingredientLines(ingredients);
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
    const ms = brandsOf?.get(cibo) ?? [];
    const brand = server.brand;
    if (!brand || ms.length === 0 || l.parents.length > 0) return {};
    // «confezione · marca» (the size first, as on the day: Q-292 (a)), as «product|format»
    const pick = (p: string | null, f: string | null) => (p ?? "") + "|" + (f ?? "");
    const was = l.f.pack?.id ?? null;
    const value = pick(product ?? null, was);
    // the day's own tiles (Q-409 (c): one look in both places): each marca's colour by the order
    // of the marche's ids, a lighter shade per confezione; a bare marca only where it is this
    // riga's own; «Nessuna marca» last, muted
    const order = ms.map((m) => m.id).sort();
    const options = [
      ...ms.flatMap((m) => [
        ...[
          {
            value: pick(m.id, null),
            label: m.name,
            tint: brandTint(order.indexOf(m.id)),
          },
        ].filter((o) => o.value === value),
        ...(m.packs ?? []).map((k) => {
          // its price and € a kg (or a l), as its tile on the day (Q-292 (a))
          const sub = [
            ...(k.cents ? [F.num(k.cents / 100, "€")] : []),
            ...(k.cents && k.size
              ? [
                  F.num((k.cents * 10) / k.size, "€") +
                    "/" +
                    (l.f.unit === "ml" ? "l" : "kg"),
                ]
              : []),
          ].join(" · ");
          return {
            value: pick(m.id, k.id),
            label: k.name + " · " + m.name,
            tint: brandTint(order.indexOf(m.id), "confezione"),
            ...(sub ? { sub } : {}),
          };
        }),
      ]),
      { value: pick(null, null), label: w.noBrand, tint: "var(--muted)" },
    ];
    return {
      meta: options.find((o) => o.value === value)?.label ?? w.noBrand,
      metaChoose: {
        label: w.brand(l.f.name),
        value,
        options,
        save: async (v) => {
          const [p, f] = v.split("|");
          if (!(await brand(id, l.f.key, p || null, f || null))) return food.brands.gone;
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
