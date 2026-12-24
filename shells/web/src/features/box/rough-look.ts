"use client";
/**
 * Which drawing is on, for the pictures of `2026-12-24-recipe-rough` (never merged):
 * `localStorage.rough` = «r1 s1», «r2 s2»… R: a dish made in more than one way; S: a meal whose
 * ingredients are not known. R0 and S0 are main's own code, another build.
 */
import { useSyncExternalStore } from "react";

export type RoughLook = { r: "r1" | "r2"; s: "s1" | "s2" };
const read = () => localStorage.getItem("rough") ?? "";
const none = () => () => {};

export function useRoughLook(): RoughLook {
  const v = useSyncExternalStore(none, read, () => "");
  return { r: v.includes("r2") ? "r2" : "r1", s: v.includes("s2") ? "s2" : "s1" };
}
