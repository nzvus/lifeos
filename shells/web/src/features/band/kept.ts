/**
 * What a run remembers on this phone (`run.ts`), by owner: two people on one phone never mix.
 * Hours, days and prints only, no fact of theirs (DT-60). Browser only.
 */
import * as z from "zod";
import { NOTHING_KEPT, type Kept } from "./run";

const shape = z.object({
  ran: z.number().nullable(),
  read: z.number().nullable(),
  undone: z.boolean().default(false), // a store of before 24 Dec has none of these
  absent: z.boolean(),
  seals: z.record(z.string(), z.string()),
  aside: z.array(z.string()),
  mark: z.string().nullable().default(null),
  days: z.array(z.string()).default([]),
  to: z.number().nullable().default(null),
  mute: z.enum(["gadgetbridge", "export", "band"]).nullable().default(null),
});

export const keyOf = (owner: string) => "lifeos.band." + owner;

export function keptFor(
  owner: string,
  store: Pick<Storage, "getItem" | "setItem">,
): { get: () => Kept; set: (k: Kept) => void } {
  // where the store refuses, the page's own memory: the hour still holds until it is loaded again
  let here: Kept | null = null;
  return {
    get() {
      if (here) return here;
      try {
        const r = shape.safeParse(JSON.parse(store.getItem(keyOf(owner)) ?? "null"));
        return r.success ? r.data : NOTHING_KEPT;
      } catch {
        return NOTHING_KEPT;
      }
    },
    set(k) {
      try {
        store.setItem(keyOf(owner), JSON.stringify(k));
      } catch {
        here = k;
      }
    },
  };
}
