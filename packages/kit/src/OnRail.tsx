"use client";
/**
 * What stands along the day's rail (VIS-60): its `head` (the filters, and how it is read), an
 * `entry`, the `clock` opened under one, the time it is `now`, the things with no hour
 * (`untimed`), and a `spot` a link leads to that draws nothing. The line of now says itself when it
 * is touched (PAT-115).
 */
import type { ReactNode } from "react";
import { useGrown } from "./grown";

/** The line of now, a key: touched it grows into what stands over it and under it. */
function NowLine({ time }: { time: string }) {
  const grown = useGrown();
  const { inside } = grown;
  const on = grown.key !== null && !!inside;
  return (
    <div>
      <button
        type="button"
        className={"k-now" + (on ? " k-grown" : "")}
        aria-label={"Adesso, " + time}
        aria-expanded={on}
        {...grown.tile("now")}
        onClick={() => grown.toggle("now")}
      >
        <span className="t">{time}</span>
        <span className="line" />
      </button>
      {on && (
        <inside.SignPart grown={grown} said={inside.rowSaid({ sign: "now", time })} />
      )}
    </div>
  );
}

export function OnRail({
  as,
  label,
  id,
  wide = false,
  children,
}: {
  as: "head" | "entry" | "clock" | "now" | "untimed" | "spot";
  /** `now`: the time; `untimed`: its name, shown. */
  label?: string;
  id?: string;
  /** The rail shows its hours. */
  wide?: boolean;
  children?: ReactNode;
}) {
  switch (as) {
    case "head":
      return <div className="k-line g2 k-tlhead">{children}</div>;
    case "entry":
      return <div className="k-stack k-tlrow">{children}</div>;
    case "clock":
      return <div className={"k-railed" + (wide ? " wide" : "")}>{children}</div>;
    case "now":
      return <NowLine time={label ?? ""} />;
    case "untimed":
      return (
        <section className="k-stack g3 k-untimed" aria-label={label}>
          <span className="k-meta">{label}</span>
          {children}
        </section>
      );
    case "spot":
      return (
        <div id={id} className="k-anchor">
          {children}
        </div>
      );
  }
}
