"use client";
/**
 * FestaTile (W-152, his 6 Dec «una piccola animazione di festa o coriandoli quando si chiude la
 * giornata»; Q-488 (f), his 12 Dec «ti avevo detto tutte»): the words tile of a thing done whole.
 * At rest it is lit — herb on its ground, a tick, the moon risen with three stars. With `go` (the
 * tap that did it, once) the ground fills from the left, the tick is drawn, the sun sets and the
 * moon rises, and coriandoli in the day's colours burst from it over the page; the band's score
 * swells (kit.css `:has`). The pieces are drawn in the body (memory page-overlay-portal), take no
 * tap and go after 1,6 s. Under «riduci movimento» nothing moves: the rest state alone (VIS-90).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

const COLOURS = [
  "--macro-protein",
  "--macro-carbs",
  "--macro-fat",
  "--macro-fiber",
  "--moment-breakfast",
  "--moment-lunch",
  "--moment-snack",
  "--moment-dinner",
];
const PIECES = 40;
const LAST_MS = 1600;

/** Pure: the pieces' flights from a box, the same every time (a seeded draw). */
export function holidayPieces(box: {
  left: number;
  top: number;
  width: number;
  height: number;
}) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: PIECES }, (_, i) => {
    const w = 5 + rnd() * 4;
    return {
      left: box.left + box.width * (0.15 + rnd() * 0.7),
      top: box.top + box.height / 2,
      width: w,
      height: w * (1.2 + rnd()),
      colour: COLOURS[i % COLOURS.length]!,
      x: (rnd() - 0.5) * 300,
      y: -(120 + rnd() * 300),
      fall: 160 + rnd() * 160,
      turn: (rnd() - 0.5) * 900,
      delay: rnd() * 80,
    };
  });
}

export function HolidayTile({
  go = false,
  children,
}: {
  go?: boolean;
  children: ReactNode;
}) {
  const tile = useRef<HTMLSpanElement>(null);
  const [pieces, setPieces] = useState<ReturnType<typeof holidayPieces> | null>(null);
  useEffect(() => {
    if (!go || !tile.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPieces(holidayPieces(tile.current.getBoundingClientRect()));
    const t = window.setTimeout(() => setPieces(null), LAST_MS);
    return () => window.clearTimeout(t);
  }, [go]);
  return (
    <span ref={tile} className={"k-infotile k-festa" + (go ? " go" : "")}>
      {children}
      <span className="k-festa-marks" aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <path d="M3 8.5l3.2 3.2L13 5" />
        </svg>
        <i className="sun" />
        <i className="moon" />
        <i className="star s1" />
        <i className="star s2" />
        <i className="star s3" />
      </span>
      {pieces &&
        createPortal(
          <div className="k-festa-sky" aria-hidden="true">
            {pieces.map((p, i) => (
              <i
                key={i}
                style={
                  {
                    left: p.left,
                    top: p.top,
                    width: p.width,
                    height: p.height,
                    background: `var(${p.colour})`,
                    animationDelay: Math.round(p.delay) + "ms",
                    "--x": p.x.toFixed(0) + "px",
                    "--y": p.y.toFixed(0) + "px",
                    "--f": p.fall.toFixed(0) + "px",
                    "--r": p.turn.toFixed(0) + "deg",
                  } as CSSProperties
                }
              />
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
