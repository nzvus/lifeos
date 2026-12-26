"use client";
/**
 * What only a tap draws — what a grown tile holds, a picked measure's kinds (`inside.ts`) — asked
 * for once the page is drawn, as the words it says are (`AppWords`, W-237): nothing of it is in a
 * page's first load, and it is there before a finger is. A tap that comes first waits for it; with
 * no network it is asked again at the next (`useGrown`).
 */
import { useEffect, useSyncExternalStore } from "react";

export type Inside = typeof import("./inside");

let inside: Inside | null = null;
const heard = new Set<() => void>();

export const loadInside = (): Promise<Inside> =>
  inside
    ? Promise.resolve(inside)
    : import("./inside").then((m) => {
        inside = m;
        for (const f of heard) f();
        return m;
      });

const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
const now = () => inside;
// the server draws no grown tile but where a test loaded it: a page made alive says the same
const first = () => (typeof window === "undefined" ? inside : null);

export function useInside(): Inside | null {
  const it = useSyncExternalStore(listen, now, first);
  useEffect(() => {
    if (it) return;
    const load = () => void loadInside().catch(() => {});
    // where there is no idle callback (Safari), the next turn
    if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2000 });
    else setTimeout(load, 1);
  }, [it]);
  return it;
}
