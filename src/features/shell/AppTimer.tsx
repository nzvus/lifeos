"use client";
/**
 * Times the waits on this phone (Q-502 (a), ADR-0067, DT-64; `timer.ts`): the page load once, each
 * move when its page is drawn, each tap by the app's own fetch; sent as the page hides. Draws
 * nothing.
 */
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { flushTimed, loadReady, moveDrawn, wrapFetch } from "./timer";

export function AppTimer() {
  const path = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    wrapFetch();
    window.requestAnimationFrame(loadReady);
    const hide = () => {
      if (document.visibilityState === "hidden") flushTimed();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flushTimed);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flushTimed);
    };
  }, []);
  useEffect(() => {
    window.requestAnimationFrame(moveDrawn);
  }, [path, query]);
  return null;
}
