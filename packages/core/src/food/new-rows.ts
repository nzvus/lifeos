/**
 * core/food/new-rows.ts — the rows of a new ingrediente, marca and confezione, one copy for the verb
 * that makes one of them (`edit.ts`) and the one that makes several at once (`make-with-pack.ts`).
 * Each is given its id, so all its rows go in one statement. Pure.
 */
import * as z from "zod";
import type { catalogItems, catalogValues } from "../db/schema";

/** A label's values per 100 and the like, as typed: field → its number as text. */
export const typedValues = z.record(z.string(), z.string());
export const unit = z.enum(["g", "ml"]);

/** Where each value comes from (MOD-12), by field; one not named is typed. */
export type ValueSources = Record<string, { source: string; confidence: string }>;
export const valueSources: z.ZodType<ValueSources> = z.record(
  z.string(),
  z.object({ source: z.string(), confidence: z.string() }),
);

export const newFood = z.object({
  name: z.string(),
  unit,
  values: typedValues,
  barcode: z.string().nullable(),
  extra: typedValues,
  sources: valueSources.optional(),
});
export const newPack = z.object({
  name: z.string(),
  unit,
  size: z.string().nullable(),
  barcode: z.string().nullable(),
});
export const newBrand = z.object({
  brand: z.string(),
  values: typedValues,
  sources: valueSources.optional(),
  barcode: z.string().optional(),
});

type Item = Omit<typeof catalogItems.$inferInsert, "userId"> & { id: string };
type Value = Omit<typeof catalogValues.$inferInsert, "userId">;
export type NewRows = { item: Item; values: Value[] };

const numbers = (
  itemId: string,
  values: Readonly<Record<string, string>>,
  sources?: ValueSources,
): Value[] =>
  Object.entries(values).map(([field, num]) => ({
    ...{ itemId, field, num },
    ...sources?.[field],
  }));
const code = (itemId: string, barcode: string | null | undefined): Value[] =>
  barcode ? [{ itemId, field: "barcode", text: barcode }] : [];

export const foodRows = (id: string, f: z.infer<typeof newFood>): NewRows => ({
  item: { id, catalog: "food", name: f.name },
  values: [
    { itemId: id, field: "unit", text: f.unit },
    ...code(id, f.barcode),
    ...numbers(id, { ...f.extra, ...f.values }, f.sources),
  ],
});

/** What makes an ingrediente an «assunzione», or not (FOOD-44): its dose and the dose's name. */
export const intakeRows = (
  itemId: string,
  i: { intake: boolean; dose: string | null; doseName: string | null },
): Value[] => [
  { itemId, field: "intake", bool: i.intake },
  ...(i.dose ? [{ itemId, field: "dose", num: i.dose }] : []),
  ...(i.doseName ? [{ itemId, field: "doseName", text: i.doseName }] : []),
];

export const brandRows = (
  id: string,
  foodId: string,
  b: z.infer<typeof newBrand>,
): NewRows => ({
  item: { id, catalog: "product", name: b.brand, parentId: foodId },
  values: [...numbers(id, b.values, b.sources), ...code(id, b.barcode)],
});

export const packRows = (
  id: string,
  productId: string,
  p: z.infer<typeof newPack>,
): NewRows => ({
  item: { id, catalog: "format", name: p.name, parentId: productId },
  values: [
    { itemId: id, field: "unit", text: p.unit },
    ...(p.size ? [{ itemId: id, field: "size", num: p.size }] : []),
    ...code(id, p.barcode),
  ],
});
