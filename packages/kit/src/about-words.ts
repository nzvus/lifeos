"use client";
/**
 * The page's words (`AboutWords`), held beside the page and not in its context: they can come
 * late, and a context that changes over a part not hydrated yet makes React throw the server's
 * drawing away and draw it twice (W-237). Here only the pieces that say a word draw again.
 */
import { createContext, useContext, useSyncExternalStore } from "react";
import type { AboutText } from "./About";
import type { Term } from "./terms";

export type PageWords = {
  words: Readonly<Record<string, AboutText>>;
  terms: Readonly<Record<string, Term>>;
};
type Held = {
  now: () => PageWords;
  /** What the server drew with: a part hydrated after the words came still matches it. */
  first: () => PageWords;
  set: (to: PageWords) => void;
  listen: (heard: () => void) => () => void;
};

export function holdWords(first: PageWords): Held {
  let now = first;
  const all = new Set<() => void>();
  return {
    now: () => now,
    first: () => first,
    set: (to) => {
      if (to.words === now.words && to.terms === now.terms) return;
      now = to;
      for (const heard of all) heard();
    },
    listen: (heard) => {
      all.add(heard);
      return () => void all.delete(heard);
    },
  };
}

export const Held = createContext<Held>(holdWords({ words: {}, terms: {} }));

export function usePageWords(): PageWords {
  const held = useContext(Held);
  return useSyncExternalStore(held.listen, held.now, held.first);
}
