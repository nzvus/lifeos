/**
 * The Elenco's things as the one `PlanBox` (Deliver ③, §132): each type gives only its data, by
 * slot key; `planSlots` orders and shapes it, the kit draws it (PAT-30, VIS-102). Replaces the
 * per-type `FoodBox` and `ExerciseBox` (undo: them, in git before §132).
 */
import {
  F,
  Nutrients,
  PlanBox,
  type BoxEntry,
  type MisureLink,
  type NutrientsData,
  type PlanAction,
} from "@lifeos/kit";
import { planSlots } from "@/features/box/slots";
import { food as foodWords } from "@/i18n/food";
import { training } from "@/i18n/training";
import { pickProduct, type LibraryRow, type Product } from "./library";

type Shown = { data: NutrientsData; nova?: number };
// Its nutrients are its bars now (PAT-102 zone 2, §152): no «Nutrienti» door, never twice.
const foodSlots = (x: Shown) =>
  planSlots("food", { ...(x.nova ? { nova: { word: String(x.nova) } } : {}) });
/** A misura's cell key → its field in the catalog (MOD-01; the kit says «fiber»). */
const FIELD: Record<string, string> = {
  kcal: "kcal",
  protein: "protein",
  carbs: "carbs",
  fat: "fat",
  fiber: "fibre",
};
type Save = (key: string, value: number) => Promise<string | null>;
/**
 * Its misure per 100 — kcal, the four macros, Micro — picked like a pasto's and linked to its voto
 * (§200); with `save`, the picked one's number edited in place (his §197, PAT-13).
 */
const misure = (x: Shown, save?: Save) =>
  function Misure(l: MisureLink) {
    return (
      <Nutrients
        data={x.data}
        part="main"
        chips={false}
        inline
        picked={l.picked}
        onPick={l.onPick}
        {...(l.cells ? { cells: l.cells } : {})}
        {...(save ? { edit: { save } } : {})}
      />
    );
  };

/**
 * A cibo: its nutrients and NOVA; with marche, each a variant with its own number, voto and slots,
 * the one picked by `pickProduct` on at first (his 20 Nov, §130).
 */
export function FoodPlanBox({
  r,
  entry,
  value,
  actions,
  onAddBrand,
  onEdit,
  sources,
  startOpen,
}: {
  actions: PlanAction[];
  /** Open from the start (`?cerca=` named it, his §210). */
  startOpen?: boolean;
  /** One value per 100 saved in place, by type and id; a refusal, or null (PAT-13). */
  onEdit?: (
    type: string,
    id: string,
    key: string,
    value: number,
  ) => Promise<string | null>;
  /** Each criterion's misure (its voto is a pasto's, §198). */
  sources?: Record<string, string[]>;
  /** «+» on its marche (§197): a new one named so, from the most used; a refusal, or null. */
  onAddBrand?: (
    foodId: string,
    name: string,
    fromId: string | null,
  ) => Promise<string | null>;
  r: LibraryRow & { food: Shown };
  entry: BoxEntry;
  /** The head's number for a set of values per 100 (the list's sort). */
  value: (values: Record<string, number>) => string;
}) {
  const ps = r.products ?? [];
  const variant = (p: Product) => {
    const shown = p.box ?? { ...r.food, ...(r.score ? { score: r.score } : {}) };
    return {
      key: p.key,
      label: p.name,
      ...(p.perKg !== null ? { meta: F.num(p.perKg, "€") + "/kg" } : {}),
      head: {
        value: value(p.values),
        ...(shown.score ? { score: shown.score } : {}),
      },
      slots: foodSlots(shown),
      misure: misure(shown, saver("product", p.id)),
    };
  };
  const picked = pickProduct(ps)?.key;
  // a misura's field saved on this cibo or on this marca (his §197: each has its own values)
  function saver(type: string, id: string | undefined): Save | undefined {
    if (!onEdit || !id) return undefined;
    return (key, n) => {
      const f = FIELD[key];
      return f ? onEdit(type, id, f, n) : Promise.resolve(null);
    };
  }
  return (
    <PlanBox
      density="row"
      lead={false}
      {...(startOpen ? { startOpen } : {})}
      entry={{ ...entry, value: value(r.values) }}
      actions={actions}
      slots={foodSlots(r.food)}
      misure={misure(r.food, saver("food", r.foodId))}
      {...(sources ? { sources } : {})}
      variantsLabel={foodWords.brands.title}
      variantWords={{ add: foodWords.brands.add, name: foodWords.brands.newName }}
      {...(onAddBrand && r.foodId
        ? {
            onAddVariant: (name: string) =>
              onAddBrand(r.foodId!, name, pickProduct(ps)?.id ?? null),
          }
        : {})}
      {...(ps.length > 0
        ? {
            variants: ps.map(variant),
            ...(picked ? { picked } : {}),
          }
        : {})}
    />
  );
}

/** An esercizio: its facts as names (ATT-44), its e1RM as a trend (ATT-43). Never done: facts. */
export function ExercisePlanBox({
  r,
  entry,
  actions,
}: {
  r: LibraryRow & { exercise: NonNullable<LibraryRow["exercise"]> };
  entry: BoxEntry;
  actions: PlanAction[];
}) {
  const { trend, facts } = r.exercise;
  const ys = trend.map((t) => t.v);
  const last = ys.at(-1);
  return (
    <PlanBox
      density="row"
      lead={false}
      entry={entry}
      actions={actions}
      slots={planSlots("exercise", {
        ...(last !== undefined
          ? {
              e1rm: {
                value: F.num(last, "kg"),
                caption: training.exercise.e1rmTrend(ys.length),
                trend: {
                  x: trend.map((t, i) =>
                    i === 0 || i === trend.length - 1 ? F.day(t.d) : "",
                  ),
                  y: ys,
                  unit: "kg",
                  lo: Math.min(...ys),
                  hi: Math.max(...ys),
                  decimals: 1,
                },
              },
            }
          : {}),
        facts: { words: facts },
      })}
    />
  );
}
