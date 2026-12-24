"use client";
/**
 * The day drawn anew after a write the page did not make itself: the server's page asked again
 * (`router.refresh`), or, where the device draws the day, the device (`Again`, W-237 A2) — a
 * refresh there would ask the server for a page he is not on.
 */
import { createContext, useCallback, useContext } from "react";
import { useRouter } from "next/navigation";

export const Again = createContext<(() => void) | null>(null);

export function useAgain(): () => void {
  const router = useRouter();
  const here = useContext(Again);
  const server = useCallback(() => router.refresh(), [router]);
  return here ?? server;
}
