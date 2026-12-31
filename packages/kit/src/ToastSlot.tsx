"use client";
/**
 * ToastSlot (PAT-74 «one at a time, above the NavBar»; his W-130 «vanno oltre la pagina»): a
 * toast is drawn on <body>, never inside the page. A page with a backdrop gives each child of its
 * <main> `position: relative` (kit.css `.k-page.has-bd > *`), and a toast there scrolled with the
 * page and past it (measured 13 Dec at 360 × 649: «Noci · aggiunto» at 712, then 1 075 px). Every
 * toast of the page goes in one slot and each new one (`stamp`) moves to its end: only the newest
 * shows (kit.css `.k-toasts`). Like `Sheet`, in place under `SheetInline` (server-markup tests).
 * Its place is the page's (kit.css `.k-toastbar`); a bar to pull that stands there (`OWN_FINGER`:
 * the day's food, the clock, «Ripeti») is never covered: the toast rises just over it (W-266).
 */
import { useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SheetInline, useMounted } from "./Sheet";

/** `keepOff`, once here; with no network a toast stays in its place, and the next one asks again. */
let keepOff: typeof import("./keep-off").keepOff | undefined;
export const readyToast = () =>
  import("./keep-off").then(
    (m) => void (keepOff = m.keepOff),
    () => {},
  );

export function ToastSlot({ stamp, children }: { stamp: unknown; children: ReactNode }) {
  const inline = useContext(SheetInline);
  const mounted = useMounted();
  const [holder] = useState(() =>
    typeof document === "undefined" ? null : document.createElement("div"),
  );
  useLayoutEffect(() => {
    if (!holder || inline) return;
    let slot = document.querySelector("body > .k-toasts");
    if (!slot) {
      slot = document.createElement("div");
      slot.className = "k-toasts";
      document.body.append(slot);
    }
    // already the newest: left where it stands, for moving it plays its way in again (W-273 (8))
    if (slot.lastElementChild !== holder) slot.append(holder);
  }, [holder, inline, stamp]);
  useLayoutEffect(() => () => holder?.remove(), [holder]);
  useLayoutEffect(() => {
    if (!holder || !mounted || inline) return;
    let gone = false;
    let off: (() => void) | undefined;
    const start = () => {
      if (!gone) off = keepOff?.(holder);
    };
    if (keepOff) start();
    else void readyToast().then(start);
    return () => {
      gone = true;
      off?.();
    };
  }, [holder, inline, mounted, stamp]);
  if (inline) return <>{children}</>;
  if (!mounted || !holder) return null;
  return createPortal(children, holder);
}
