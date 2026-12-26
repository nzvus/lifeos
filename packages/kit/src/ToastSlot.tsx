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

/**
 * Keeps the toast off every bar to pull while it is there: the page may scroll, a bar open. Read
 * once a frame at most, and only then moved: on a page at rest the toast is at rest, and under a
 * finger pressed on it («Annulla») it stays till that finger lifts or scrolls the page.
 */
function keepOff(holder: HTMLElement) {
  let frame = 0;
  let pressed = false;
  const place = () => {
    frame = 0;
    const bar = holder.firstElementChild;
    // one put away (`.k-toasts`) has no place
    if (!bar?.clientHeight || pressed) return;
    const up = parseFloat(holder.style.getPropertyValue("--up")) || 0;
    const { top, bottom } = bar.getBoundingClientRect();
    const pieces = [...document.querySelectorAll("[data-own-swipe]")].map((p) =>
      p.getBoundingClientRect(),
    );
    const next = liftOver({ top: top + up, bottom: bottom + up }, pieces, GAP);
    if (Math.abs(next - up) >= 0.5) holder.style.setProperty("--up", next + "px");
  };
  const soon = () => {
    frame ||= requestAnimationFrame(place);
  };
  const press = () => {
    pressed = true;
  };
  const lift = () => {
    if (!pressed) return;
    pressed = false;
    soon();
  };
  place();
  const resized = new ResizeObserver(soon);
  resized.observe(document.body);
  resized.observe(holder);
  const off = new AbortController();
  const { signal } = off;
  window.addEventListener("scroll", soon, { capture: true, passive: true, signal });
  window.addEventListener("resize", soon, { signal });
  holder.addEventListener("pointerdown", press, { signal });
  window.addEventListener("pointerup", lift, { capture: true, signal });
  window.addEventListener("pointercancel", lift, { capture: true, signal });
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    off.abort();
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
