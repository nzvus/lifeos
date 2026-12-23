/**
 * core/band/shown.ts — whether the body's day the band measured («Parametri vitali», BD-44) is on
 * screen. Its rows are written all the same. Off until the user has seen its picture (Q-662).
 */
import { typeOf } from "../kinds/types";

export const VITALS_SHOWN: boolean = false;

/** A type whose every number is a device's alone (`internal`), while those are on no screen. */
export function unseen(kind: string): boolean {
  if (VITALS_SHOWN) return false;
  const t = typeOf(kind);
  return !!t && "fields" in t && t.fields.length > 0 && t.fields.every((f) => f.internal);
}
