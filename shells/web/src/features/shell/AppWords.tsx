"use client";
/**
 * Every piece's «cos'è» (Q-304 (a)), given to the page from the app's script, not from the server:
 * the words are the same at every answer, so sent as props they were 46,5 KB of every tap and
 * every page load (change 2026-12-13-send-changed task 3, DT-62: «the app's frame not sent again
 * by a tap»). They are read only after a tap, so their script is asked for once the page is drawn
 * (W-237): 7.5 KB less before the first tap; a tile open before they come fills when they do.
 */
import { startTransition, useEffect, useState, type ReactNode } from "react";
import { AboutWords } from "@lifeos/kit";

type Words = typeof import("@/i18n/about");

export function AppWords({ children }: { children: ReactNode }) {
  const [m, setWords] = useState<Words | null>(null);
  useEffect(() => {
    if (m) return;
    // a transition: an urgent change here, over a part not hydrated yet, throws the server's away
    const load = () =>
      void import("@/i18n/about").then(
        (x) => startTransition(() => setWords(x)),
        () => {},
      );
    // where there is no idle callback (Safari), the next turn
    if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2000 });
    else setTimeout(load, 1);
    // no network and not kept: again when it is back
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [m]);
  return (
    <AboutWords words={m?.ABOUT_FOR_KIT ?? NONE} terms={m?.ABOUT_TERMS ?? NONE}>
      {children}
    </AboutWords>
  );
}
const NONE = {};
