"use client";
/**
 * The parts of the day on Today's timeline (ledger UI-77, decided 30 Oct): a
 * full-width band of that part's sky that cuts the rail — the sun at its
 * height on the day's arc, the moon at night, rising once on load — and the
 * band that closes the day. `EmptyTime` is a stretch that can be filled, passed
 * with nothing or still to come: a faint line in the rail's place and a thin «+».
 */
import { useState, type CSSProperties } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useGrown } from "./grown";
import { r2 } from "./numbers";
import { SaidTile } from "./SaidTile";

export type DayPartName = "Mattina" | "Pomeriggio" | "Sera" | "Notte";

/** Each part's sky (two colour tokens) and the sun's place on the arc (null: the moon). */
const SKY: Record<DayPartName | "Fine giornata", [string, string, number | null]> = {
  Mattina: ["--macro-carbs", "--moment-breakfast", 0.2],
  // one band from lunch to dinner (his 16 Nov, «Mezzogiorno meglio chiamarlo pomeriggio»)
  Pomeriggio: ["--macro-fat", "--warn", 0.6],
  Sera: ["--warn", "--moment-dinner", 0.96],
  Notte: ["--moment-dinner", "--moment-dinner", null],
  "Fine giornata": ["--moment-dinner", "--hairline", null],
};

const PART = { morning: "Mattina", afternoon: "Pomeriggio", evening: "Sera" } as const;

/** A part's sky, small, on a key that picks it («Ripeti», PL-44): the same sun on the same arc. */
export function PartSun({ part }: { part: keyof typeof PART }) {
  const x = SKY[PART[part]][2]!;
  return (
    <svg className={"k-partsun " + part} viewBox="0 0 36 21" aria-hidden="true">
      <path className="arc" d="M4 18 A14 13 0 0 1 32 18" />
      {part === "evening" ? (
        // half under the horizon
        <path className="sun" d="M22 17.5 A5 5 0 0 1 32 17.5 Z" />
      ) : (
        <circle
          className="sun"
          cx={r2(4 + 28 * x)}
          cy={r2(18 - 13 * Math.sin(Math.PI * x))}
          r="4"
        />
      )}
      <line className="hz" x1="1" x2="35" y1="18" y2="18" />
    </svg>
  );
}

/** The four icons a shut part has room for; one is a planned's where there is any. */
export function drawnIcons<T extends { planned?: boolean }>(icons: readonly T[]): T[] {
  const first = icons.slice(0, 4);
  const planned = icons.find((g) => g.planned);
  return planned && !first.includes(planned) ? [...first.slice(0, 3), planned] : first;
}

export function DayPart({
  name,
  label,
  when,
  empty = false,
  open,
  onToggle,
  summary,
  icons = [],
}: {
  name: DayPartName | "Fine giornata";
  /** Parts merged into one band: «Mattina – Pomeriggio»; the sky is the first's. */
  label?: string;
  /** «dalle 12:00», «alle 04:00». */
  when: string;
  /** A part already passed with nothing in it says so. */
  empty?: boolean;
  /**
   * A part that closes («Oggi a livelli» step 4): the band is a button; closed it says
   * `summary` («3 voci · 1.016 kcal») and the entries's `icons` in place of its hour.
   */
  open?: boolean;
  onToggle?: () => void;
  summary?: string;
  /** The planned among them hatched; their number is said once the part opens (PAT-115). */
  icons?: (GlyphOf & { planned?: boolean })[];
}) {
  const [a, b, f] = SKY[name];
  const at = (x: number) => ({
    x: r2(10 + 100 * x),
    y: r2(40 - 30 * Math.sin(Math.PI * x)),
  });
  const s = f === null ? null : at(f);
  const end = name === "Fine giornata";
  const shut = onToggle !== undefined && !open;
  const Tag = onToggle ? "button" : "div";
  // the planned it was tapped with: open it draws no icon, and says them (PAT-115)
  const [told, tell] = useState<{ planned: number; of: number } | null>(null);
  const planned = icons.filter((g) => g.planned).length;
  const band = (
    <Tag
      className={
        "k-part" +
        (empty ? " empty" : "") +
        (end ? " end" : "") +
        (onToggle ? " toggle" : "")
      }
      {...(onToggle
        ? {
            type: "button" as const,
            onClick: () => {
              tell(shut && planned ? { planned, of: icons.length } : null);
              onToggle();
            },
            "aria-expanded": !shut,
            "aria-label":
              (label ?? name) +
              (shut && summary ? ", " + summary : when ? ", " + when : "") +
              (shut ? ": tocca per aprire" : ": tocca per chiudere"),
          }
        : {
            role: "separator",
            "aria-label":
              (label ?? name) + (when ? ", " + when : "") + (empty ? ", niente" : ""),
          })}
      style={
        {
          "--sky-a": `var(${a})`,
          "--sky-b": `var(${b})`,
        } as CSSProperties
      }
    >
      <span className="nm">{label ?? name}</span>
      <span className="t">
        {shut && summary
          ? said(summary)
          : empty
            ? when
              ? "niente · " + when
              : "niente"
            : when}
      </span>
      {shut && icons.length > 0 && (
        <span className="ics" aria-hidden="true">
          {drawnIcons(icons).map(({ planned, ...g }, i) =>
            planned ? (
              <span key={i} className="planned">
                <Glyph of={g} size="xs" />
              </span>
            ) : (
              <Glyph key={i} of={g} size="xs" />
            ),
          )}
        </span>
      )}
      <svg viewBox="0 0 120 44" aria-hidden="true">
        <path className="arc" d="M10 40 A50 30 0 0 1 110 40" />
        <line className="hz" x1="0" x2="120" y1="40" y2="40" />
        {s ? (
          <g className="body">
            <circle className="sun" cx={s.x} cy={s.y} r="6" />
            {[0, 60, 120, 180, 240, 300].map((d) => (
              <line
                key={d}
                className="ray"
                x1={r2(s.x + 8 * Math.cos((d * Math.PI) / 180))}
                y1={r2(s.y + 8 * Math.sin((d * Math.PI) / 180))}
                x2={r2(s.x + 10.5 * Math.cos((d * Math.PI) / 180))}
                y2={r2(s.y + 10.5 * Math.sin((d * Math.PI) / 180))}
              />
            ))}
          </g>
        ) : (
          <g className="body">
            <path
              className="moon"
              d={
                end
                  ? "M100 26a7 7 0 1 0 6 10a5.5 5.5 0 0 1 -6 -10z"
                  : "M60 8a8 8 0 1 0 7 12a6.5 6.5 0 0 1 -7 -12z"
              }
            />
            {!end &&
              [
                [30, 14],
                [86, 10],
                [96, 24],
              ].map(([x, y]) => (
                <circle key={x} className="star" cx={x} cy={y} r="1.2" />
              ))}
          </g>
        )}
      </svg>
    </Tag>
  );
  return (
    <>
      {band}
      {told && !shut && <SaidTile of={{ sign: "part", ...told }} />}
    </>
  );
}

/** «2 voci · 1.677 kcal»: on a narrow phone the count gives way to the kcal (kit.css). */
function said(summary: string) {
  const at = summary.indexOf(" · ");
  if (at < 0) return summary;
  return (
    <>
      <span className="cnt">{summary.slice(0, at + 3)}</span>
      {summary.slice(at + 3)}
    </>
  );
}

export function EmptyTime({
  label,
  onOpen,
  open = false,
  what,
}: {
  /** What a tap fills, said aloud: «2 h 08 senza niente», «Più tardi oggi, 16:00». */
  label: string;
  /** The add opened in place, under it (Q-58 (a)). */
  onOpen: () => void;
  open?: boolean;
  /** «+ Pranzo», «+ aggiungi». */
  what: string;
}) {
  const word = what.replace(/^\+ /, "");
  const add = word[0]!.toUpperCase() + word.slice(1);
  // the empty hours say themselves (PAT-115); the key beside them adds, as ever
  const grown = useGrown();
  const { inside } = grown;
  const on = grown.key !== null && !!inside;
  const gap = (
    <div className="k-gap">
      <button
        type="button"
        className={"k-gapsay" + (on ? " k-grown" : "")}
        aria-label={label}
        aria-expanded={on}
        {...grown.tile("empty")}
        onClick={() => grown.toggle("empty")}
      >
        <span className="bar" />
      </button>
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        aria-label={word + ": " + label}
      >
        <Glyph of={{ ui: "add" }} size="xs" decorative />
        {add}
      </button>
    </div>
  );
  return (
    <div>
      {gap}
      {on && (
        <inside.SignPart
          grown={grown}
          said={inside.rowSaid({ sign: "empty", label, add })}
        />
      )}
    </div>
  );
}
