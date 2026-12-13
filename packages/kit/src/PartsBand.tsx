"use client";
/**
 * A whole's band at the top of the page (his 21 Nov, §146, §150): once its own card has scrolled
 * above the screen, one row stays at the top (Q-481 (a), 12 Dec, over Q-257's two bars; W-142
 * «va modificata completamente»): the card's score, then its eaten bar with the balance at its
 * end, the meal whose box is nearest the top under it lit (the boxes say their key with
 * `data-part`). On the app's ground, as the card (W-99). It is there at once, nothing moves (his
 * 2 Dec «togliamo le animazioni»). A tap goes back to the card. It takes no room in the page: a
 * sticky line of no height holds it (the backdrop's way). The kit knows no type (PAT-81).
 */
import { useEffect, useState } from "react";
import { EnergyBars } from "./EnergyBars";
import type { EnergyData } from "./energy";
import { NumberTile } from "./Score";

/** The band's height under which a part counts as «at the top» (px: one row, 28 + 12). */
const BAND = 41;

export function PartsBand({
  energy,
  anchor,
  label,
  startShown = false,
  voto: score = null,
}: {
  /** The card's eaten bar's data (`EnergyBars`). */
  energy: EnergyData;
  /** The whole's score, 0–100: its number first in the row; none without one. */
  voto?: number | null;
  /** The id of the whole's own card: the band shows once it is above the screen. */
  anchor: string;
  /** What the band is, for a screen reader («Il giorno»). */
  label: string;
  /** Shown from the start (the gallery's photo), before any scroll. */
  startShown?: boolean;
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
        className={"k-band" + (shown ? " on" : "")}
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
          {score !== null && <NumberTile value={score} />}
          <EnergyBars d={energy} lit={lit} eatenOnly />
        </button>
      </div>
    </div>
  );
}
