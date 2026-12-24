"use client";
/** TRIAL, never merged: which drawing shows («a1» … «b3»), from this browser's `redraw`; none: today's. */
import { useSyncExternalStore } from "react";

const never = () => () => {};
export function useRedraw(block: "a" | "b"): string | null {
  const all = useSyncExternalStore(
    never,
    () => localStorage.getItem("redraw") ?? "",
    () => "",
  );
  return all.split(" ").find((x) => x.startsWith(block)) ?? null;
}
