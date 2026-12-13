"use client";
/**
 * ToastSlot (PAT-74 «one at a time, above the NavBar»; his W-130 «vanno oltre la pagina»): a
 * toast is drawn on <body>, never inside the page. A page with a backdrop gives each child of its
 * <main> `position: relative` (kit.css `.k-page.has-bd > *`), and a toast there scrolled with the
 * page and past it (measured 13 Dec at 360 × 649: «Noci · aggiunto» at 712, then 1 075 px). Every
 * toast of the page goes in one slot and each new one (`stamp`) moves to its end: only the newest
 * shows (kit.css `.k-toasts`). Like `Sheet`, in place under `SheetInline` (server-markup tests).
 */
import { useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SheetInline, useMounted } from "./Sheet";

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
  if (inline) return <>{children}</>;
  if (!mounted || !holder) return null;
  return createPortal(children, holder);
}
