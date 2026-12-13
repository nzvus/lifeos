"use client";
/**
 * Every piece's «cos'è» (Q-304 (a)), given to the page from the app's script, not from the server:
 * the words are the same at every answer, so sent as props they were 46,5 KB of every tap and
 * every page load (change 2026-12-13-send-changed task 3, DT-62: «the app's frame not sent again
 * by a tap»). In a client module they come once, with the script the browser keeps.
 */
import type { ReactNode } from "react";
import { AboutWords } from "@lifeos/kit";
import { ABOUT_FOR_KIT, ABOUT_TERMS } from "@/i18n/about";

export function AppWords({ children }: { children: ReactNode }) {
  return (
    <AboutWords words={ABOUT_FOR_KIT} terms={ABOUT_TERMS}>
      {children}
    </AboutWords>
  );
}
