"use client";
/**
 * The app's move between pages, given to the kit once (`Go`; change 2026-12-13-send-changed
 * task 6, DT-62): a day of the week's strip, the month, a swipe, «↩ oggi» are the router's moves,
 * a script's request, so the lists the phone holds come as their marks (883 KB a move before).
 */
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Go } from "@lifeos/kit";
import { moveStarts } from "./timer";

export function AppGo({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <Go
      to={(to) => {
        moveStarts(); // its wait timed until the page is drawn (DT-64)
        router.push(to);
      }}
    >
      {children}
    </Go>
  );
}
