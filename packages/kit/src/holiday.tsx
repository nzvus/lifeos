"use client";
/**
 * A thing done whole, celebrated (W-152, his 6 Dec «una piccola animazione di festa o coriandoli
 * quando si chiude la giornata»; Q-488 (f)): with `go` (the tap that did it, once) coriandoli in the
 * day's colours burst over the page from the piece it is worn by; the piece's `k-festa-go` fills its
 * tile and swells the band's score (kit.css). At rest it leaves nothing, so the piece keeps its own
 * look. Drawn in the body (memory page-overlay-portal), it takes no tap and goes after 1,6 s; under
 * «riduci movimento» nothing moves (VIS-90).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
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

/** The piece's own `ref` (where they fly from) and the sky they fly in, to draw anywhere in it. */
export function useHoliday(go: boolean) {
  const from = useRef<HTMLDivElement>(null);
  const [pieces, setPieces] = useState<ReturnType<typeof holidayPieces> | null>(null);
  useEffect(() => {
    if (!go || !from.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPieces(holidayPieces(from.current.getBoundingClientRect()));
    const t = window.setTimeout(() => setPieces(null), LAST_MS);
    return () => window.clearTimeout(t);
  }, [go]);
  const sky =
    pieces &&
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
    );
  return { from, sky };
}
