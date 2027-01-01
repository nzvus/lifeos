/** core/kinds/values-schema.ts — what a verb accepts of a catalog type's values, built from its
 *  declaration: apart from `catalog.ts`, which every page reads (zod is the server's alone). */
import * as z from "zod";
import { isMapsUrl } from "../movement/maps";
import type { CatalogType } from "./catalog-type";
import { parseRecurrence } from "./recurrence";

/** A type's editable values as one zod object (PAT-24: every verb validates its payload). */
export function valuesSchema(t: CatalogType) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of t.fields) {
    let s: z.ZodType;
    if (
      f.type === "number" ||
      f.type === "integer" ||
      f.type === "duration" ||
      f.type === "scale"
    ) {
      let n = f.type === "number" ? z.number() : z.number().int();
      if (f.min !== undefined) n = n.min(f.min);
      if (f.max !== undefined) n = n.max(f.max);
      if (f.scale !== undefined) n = n.min(1).max(f.scale);
      s = n;
    } else if (f.type === "boolean") s = z.boolean();
    else if (f.type === "choice") s = z.enum(f.choices as [string, ...string[]]);
    else if (f.type === "date") s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
    else if (f.type === "recurrence")
      s = z.string().refine((v) => parseRecurrence(v) !== null, "recurrence");
    else if (f.link === "maps") s = z.string().max(2000).refine(isMapsUrl, "link");
    else s = z.string().max(2000);
    shape[f.key] = s.nullable().optional();
  }
  return z.object(shape).strict();
}
