"use client";
/**
 * The moves' trial switch (change 2026-12-18-moves): three keys over every page — «0» today (no
 * move), «A» and «B» the two timings, unnamed so the hand picks, not the number. Drawn only by a
 * server started with MOVES_TRIAL=1 (the root layout); the choice stays on the device.
 */
import { useSyncExternalStore } from "react";

const KEY = "moves";
const subs = new Set<() => void>();
const read = () => document.documentElement.dataset.moves ?? "";
function set(v: string) {
  if (v) document.documentElement.dataset.moves = v;
  else delete document.documentElement.dataset.moves;
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // a private window: the choice lasts the page
  }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/** Runs before the page is interactive: the device's choice, back on <html>. */
export const MOVES_SCRIPT = `(function(){var m;try{m=localStorage.getItem("${KEY}")}catch(e){}if(m==="a"||m==="b")document.documentElement.dataset.moves=m})()`;

export function MovesSwitch() {
  const now = useSyncExternalStore(subscribe, read, () => "");
  return (
    <div className="k-mv-switch" role="group" aria-label="Prova dei movimenti">
      {[
        ["", "0"],
        ["a", "A"],
        ["b", "B"],
      ].map(([v, t]) => (
        <button
          key={t}
          type="button"
          className="k-chip"
          aria-pressed={now === v}
          onClick={() => set(v!)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
