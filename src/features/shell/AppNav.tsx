"use client";
/**
 * The NavBar of `(app)/layout.tsx` (PAT-01): the address says which, `nav.ts` decides.
 * Its height is published as `--nav-h`, so a sticky «Salva» sits just above it at any text size.
 * A tab moves by the router (`Go`, change 2026-12-13-send-changed task 6), not a page load.
 */
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NavBar, useGoLinks } from "@lifeos/kit";
import { placeHrefs } from "../places";
import { navFor } from "./nav";

export function AppNav() {
  const nav = navFor(usePathname(), new URLSearchParams(useSearchParams().toString()));
  const shown = nav !== null;
  const ref = useRef<HTMLDivElement>(null);
  // a tab is a move by the app's script, not a page load: the lists the phone holds stay (DT-62)
  const follow = useGoLinks();
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement.style;
    if (!el) {
      root.removeProperty("--nav-h");
      return;
    }
    const say = () => root.setProperty("--nav-h", el.offsetHeight + "px");
    const watch = new ResizeObserver(say);
    watch.observe(el);
    say();
    return () => watch.disconnect();
  }, [shown]);
  if (!nav) return null;
  return (
    <div className="k-nav k-stick" ref={ref} onClick={follow}>
      <NavBar active={nav.active} hrefs={placeHrefs(nav.area)} />
    </div>
  );
}
