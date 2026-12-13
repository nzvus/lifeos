"use client";
/**
 * Preview (PAT-13 «a change shown before it is written», Q-464 (P1); his W-163 (10) «una preview
 * di come apparirebbero tutti i dati cambiati, evidenziandomi quelli che cambierebbero… toccare
 * la tile fa toggle»): a box drawn as a change would leave it, its new variant `planned`. While
 * that variant is the one on, each tile whose value would change (`data-f`, its field) is
 * yellowed; a tap on it keeps his value (`keep`: a thin edge) and a tap again takes the new one.
 * A tile that only follows the others (the score: `drawn`) is yellowed and takes no tap. With
 * another variant on, no tile is marked: the marks are the planned one's. The kit knows no type
 * (PAT-81): the fields and what a tap does come from the caller.
 */
import { useEffect, useRef, type ReactNode } from "react";

export type PreviewMark = "new" | "keep" | "drawn";

export function Preview({
  marks,
  onToggle,
  children,
}: {
  /** By field: how its tile is marked; none, the box is drawn as it is. */
  marks: Record<string, PreviewMark> | null;
  /** A tap on a `new` or `keep` tile. */
  onToggle: (field: string) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const paint = () => {
      const on =
        !!marks && !!root.querySelector('.k-variant.planned[aria-pressed="true"]');
      for (const e of root.querySelectorAll<HTMLElement>("[data-f]")) {
        const m = on ? marks[e.dataset["f"]!] : undefined;
        if (m && e.dataset["pv"] !== m) e.dataset["pv"] = m;
        else if (!m && e.dataset["pv"]) delete e.dataset["pv"];
      }
    };
    paint();
    // a tile drawn again (another variant picked, a tab, the box read again) is marked again
    const watch = new MutationObserver(paint);
    watch.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-pressed"],
    });
    return () => watch.disconnect();
  }, [marks]);
  return (
    <div
      ref={ref}
      className="k-preview"
      onClickCapture={(e) => {
        const t = (e.target as Element).closest<HTMLElement>("[data-pv]");
        const f = t?.dataset["f"];
        if (!f || t.dataset["pv"] === "drawn") return;
        // the tap keeps or takes the value; it does not also pick the measure under it
        e.stopPropagation();
        e.preventDefault();
        onToggle(f);
      }}
    >
      {children}
    </div>
  );
}
