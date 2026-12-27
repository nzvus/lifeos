/**
 * What stands along the day's rail (VIS-60): its `head` (the filters, and how it is read), an
 * `entry`, the `clock` opened under one, the time it is `now`, the things with no hour
 * (`untimed`), and a `spot` a link leads to that draws nothing.
 */
import type { ReactNode } from "react";

export function OnRail({
  as,
  label,
  id,
  wide = false,
  band = false,
  children,
}: {
  as: "head" | "entry" | "clock" | "now" | "untimed" | "spot";
  /** `now`: the time; `untimed`: its name, shown. */
  label?: string;
  id?: string;
  /** The rail shows its hours. */
  wide?: boolean;
  /** Pictures only (W-283 (4)): its name on a band, as the day's parts. */
  band?: boolean;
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
      return (
        <div className="k-now" aria-label={"Adesso, " + label}>
          <span className="t">{label}</span>
          <span className="line" />
        </div>
      );
    case "untimed":
      return (
        <section className="k-stack g3 k-untimed" aria-label={label}>
          {band ? (
            <div className="k-part empty draw-band">
              <span className="nm">{label}</span>
            </div>
          ) : (
            <span className="k-meta">{label}</span>
          )}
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
