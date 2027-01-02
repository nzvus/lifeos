"use client";
/**
 * The pausa's end as a push when the app is hidden (W-132, Q-555 (a); gym proposal «Round 21»).
 * During a live sessione: the service worker registered, notifications asked at his first tap,
 * the phone subscribed; at each pausa (and each − / +) its wait sent to `/api/pausa`; the running
 * end and whether the page is on screen kept where the worker reads them (`public/sw.js`).
 * A move out of the gym (DT-62) unmounts it with the pausa running: its end is kept, off screen,
 * so the push still rings, as it did when leaving was a page load.
 */
import { useEffect, useRef } from "react";
import { shellHere } from "@lifeos/app/device/shell";
import { MAX_WAIT_MS, PUSH_PUBLIC_KEY } from "./push-key";

type Phase = { kind: string; from?: number; seconds?: number };

const STATE = "/__pausa-state";

let writes: Promise<void> = Promise.resolve();

/** The running pausa's end (null: none) and the gym on screen, for the worker; one at a time. */
function keep(
  endAt: number | null,
  url = location.pathname,
  visible = document.visibilityState === "visible",
): void {
  const text = JSON.stringify({ endAt, visible, url });
  writes = writes.then(async () => {
    try {
      const c = await caches.open("pausa");
      await c.put(STATE, new Response(text));
    } catch {
      // No cache (a private window): the worker rings for every push; the page beeps as well.
    }
  });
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
  // where Oggi is kept on the device its own stands (`sw.js?oggi`): it rings the same, and a
  // change of worker may cost a page load (`device/shell.ts` `register`)
  if (!shellHere()) await navigator.serviceWorker.register("/sw.js");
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

/** `live`: the sessione goes on; false as soon as it is being finished or deleted. */
export function usePausaPush(live: boolean, phase: Phase): void {
  const sub = useRef<PushSubscription | null>(null);
  const endRef = useRef<number | null>(null);
  // subscribe at his first tap in a live sessione (a permission prompt needs a gesture)
  useEffect(() => {
    if (!live) return;
    const gym = location.pathname; // on leaving, the address is already the new page's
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
    const seen = () => keep(endRef.current);
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("pointerdown", ask);
      document.removeEventListener("visibilitychange", seen);
      // left with the pausa running: the gym is off screen, the push rings (W-132)
      const end = endRef.current;
      keep(end !== null && end > Date.now() ? end : null, gym, false);
    };
  }, [live]);
  const endAt =
    live && phase.kind === "rest" && phase.from != null && phase.seconds != null
      ? phase.from + phase.seconds * 1000
      : null;
  useEffect(() => {
    endRef.current = endAt;
    keep(endAt);
    const s = sub.current;
    if (endAt === null || !s) return;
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
  }, [endAt]);
}
