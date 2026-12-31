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
 */
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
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

/** The live blocco that holds it among others in turn, or the ciclo whose step names it. */
export async function heldInTurn(w: Writer, id: string): Promise<string | undefined> {
  const live = await w.db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      part: catalogParts.partItemId,
    })
    .from(catalogItems)
    .innerJoin(catalogParts, eq(catalogParts.itemId, catalogItems.id))
    .where(
      and(
        its(w),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        inArray(
          catalogItems.id,
          w.db
            .select({ id: catalogParts.itemId })
            .from(catalogParts)
            .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.partItemId, id))),
        ),
      ),
    )
    .orderBy(asc(catalogItems.name));
  const several = live.filter((b) =>
    live.some((x) => x.id === b.id && x.part !== b.part),
  );
  if (several.length) {
    const kinds = await w.db
      .select({ id: catalogValues.itemId })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          eq(catalogValues.field, "kind"),
          inArray(
            catalogValues.itemId,
            several.map((b) => b.id),
          ),
        ),
      );
    // of a kind, they are the foods of one entry: all of them each time
    const turns = several.find((b) => !kinds.some((k) => k.id === b.id));
    if (turns) return turns.name;
  }
  const [cycle] = await w.db
    .select({ name: catalogItems.name })
    .from(cycleStepItems)
    .innerJoin(cycleSteps, eq(cycleSteps.id, cycleStepItems.stepId))
    .innerJoin(catalogItems, eq(catalogItems.id, cycleSteps.cycleId))
    .where(and(ownedBy(cycleStepItems, w.owner), eq(cycleStepItems.itemId, id)))
    .limit(1);
  return cycle?.name;
}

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

/** The blocchi that hold it, or repeat an entry of one of `of`, held to the end of the command. */
async function readRepeats(w: Writer, id: string, of: readonly string[]) {
  const holding = w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.partItemId, id)));
  const saying = w.db
    .select({ id: catalogValues.itemId })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.field, OF),
        inArray(catalogValues.refItemId, [...of]),
      ),
    );
  const blocks = await w.db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        its(w),
        or(
          inArray(catalogItems.id, holding),
          ...(of.length ? [inArray(catalogItems.id, saying)] : []),
        ),
      ),
    )
    .orderBy(asc(catalogItems.id))
    .for("update");
  if (!blocks.length) return [];
  const ids = blocks.map((b) => b.id);
  const values = await w.db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        inArray(catalogValues.itemId, ids),
        inArray(catalogValues.field, ["kind", "defaults", OF]),
      ),
    );
  const parts = await w.db
    .select()
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), inArray(catalogParts.itemId, ids)))
    .orderBy(asc(catalogParts.itemId), asc(catalogParts.position));
  return blocks.map((b): Repeat => {
    const v = (field: string) =>
      values.find((x) => x.itemId === b.id && x.field === field);
    const defaults = asObject(v("defaults")?.text);
    return {
      ...b,
      kind: v("kind")?.text ?? null,
      of: v(OF)?.refItemId ?? null,
      defaults,
      loose: looseLines(defaults),
      parts: parts.filter((p) => p.itemId === b.id),
    };
  });
}

const valueOf = (blockId: string, field: string) =>
  and(eq(catalogValues.itemId, blockId), eq(catalogValues.field, field))!;
const partAt = (p: Pick<Part, "itemId" | "position">) =>
  and(eq(catalogParts.itemId, p.itemId), eq(catalogParts.position, p.position))!;

/** The blocco's `defaults` with these rough lines, and the mark an entry with one has. */
async function writeLoose(w: Writer, b: Repeat, loose: readonly LooseLine[]) {
  const { [LOOSE]: _, [ESTIMATED]: __, ...rest } = b.defaults;
  const lines = [...loose].sort((x, y) => x.position - y.position);
  const all = lines.length ? { ...rest, [ESTIMATED]: "true", [LOOSE]: lines } : rest;
  const text = JSON.stringify(all);
  await w.put(catalogValues, { itemId: b.id, field: "defaults", text }, { text });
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

/** The repeats of a rough pasto as those of the ingrediente. `held`: the pasti that hold it. */
export async function repeatsToFood(w: Writer, t: Turning, held: ReadonlySet<string>) {
  const named = (l: LooseLine) => l.name.toLowerCase() === t.name.toLowerCase();
  const worth = { name: t.name, per100: per100(t, (f) => LABEL.has(f)) };
  for (const b of await readRepeats(w, t.id, [t.id, ...held])) {
    if (b.kind === null) {
      for (const p of b.parts.filter((x) => x.partItemId === t.id))
        await w.change(catalogParts, partAt(p), {
          quantity: (Number(p.quantity ?? 1) * t.grams).toFixed(2),
          unit: "g",
          defaults: { ...p.defaults, ...worth, [PORTIONS]: p.quantity },
        });
      if (b.parts.length === 1)
        await w.add(catalogValues, [{ itemId: b.id, field: "kind", text: MEAL }]);
    } else {
      const mine = b.loose.filter((l) => b.of === t.id || named(l));
      await w.add(
        catalogParts,
        mine.map(({ position, name, quantity, per100: values, sources }) => {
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
        await writeLoose(
          w,
          b,
          b.loose.filter((l) => !mine.includes(l)),
        );
    }
    // an entry of an ingrediente is of no saved thing: its line says the food
    if (b.of === t.id) await w.drop(catalogValues, valueOf(b.id, OF));
  }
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
export async function repeatsStay(
  w: Writer,
  id: string,
  grams: number,
): Promise<{ refused: "preps" | "amount"; name: string } | null> {
  for (const b of await readRepeats(w, id, []))
    for (const p of b.parts.filter((x) => x.partItemId === id)) {
      if (presetPreps(p.defaults)?.length) return { refused: "preps", name: b.name };
      if (PORTIONS in p.defaults && !wasPortions(p, grams))
        return { refused: "amount", name: b.name };
    }
  return null;
}

/** The repeats of an ingrediente as those of the rough pasto it goes back to. */
export async function repeatsToMeal(w: Writer, t: Turning) {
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
  for (const b of await readRepeats(w, t.id, [])) {
    const mine = b.parts.filter((p) => p.partItemId === t.id);
    const itself = mine.filter((p) => PORTIONS in p.defaults);
    for (const p of itself)
      await w.change(catalogParts, partAt(p), {
        ...wasPortions(p, t.grams)!,
        unit: null,
        defaults: {},
      });
    if (itself.length && b.parts.length === 1)
      await w.drop(catalogValues, valueOf(b.id, "kind"));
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
    for (const p of lines) await w.drop(catalogParts, partAt(p));
    await writeLoose(w, b, [...b.loose, ...loose]);
    // alone, it is that pasto's again: one eaten by hand does it (PL-40)
    if (b.of === null && b.loose.length + b.parts.length === 1)
      await w.add(catalogValues, [{ itemId: b.id, field: OF, refItemId: t.id }]);
  }
}
