"use client";
/**
 * Palestra's phone side (PAT-63): the clock that ticks after mounting, the screen kept awake
 * where the browser allows it (asked again each time the page comes back), a beep and a
 * vibration at a change. Split from Gym.tsx.
 */
import { useEffect, useRef, useState } from "react";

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
 * accorgo e penso non sia ancora passato»): at the instant with the app in view, or hidden while
 * the sessione's sound keeps the page running (Q-388 (a), W-132); otherwise on the app's
 * return — a stopped page's clock may come late; never when a reload finds the pausa over.
 */
export function restCue(p: {
  elapsed: number;
  seconds: number;
  visible: boolean;
  alive?: boolean;
}): "now" | "later" | "none" {
  if (!p.visible) return p.alive && p.elapsed < p.seconds + 3 ? "now" : "later";
  return p.elapsed < p.seconds + 1.2 ? "now" : "none";
}

/** One second of noise far below hearing (±1 of 32767): a phone counts it as playing. */
function hush(): string {
  const n = 8000;
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, t: string) =>
    [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  w(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, n, true);
  b.setUint32(28, n * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  w(36, "data");
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, i % 2 ? 1 : -1, true);
  return URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
}

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;

/**
 * Q-388 (a), W-132 (his 5 Dec): during a sessione the page plays a sound no one hears, so
 * Android keeps it running with the app hidden and the pausa's beep comes on time; the pausa's
 * countdown shows in the phone's media bar (Media Session). A first play needs a tap: asked
 * again at each touch until it plays. True while it plays.
 */
export function useKeepAlive(on: boolean, phase: Clocked, elapsed: number): boolean {
  const rest =
    phase.kind === "rest"
      ? { left: phase.seconds - elapsed, seconds: phase.seconds }
      : null;
  const [alive, setAlive] = useState(false);
  useEffect(() => {
    if (!on) return;
    const url = hush();
    const a = new Audio(url);
    a.loop = true;
    const play = () => {
      if (!a.paused) return;
      a.play().catch(() => {
        // Not allowed yet (no tap) or no sound: told on the app's return, as before.
      });
    };
    const up = () => setAlive(true);
    const down = () => setAlive(false);
    a.addEventListener("playing", up);
    a.addEventListener("pause", down);
    play();
    document.addEventListener("pointerdown", play);
    return () => {
      document.removeEventListener("pointerdown", play);
      a.pause();
      a.removeAttribute("src");
      URL.revokeObjectURL(url);
      setAlive(false);
    };
  }, [on]);
  const left = rest ? Math.ceil(rest.left) : null;
  useEffect(() => {
    const ms = typeof navigator !== "undefined" ? navigator.mediaSession : undefined;
    if (!ms || !alive) return;
    try {
      ms.metadata = new MediaMetadata({
        title: left !== null && left > 0 ? `Pausa ${clock(left)}` : "Sessione",
        artist: "lifeos",
      });
      if (rest && left !== null && left > 0)
        ms.setPositionState?.({
          duration: rest.seconds,
          position: Math.min(rest.seconds, rest.seconds - rest.left),
        });
    } catch {
      // An old browser: the media bar shows the page's title.
    }
  }, [alive, left]);
  return alive;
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
  alive = false,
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
      alive,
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
