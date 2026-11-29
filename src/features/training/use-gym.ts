"use client";
/**
 * Palestra's phone side (PAT-63): the clock that ticks after mounting, the screen kept awake
 * where the browser allows it (asked again each time the page comes back), a beep and a
 * vibration at a change. Split from Gym.tsx.
 */
import { useEffect, useState } from "react";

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
