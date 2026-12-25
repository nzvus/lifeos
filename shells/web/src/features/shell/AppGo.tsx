"use client";
/**
 * The app's move between pages, given to the kit once (`Go`; change 2026-12-13-send-changed
 * task 6, DT-62): a day of the week's strip, the month, a swipe, «↩ oggi» are the router's moves,
 * a script's request, so the lists the phone holds come as their marks (883 KB a move before).
 */
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Go, useGoLinks } from "@lifeos/kit";
import { linkMoves } from "./current";
import { routeFor, takesAll } from "./day-moves";
import { moveStarts } from "./timer";

export function AppGo({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <Go
      to={(to) => {
        // a day the device draws: in place, or on its own page, which times itself (W-237 A2)
        const at = routeFor(to);
        if (at === null) return;
        if (at === to) moveStarts(); // its wait timed until the page is drawn (DT-64)
        router.push(at);
      }}
    >
      {children}
    </Go>
  );
}

/**
 * The page's own element, where every link of the app is taken once (task 6d): a plain tap on a
 * link to a current page (`current.ts`) is the app's move, wherever the link stands.
 */
export function AppLinks({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const follow = useGoLinks((to) => takesAll(to) || linkMoves(to, window.location.href));
  return (
    <div className={className} onClick={follow}>
      {children}
    </div>
  );
}
