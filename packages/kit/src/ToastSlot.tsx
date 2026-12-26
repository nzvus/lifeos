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
import { liftOver } from "./toast";

/** px between a toast and the bar it rose over. */
const GAP = 8;

/** Keeps the toast off every bar to pull while it is there: the page may scroll, a bar open. */
function keepOff(holder: HTMLElement) {
  const place = () => {
    const bar = holder.firstElementChild;
    if (!bar) return;
    const up = parseFloat(holder.style.getPropertyValue("--up")) || 0;
    const { top, bottom } = bar.getBoundingClientRect();
    const pieces = [...document.querySelectorAll("[data-own-swipe]")].map((p) =>
      p.getBoundingClientRect(),
    );
    const next = liftOver({ top: top + up, bottom: bottom + up }, pieces, GAP);
    if (next !== up) holder.style.setProperty("--up", next + "px");
  };
  place();
  const resized = new ResizeObserver(place);
  resized.observe(document.body);
  resized.observe(holder);
  window.addEventListener("scroll", place, { capture: true, passive: true });
  window.addEventListener("resize", place);
  return () => {
    resized.disconnect();
    window.removeEventListener("scroll", place, { capture: true });
    window.removeEventListener("resize", place);
  };
}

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
    slot.append(holder);
    return () => holder.remove();
  }, [holder, inline, stamp]);
  useLayoutEffect(() => {
    if (holder && mounted && !inline) return keepOff(holder);
  }, [holder, inline, mounted, stamp]);
  if (inline) return <>{children}</>;
  if (!mounted || !holder) return null;
  return createPortal(children, holder);
}
