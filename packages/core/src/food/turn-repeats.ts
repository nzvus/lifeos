/**
 * core/food/turn-repeats.ts — the repeats (PL-44) and the cicli (PL-30) of a thing «Tipo» turns
 * (`turn.ts`; W-286, RP-09): the blocco stays the same row, on its days and at its hour, and says the
 * thing in its new kind's terms. Two forms hold it:
 * - **the lines of an entry repeated** (`repeat-lines.ts`): a rough line, with no food, in the
 *   blocco's `defaults`, is a part of it as an ingrediente. A part whose numbers are the food's follows
 *   them, as any food repeated; one that had others (that day's, typed) is `own` and keeps them;
 * - **the pasto itself**, × k (its Composer, a ciclo's blocco): as an ingrediente it is a meal's one
 *   line of k portions in grams, and `portions` remembers it was k, for the way back.
 * An archived or deleted one turns too: given back, it is right. Two are refused, by name: several
 * things in turn (PL-02: whose turn it is is read from what the entries are of, and an entry of an
 * ingrediente is of none), and a ciclo's step that names the thing with no blocco (it plans by the
 * entry the thing makes: an ingrediente makes none by itself).
 * What is read goes in the turn's own read (`repeatsAsked`), what changes in its writes (`Rewrite`).
 */
import { and, asc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  cycleSteps,
} from "../db/schema";
import { ownedBy } from "../identity/owner";
import { OF } from "../plans/blocks";
import { LOOSE, looseLines, type LooseLine } from "../plans/repeat-lines";
import type { Answers } from "../db/together";
import type { Writer } from "../verbs/writer";
import { PRICE_FIELD } from "./cost";
import {
  ESTIMATE_FIELDS,
  GRAMS_FIELD,
  isMealEstimateField,
  MEAL_ESTIMATE_GRAMS,
} from "./meal-estimate";
import { sourcesOf } from "./source";
import { presetPreps } from "./states";
import { asFoodLine, asMealLine, portionsOf, scaled } from "./turn-line";

type Value = typeof catalogValues.$inferSelect;
type Part = typeof catalogParts.$inferSelect;
/** The thing turned: its values as they were before, and its portion's weight. */
export type Turning = {
  id: string;
  name: string;
  rows: readonly Value[];
  grams: number;
};
type Repeat = {
  id: string;
  name: string;
  values: Value[];
  kind: string | null;
  of: string | null;
  defaults: Record<string, unknown>;
  loose: LooseLine[];
  parts: Part[];
};

/** What a part of the pasto itself remembers of it: its k, null when none was said. */
const PORTIONS = "portions";
/** A rough voce's mark, as its blocco keeps it. */
const ESTIMATED = "estimated";
const MEAL = "meal";

const its = (w: Writer) =>
  and(ownedBy(catalogItems, w.owner), eq(catalogItems.catalog, "block"));

/** Rows to write again: those there now that go, and those in their place. */
type Again<T, N> = { gone: T[]; rows: N[] };
export type Rewrite = {
  parts: Again<Part, Omit<typeof catalogParts.$inferInsert, "userId">>;
  values: Again<Value, Omit<typeof catalogValues.$inferInsert, "userId">>;
};
export const noRewrite = (): Rewrite => ({
  parts: { gone: [], rows: [] },
  values: { gone: [], rows: [] },
});

/** The live blocco that holds it among others in turn, or the ciclo whose step names it. */
export const heldInTurn = (read: Answers<ReturnType<typeof repeatsAsked>>) =>
  (read.turns[0] ?? read.cycle[0])?.name;

const asObject = (text: string | null | undefined): Record<string, unknown> => {
  try {
    const d: unknown = text ? JSON.parse(text) : {};
    return d && typeof d === "object" && !Array.isArray(d)
      ? (d as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

/**
 * The blocchi that hold it, or repeat an entry of one of `of` (ids in SQL), held to the end of the
 * command, with their values and parts; and what `heldInTurn` says; asked.
 */
export function repeatsAsked(w: Writer, id: string, of: SQL | null) {
  const holding = w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.partItemId, id)));
  const saying =
    of &&
    w.db
      .select({ id: catalogValues.itemId })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          eq(catalogValues.field, OF),
          inArray(catalogValues.refItemId, of),
        ),
      );
  const which = and(
    its(w),
    or(
      inArray(catalogItems.id, holding),
      saying ? inArray(catalogItems.id, saying) : undefined,
    ),
  );
  const ids = w.db.select({ id: catalogItems.id }).from(catalogItems).where(which);
  return {
    blocks: w.db
      .select({ id: catalogItems.id, name: catalogItems.name })
      .from(catalogItems)
      .where(which)
      .orderBy(asc(catalogItems.id))
      .for("update"),
    blockValues: w.db
      .select()
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          inArray(catalogValues.itemId, ids),
          inArray(catalogValues.field, ["kind", "defaults", OF]),
        ),
      ),
    blockParts: w.db
      .select()
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, w.owner), inArray(catalogParts.itemId, ids)))
      .orderBy(asc(catalogParts.itemId), asc(catalogParts.position)),
    // of a kind, they are the foods of one entry: all of them each time
    turns: w.db
      .select({ name: catalogItems.name })
      .from(catalogItems)
      .where(
        and(
          its(w),
          isNull(catalogItems.deletedAt),
          isNull(catalogItems.archivedAt),
          inArray(catalogItems.id, holding),
          sql`exists (select from ${catalogParts} p where p.item_id = ${catalogItems.id}
            and p.part_item_id <> ${id})`,
          sql`not exists (select from ${catalogValues} v where v.user_id = ${w.owner.id}
            and v.item_id = ${catalogItems.id} and v.field = 'kind')`,
        ),
      )
      .orderBy(asc(catalogItems.name))
      .limit(1),
    cycle: w.db
      .select({ name: catalogItems.name })
      .from(cycleStepItems)
      .innerJoin(cycleSteps, eq(cycleSteps.id, cycleStepItems.stepId))
      .innerJoin(catalogItems, eq(catalogItems.id, cycleSteps.cycleId))
      .where(and(ownedBy(cycleStepItems, w.owner), eq(cycleStepItems.itemId, id)))
      .limit(1),
  };
}

/** The blocchi read, each with its own. */
export const repeatsOf = ({
  blocks,
  blockValues,
  blockParts,
}: Answers<ReturnType<typeof repeatsAsked>>): Repeat[] =>
  blocks.map((b) => {
    const values = blockValues.filter((x) => x.itemId === b.id);
    const v = (field: string) => values.find((x) => x.field === field);
    const defaults = asObject(v("defaults")?.text);
    return {
      ...b,
      values,
      kind: v("kind")?.text ?? null,
      of: v(OF)?.refItemId ?? null,
      defaults,
      loose: looseLines(defaults),
      parts: blockParts.filter((p) => p.itemId === b.id),
    };
  });

/** The blocco's row of this value goes. */
const drop = (out: Rewrite, b: Repeat, field: string) =>
  out.values.gone.push(...b.values.filter((v) => v.field === field));

/** The blocco's `defaults` with these rough lines, and the mark an entry with one has. */
function writeLoose(out: Rewrite, b: Repeat, loose: readonly LooseLine[]) {
  const { [LOOSE]: _, [ESTIMATED]: __, ...rest } = b.defaults;
  const lines = [...loose].sort((x, y) => x.position - y.position);
  const all = lines.length ? { ...rest, [ESTIMATED]: "true", [LOOSE]: lines } : rest;
  const had = b.values.find((v) => v.field === "defaults");
  drop(out, b, "defaults");
  out.values.rows.push({
    ...(had ?? { itemId: b.id, field: "defaults" }),
    text: JSON.stringify(all),
  });
}

/** What the food says of a portion's numbers per 100 g, `fields` alone. */
const per100 = ({ rows, grams }: Turning, says: (field: string) => boolean) =>
  Object.fromEntries(
    rows.flatMap((r) =>
      r.num !== null && says(r.field) ? [[r.field, scaled(r.num, 100 / grams)]] : [],
    ),
  );
const LABEL = new Set<string>([...ESTIMATE_FIELDS, PRICE_FIELD]);
const isNumber = (f: string) => f !== GRAMS_FIELD && isMealEstimateField(f);

/** Whether a line's numbers per 100 g are the food's, but for the rounding of the two. */
function isFoods(t: Turning, values: Readonly<Record<string, string>>, k: number) {
  const food = per100(t, isNumber);
  const fields = new Set([
    ...Object.keys(food),
    ...Object.keys(values).filter((f) => f !== GRAMS_FIELD),
  ]);
  const near = 0.0001 * (1 + k + 100 / t.grams);
  return [...fields].every(
    (f) =>
      food[f] !== undefined &&
      values[f] !== undefined &&
      Math.abs(Number(food[f]) - Number(values[f])) <= near,
  );
}

/** The repeats of a rough pasto as those of the ingrediente. Pure. */
export function repeatsToFood(repeats: readonly Repeat[], t: Turning): Rewrite {
  const out = noRewrite();
  const named = (l: LooseLine) => l.name.toLowerCase() === t.name.toLowerCase();
  const worth = { name: t.name, per100: per100(t, (f) => LABEL.has(f)) };
  for (const b of repeats) {
    if (b.kind === null) {
      for (const p of b.parts.filter((x) => x.partItemId === t.id)) {
        out.parts.gone.push(p);
        out.parts.rows.push({
          ...p,
          quantity: (Number(p.quantity ?? 1) * t.grams).toFixed(2),
          unit: "g",
          defaults: { ...p.defaults, ...worth, [PORTIONS]: p.quantity },
        });
      }
      if (b.parts.length === 1)
        out.values.rows.push({ itemId: b.id, field: "kind", text: MEAL });
    } else {
      const mine = b.loose.filter((l) => b.of === t.id || named(l));
      out.parts.rows.push(
        ...mine.map(({ position, name, quantity, per100: values, sources }) => {
          const l = asFoodLine({ quantity, values }, t.grams, "typed");
          const same = isFoods(t, l.values, Number(quantity) / Number(l.quantity));
          const own = {
            name,
            per100: l.values,
            own: true,
            ...(sources ? { sources } : {}),
          };
          return {
            ...{ itemId: b.id, position, partItemId: t.id },
            ...{ quantity: l.quantity, unit: "g" },
            defaults: same ? { ...worth, name } : own,
          };
        }),
      );
      if (mine.length)
        writeLoose(
          out,
          b,
          b.loose.filter((l) => !mine.includes(l)),
        );
    }
    // an entry of an ingrediente is of no saved thing: its line says the food
    if (b.of === t.id) drop(out, b, OF);
  }
  return out;
}

/** The k a blocco's grams were; null: the portion weighs another now, and no k says them. */
function wasPortions(p: Part, grams: number): { quantity: string | null } | null {
  const was = p.defaults[PORTIONS];
  const quantity = typeof was === "string" ? was : null;
  if (Math.abs(Number(quantity ?? 1) * grams - Number(p.quantity)) <= 0.005)
    return { quantity };
  const k = portionsOf(p.quantity, grams);
  return k === null ? null : { quantity: String(k) };
}

/** What keeps an ingrediente's repeats from being a rough pasto's: nothing is written yet. */
export function repeatsStay(
  repeats: readonly Repeat[],
  id: string,
  grams: number,
): { refused: "preps" | "amount"; name: string } | null {
  for (const b of repeats)
    for (const p of b.parts.filter((x) => x.partItemId === id)) {
      if (presetPreps(p.defaults)?.length) return { refused: "preps", name: b.name };
      if (PORTIONS in p.defaults && !wasPortions(p, grams))
        return { refused: "amount", name: b.name };
    }
  return null;
}

/** The repeats of an ingrediente as those of the rough pasto it goes back to. Pure. */
export function repeatsToMeal(repeats: readonly Repeat[], t: Turning): Rewrite {
  const out = noRewrite();
  const food = {
    ...Object.fromEntries(
      t.rows.flatMap((r) =>
        r.num !== null && isNumber(r.field) ? [[r.field, r.num]] : [],
      ),
    ),
    [GRAMS_FIELD]: String(MEAL_ESTIMATE_GRAMS),
  };
  // a number with no food any more says the source that one has (`turn.ts`)
  const from = sourcesOf(
    t.rows.filter((r) => r.source !== "typed" && r.num !== null && isNumber(r.field)),
  );
  for (const b of repeats) {
    const mine = b.parts.filter((p) => p.partItemId === t.id);
    const itself = mine.filter((p) => PORTIONS in p.defaults);
    out.parts.gone.push(...itself);
    for (const p of itself)
      out.parts.rows.push({
        ...p,
        ...wasPortions(p, t.grams)!,
        unit: null,
        defaults: {},
      });
    if (itself.length && b.parts.length === 1) drop(out, b, "kind");
    const lines = b.kind === null ? [] : mine.filter((p) => !itself.includes(p));
    if (!lines.length) continue;
    const loose = lines.map((p): LooseLine => {
      const [was] = looseLines({
        [LOOSE]: [{ ...p.defaults, position: p.position, quantity: "", unit: "g" }],
      });
      const own = p.defaults["own"] === true && was;
      const l = asMealLine(Number(p.quantity), own ? own.per100 : food, t.grams);
      const sources = own ? own.sources : from;
      return {
        ...{ position: p.position, name: was?.name || t.name },
        ...{ quantity: l.quantity, unit: "g" },
        // as the column writes them, so what an entry gave comes back letter for letter
        per100: Object.fromEntries(
          Object.entries(l.values).map(([f, v]) => [f, Number(v).toFixed(4)]),
        ),
        ...(sources ? { sources } : {}),
      };
    });
    out.parts.gone.push(...lines);
    writeLoose(out, b, [...b.loose, ...loose]);
    // alone, it is that pasto's again: one eaten by hand does it (PL-40)
    if (b.of === null && b.loose.length + b.parts.length === 1)
      out.values.rows.push({ itemId: b.id, field: OF, refItemId: t.id });
  }
  return out;
}
