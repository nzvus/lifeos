/**
 * A number slid between two ends, with the stretch it may take drawn under it (a criterion's
 * weight): its name and its share over it, what explains it below.
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export function Slider({
  id,
  name,
  of,
  word,
  fixed,
  shown,
  value,
  from,
  to,
  said,
  asked = false,
  onValue,
  children,
}: {
  /** The place a link leads to (`#c-variety`). */
  id: string;
  /** What its form sends it as. */
  name: string;
  of: GlyphOf;
  word: string;
  /** One of its ends does not move: said to a screen reader. */
  fixed?: string | undefined;
  /** Its value as read («23 %»). */
  shown: string;
  value: number | undefined;
  /** The stretch it may take, out of 100. */
  from: number;
  to: number;
  said: string;
  /** The address asked for this one. */
  asked?: boolean;
  onValue: (value: number) => void;
  children?: ReactNode;
}) {
  return (
    <div id={id} className={"k-field k-stack g1 k-crit" + (asked ? " lit" : "")}>
      <div className="k-line between">
        <label className="k-label k-line g1" htmlFor={"w-" + name}>
          <Glyph of={of} size="s" />
          {word}
          {fixed && (
            <span role="img" aria-label={fixed}>
              <Glyph of={{ ui: "lock" }} size="xs" />
            </span>
          )}
        </label>
        <span className="k-num d4">{shown}</span>
      </div>
      <div className="k-range">
        <span className="ok" style={{ left: from + "%", width: to - from + "%" }} />
        <input
          id={"w-" + name}
          name={name}
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          aria-label={said}
          onChange={(e) => onValue(Math.min(to, Math.max(from, Number(e.target.value))))}
        />
      </div>
      {children}
    </div>
  );
}
