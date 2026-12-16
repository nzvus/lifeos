"use client";
/**
 * The pausa's end as a push when the app is hidden (W-132, Q-555 (a); gym proposal «Round 21»).
 * During a live sessione: the service worker registered, notifications asked at his first tap,
 * the phone subscribed; at each pausa (and each − / +) its wait sent to `/api/pausa`; the running
 * end and whether the page is on screen kept where the worker reads them (`public/sw.js`).
 */
import { useEffect, useRef } from "react";
import { MAX_WAIT_MS, PUSH_PUBLIC_KEY } from "./push-key";

type Phase = { kind: string; from?: number; seconds?: number };

const STATE = "/__pausa-state";

/** The running pausa's end (null: none) and the page on screen, for the worker. */
async function keep(endAt: number | null): Promise<void> {
  try {
    const c = await caches.open("pausa");
    const visible = document.visibilityState === "visible";
    const url = location.pathname;
    await c.put(STATE, new Response(JSON.stringify({ endAt, visible, url })));
  } catch {
    // No cache (a private window): the worker rings for every push; the page beeps as well.
  }
}

/** The key as the push manager wants it. */
function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(
    (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"),
  );
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function subscribe(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  await navigator.serviceWorker.register("/sw.js");
  if (Notification.permission === "default") await Notification.requestPermission();
  if (Notification.permission !== "granted") return null;
  const ready = await navigator.serviceWorker.ready;
  return (
    (await ready.pushManager.getSubscription()) ??
    (await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(PUSH_PUBLIC_KEY),
    }))
  );
}

export function usePausaPush(live: boolean, phase: Phase): void {
  const sub = useRef<PushSubscription | null>(null);
  const endRef = useRef<number | null>(null);
  // subscribe at his first tap in a live sessione (a permission prompt needs a gesture)
  useEffect(() => {
    if (!live) return;
    let asked = false;
    const ask = () => {
      if (asked) return;
      asked = true;
      document.removeEventListener("pointerdown", ask);
      subscribe()
        .then((s) => (sub.current = s))
        .catch(() => {
          // No push on this phone: the end is told on the app's return.
        });
    };
    if (typeof Notification !== "undefined" && Notification.permission === "granted")
      ask();
    else document.addEventListener("pointerdown", ask);
    const seen = () => void keep(endRef.current);
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("pointerdown", ask);
      document.removeEventListener("visibilitychange", seen);
      void keep(null);
    };
  }, [live]);
  const endAt =
    phase.kind === "rest" && phase.from != null && phase.seconds != null
      ? phase.from + phase.seconds * 1000
      : null;
  useEffect(() => {
    endRef.current = endAt;
    void keep(endAt);
    const s = sub.current;
    if (!live || endAt === null || !s) return;
    const inMs = endAt - Date.now();
    if (inMs <= 0 || inMs > MAX_WAIT_MS) return;
    void fetch("/api/pausa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sub: s.toJSON(), inMs, endAt }),
      keepalive: true,
    }).catch(() => {
      // Offline: the end is told on the app's return.
    });
  }, [live, endAt]);
}
