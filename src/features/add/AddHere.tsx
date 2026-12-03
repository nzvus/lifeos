"use client";
/**
 * Adding in place (Q-58 (a); PAT-01, PAT-10, PAT-100; his 27 Nov: «odio il tasto + perché
 * richiede troppi caricamenti e troppe pagine. inoltre è brutto… ovviamente sempre tutto in
 * place»). No ⊕ and no sheet: the «+» tile beside the day's date opens the add right under the
 * header — the kit `AddTile` over the things the page brought (`AddThings`, PAT-109, Q-265 (a));
 * a second tap on the tile closes it. An empty time of the rail opens the same (`DayView`).
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { Glyph } from "@lifeos/kit";
import { add as W } from "@/i18n/add";
import { AddThings } from "./AddThings";

/** The «+» tile: a square like the gear beside it; pressed while its panel is open. */
export function AddTile({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="k-btn icon"
      aria-label={open ? W.inPlace.close : W.inPlace.title}
      aria-expanded={open}
      onClick={onToggle}
    >
      <Glyph of={{ ui: open ? "close" : "add" }} size="m" />
    </button>
  );
}

/**
 * The day's head: the tile sits in the title's row, the add right under the header — the kit
 * `AddTile` over the things the page brought (`AddThings`, Q-265 (a)), no read on open.
 */
const Spot = createContext<{ open: boolean; toggle: () => void } | null>(null);

export function AddHead({
  add,
  children,
}: {
  /** The things the page brought, and the pick (Q-265 (a): nothing read on open). */
  add: Omit<Parameters<typeof AddThings>[0], "onClose">;
  /** The header, holding `AddHeadTile` where the tile goes. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Spot.Provider value={{ open, toggle: () => setOpen((o) => !o) }}>
      {children}
      {open && (
        <div className="k-section g2">
          <AddThings {...add} onClose={() => setOpen(false)} />
        </div>
      )}
    </Spot.Provider>
  );
}

export function AddHeadTile() {
  const s = useContext(Spot);
  return s ? <AddTile open={s.open} onToggle={s.toggle} /> : null;
}
