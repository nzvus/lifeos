"use client";
/**
 * features/later.ts — a part of a page's script that its first drawing does not need (W-237): asked
 * for once the page is drawn, when the browser has nothing else to do, or at once when a tap wants
 * it (`now`). Its caller draws without it till it is here. No network and not kept: asked again when
 * the network is back, and at the next tap.
 */
import { useEffect, useState } from "react";

/** The part; null while it is on its way, undefined when it could not be fetched. `load` is a
 *  constant of its module, never a function made at each drawing. */
export function useLater<T>(
  load: () => Promise<T>,
  { wanted = true, now = false }: { wanted?: boolean; now?: boolean } = {},
): T | null | undefined {
  const [part, setPart] = useState<T | null | undefined>(null);
  const here = !!part;
  useEffect(() => {
    if (here || !wanted) return;
    const ask = () =>
      void load().then(
        // a part may be a function: kept, never called
        (it) => setPart(() => it),
        () => setPart(undefined),
      );
    if (now) ask();
    // where there is no idle callback (Safari), the next turn
    else if (window.requestIdleCallback)
      window.requestIdleCallback(ask, { timeout: 2000 });
    else setTimeout(ask, 1);
    window.addEventListener("online", ask);
    return () => window.removeEventListener("online", ask);
  }, [load, here, wanted, now]);
  return part;
}
