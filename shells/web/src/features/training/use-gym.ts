"use client";
/**
 * Gym's phone side (PAT-63): the clock that ticks after mounting, the screen kept awake
 * where the browser allows it (asked again each time the page comes back), a beep and a
 * vibration at a change. Split from Gym.tsx.
 */
import { useEffect, useRef, useState } from "react";

/** The pausa's push (Q-555 (a)), with the gym's other hooks. */
export { usePausaPush } from "./pausa-push";

/** Now in epoch ms, twice a second; null on the server and before mounting. */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return now;
}

type Lock = { release: () => Promise<void> };

/** Keeps the screen on while `on`: the browser drops the lock when the page is hidden. */
export function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    let lock: Lock | null = null;
    let gone = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: "screen") => Promise<Lock> };
    };
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      nav.wakeLock
        ?.request("screen")
        .then((l) => {
          if (gone) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {
          // Not allowed (battery saver, an old browser): the screen may sleep.
        });
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** A short beep and a vibration, where the phone allows them. */
export function signal(): void {
  try {
    navigator.vibrate?.(200);
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    o.frequency.value = 880;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.15);
    o.onended = () => void ctx.close();
  } catch {
    // No sound or vibration: the clock still shows the change.
  }
}

/**
 * When a pausa's end is told (TR-07; W-34, his 30 Nov «in background a volte no… non me ne
 * accorgo e penso non sia ancora passato»): at the instant with the app in view; hidden, on the
 * app's return — a stopped page's clock may come late; never when a reload finds the pausa over.
 * (The silent sound that kept a hidden page running, Q-388 (a), is gone: Q-554 (a), his 16 Dec —
 * it failed in another app and lowered every other sound. The hidden case waits for Q-555.)
 */
export function restCue(p: {
  elapsed: number;
  seconds: number;
  visible: boolean;
}): "now" | "later" | "none" {
  if (!p.visible) return "later";
  return p.elapsed < p.seconds + 1.2 ? "now" : "none";
}

type Clocked =
  | { kind: "idle" }
  | { kind: "set"; from: number }
  | { kind: "setup"; from: number; seconds: number }
  | { kind: "rest"; from: number; seconds: number };

/**
 * One side at a time (TR-13): which part of a running set the clock is in — 1, the change
 * (0), 2 — or null; a beep at each change, and once when a rest ends.
 */
export function useSide(
  phase: Clocked,
  elapsed: number,
  x: { sideS: number | null; betweenS: number | null } | undefined,
): number | null {
  const side =
    phase.kind === "set" && x?.sideS != null && x.betweenS != null
      ? elapsed < x.sideS
        ? 1
        : elapsed < x.sideS + x.betweenS
          ? 0
          : 2
      : null;
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (side !== null && seen.current !== null && side !== seen.current) signal();
    seen.current = side;
  }, [side]);
  const restOver = phase.kind === "rest" && elapsed >= phase.seconds;
  // A rest that ended while the app was hidden is told when it comes back (W-34, his 30 Nov:
  // «in background a volte no… non me ne accorgo e penso non sia ancora passato»).
  const missed = useRef(false);
  useEffect(() => {
    if (!restOver) {
      missed.current = false;
      return;
    }
    const cue = restCue({
      elapsed,
      seconds: phase.kind === "rest" ? phase.seconds : 0,
      visible: document.visibilityState === "visible",
    });
    if (cue === "now") signal();
    else if (cue === "later") missed.current = true;
    // The clock drives this effect: only the change matters.
  }, [restOver]);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible" || !missed.current) return;
      missed.current = false;
      signal();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  return side;
}
