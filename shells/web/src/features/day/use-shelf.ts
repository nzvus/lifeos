"use client";
/**
 * features/day/use-shelf.ts — «Nell'Elenco» on the day (W-56, W-159): asks nothing, the toast says
 * what it did, «Annulla» when it wrote. A kept meal's name: that dish is drawn with this as one more
 * ricetta (`offer.ts`) till the tick or the cross.
 */
import { useState } from "react";
import type { Shelved } from "@lifeos/core/food/to-library";
import { food } from "@/i18n/food";
import type { Offered } from "./offer";
import { useOneTap } from "./one-tap";

export type ToLibrary = (
  id: string,
  /** Yes to one more ricetta of the kept meal of its name (W-56). */
  way?: boolean,
) => Promise<(Shelved & { undo: string | null; kcal?: Record<string, string> }) | null>;

/** What it did or why not, in words. Pure. */
export function shelvedWords(done: Shelved): string | null {
  const w = food.library;
  // which ricetta of its dish, the first too; the dish's own name says none
  if (done.ok)
    return done.dish && done.way && done.way !== done.dish
      ? w.way[done.did](done.dish, done.way)
      : w[done.did](done.name);
  if (done.refused === "gone") return null;
  return done.refused === "empty" ? w.empty : w.taken(done.name ?? "");
}

/**
 * What an entry's row takes, by its id and what it holds now (`stamp`): an offer made before it
 * changed is of another food, and goes. `ask` has said why when it answers null.
 */
export function useShelf(
  toLibrary: ToLibrary | undefined,
  ask: (save: () => ReturnType<ToLibrary>) => ReturnType<ToLibrary>,
  say: (text: string, undo: string | null) => void,
) {
  const [offer, setOffer] = useState<(Offered & { of: string; stamp: string }) | null>(
    null,
  );
  const shelve = useOneTap(
    async ({ id, stamp, way }: { id: string; stamp: string; way?: true }) => {
      const done = await ask(async () => {
        const kept = await toLibrary!(id, way);
        if (!kept || (!kept.ok && kept.offer)) return kept;
        setOffer(null);
        // gone meanwhile: a no with no words of its own
        return shelvedWords(kept) === null ? null : kept;
      });
      if (!done) return;
      if (!done.ok && done.offer)
        return setOffer({ ...done.offer, kcal: done.kcal ?? {}, of: id, stamp });
      say(shelvedWords(done)!, done.undo);
    },
  );
  return (id: string, stamp: string) => {
    // dropped, not hidden: the food back as it was does not bring the offer back unasked
    if (offer?.of === id && offer.stamp !== stamp) setOffer(null);
    return toLibrary
      ? {
          onToLibrary: () => void shelve({ id, stamp }),
          ...(offer?.of === id && offer.stamp === stamp
            ? {
                offer: {
                  ...offer,
                  yes: () => void shelve({ id, stamp, way: true }),
                  no: () => setOffer(null),
                },
              }
            : {}),
        }
      : {};
  };
}
