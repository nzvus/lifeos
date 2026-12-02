"use client";
/**
 * A whole's band at the top of the page (his 21 Nov, §146, §150): once its own card has scrolled
 * above the screen, the card's two energy bars — eaten with its balance, and consumo — stay at the
 * top (his 2 Dec, Q-257: «metti solo le due barre… e togli il resto»), the pasto whose box is
 * nearest the top under it lit in the eaten bar (the boxes say their key with `data-part`). It is
 * there at once, nothing moves (his 2 Dec «togliamo le animazioni»). A tap goes back to the card.
 * It takes no room in the page: a sticky line of no height holds it (the backdrop's way). With
 * `sky` the card's sky is behind it, so it reads as the same piece (his §267 (c)). The kit knows
 * no type (PAT-81).
 */
import { useEffect, useState, type CSSProperties } from "react";
import { EnergyBars } from "./EnergyBars";
import type { EnergyData } from "./energy";

/** The band's height under which a part counts as «at the top» (px: the two bars, 52 + 16). */
const BAND = 68;

export function PartsBand({
  energy,
  anchor,
  label,
  startShown = false,
  sky,
}: {
  /** The card's two bars' data (`EnergyBars`). */
  energy: EnergyData;
  /** The id of the whole's own card: the band shows once it is above the screen. */
  anchor: string;
  /** What the band is, for a screen reader («Il giorno»). */
  label: string;
  /** Shown from the start (the gallery's photo), before any scroll. */
  startShown?: boolean;
  /** The card's sky (`skyStyle`), so the band reads as the same piece. */
  sky?: CSSProperties;
}) {
  const [shown, setShown] = useState(startShown);
  const [lit, setLit] = useState<string | null>(null);
  useEffect(() => {
    const card = document.getElementById(anchor);
    const pick = () => {
      if (card) setShown(card.getBoundingClientRect().bottom < 0);
      else if (!startShown) setShown(false);
      let best: string | null = null;
      let top = Infinity;
      for (const el of document.querySelectorAll<HTMLElement>("[data-part]")) {
        const r = el.getBoundingClientRect();
        if (r.bottom > BAND && r.top < top) {
          top = r.top;
          best = el.dataset["part"] ?? null;
        }
      }
      setLit(best);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [anchor, startShown]);
  const back = () =>
    document
      .getElementById(anchor)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="k-bandline">
      <div
        className={"k-band" + (shown ? " on" : "") + (sky ? " sky" : "")}
        style={sky}
        role="region"
        aria-label={label}
        aria-hidden={!shown}
        {...(shown ? {} : { inert: true })}
      >
        <button
          type="button"
          className="k-band-in"
          onClick={back}
          aria-label={label + ": torna alla scheda"}
        >
          <EnergyBars d={energy} lit={lit} />
        </button>
      </div>
    </div>
  );
}
