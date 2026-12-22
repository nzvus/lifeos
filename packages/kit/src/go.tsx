"use client";
/**
 * Go — a move to another page made by the app's script, not by a page load (change
 * 2026-12-13-send-changed task 6, DT-62: «a move between pages» is a script's request, so the
 * lists the phone holds are not sent again; a page load is always answered whole). The kit knows
 * no router (ADR-0002): the app gives its move once, around every page (`Go`); with none, a move
 * is a page load, as before. Every page keeps its own address: a link stays a link (held to open
 * in a new tab, copied), only a plain tap is taken by the script.
 */
import { createContext, useContext, type ReactNode, type MouseEvent } from "react";

const GoTo = createContext<((to: string) => void) | null>(null);

export function Go({ to, children }: { to: (to: string) => void; children: ReactNode }) {
  return <GoTo.Provider value={to}>{children}</GoTo.Provider>;
}

const load = (to: string) => {
  window.location.href = to;
};

/** The move to a page: the app's, else a page load. */
export function useGo(): (to: string) => void {
  return useContext(GoTo) ?? load;
}

/** Whether `to` is the page on screen, its `#` aside: `here` is the address shown. */
export function isHere(to: string, here: string): boolean {
  const at = (u: string) => {
    const x = new URL(u, here);
    return x.origin + x.pathname + x.search;
  };
  return at(to) === at(here);
}

/**
 * The move for a key that opens a page as new (a search, it open): the page on screen itself is
 * loaded, because a move to it would keep the state he changed since.
 */
export function useGoNew(): (to: string) => void {
  const go = useGo();
  return (to) => (isHere(to, window.location.href) ? load(to) : go(to));
}

/** What a click asks; `a` is the link it landed in, if any. */
type Click = {
  button: number;
  defaultPrevented: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};
type Link = {
  target: string;
  download: boolean;
  origin: string;
  pathname: string;
  search: string;
  hash: string;
};

/**
 * The address the app moves to on this click, or null when it stays the browser's: a modified
 * click (a new tab), a link with a target or a download, another site's link, a click already
 * handled, no link.
 */
export function goTarget(c: Click, a: Link | null, origin: string): string | null {
  if (!a || c.defaultPrevented || c.button !== 0) return null;
  if (c.metaKey || c.ctrlKey || c.shiftKey || c.altKey) return null;
  if (a.target || a.download || a.origin !== origin) return null;
  return a.pathname + a.search + a.hash;
}

/**
 * A click handler for what holds links: a plain tap on one of this site's links is the app's move.
 * `takes`: which addresses it moves to, the others the browser's (none: all of them).
 */
export function useGoLinks(takes?: (to: string) => boolean): (e: MouseEvent) => void {
  const go = useContext(GoTo);
  return (e) => {
    if (!go) return;
    const el = (e.target as Element | null)?.closest?.("a[href]");
    const a =
      el instanceof HTMLAnchorElement
        ? {
            target: el.target,
            download: el.hasAttribute("download"),
            origin: el.origin,
            pathname: el.pathname,
            search: el.search,
            hash: el.hash,
          }
        : null;
    const to = goTarget(e, a, window.location.origin);
    if (to === null || (takes && !takes(to))) return;
    e.preventDefault();
    go(to);
  };
}
