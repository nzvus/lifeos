/**
 * PageHeader (kit.md §3) — top level: the title and the gear to Profile (map D);
 * a sub-page: "‹ parent" naming where it goes, then the title. An optional
 * action on the right: a link, or a control of the page's own (`extra`, the
 * day's model on Today: «Giornata «Rec» ▾»).
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

type Link = { label: string; href: string };

export function PageHeader({
  title,
  context,
  back,
  action,
  extra,
  of,
  settingsHref = "/profilo",
}: {
  title: string;
  context?: string;
  back?: Link;
  action?: Link;
  /** A control on the right, before the gear (a client component of the page). */
  extra?: ReactNode;
  of?: GlyphOf;
  settingsHref?: string;
}) {
  const heading = (
    <h1 className="k-ph-t">
      {of && <Glyph of={of} size="l" />}
      <span>{title}</span>
    </h1>
  );
  return (
    <header className={"k-ph" + (back ? " sub" : "")}>
      <div className="bar">
        {back ? (
          <a className="k-back" href={back.href}>
            <Glyph of={{ ui: "back" }} size="m" />
            {back.label}
          </a>
        ) : (
          heading
        )}
        <span className="k-line g1">
          {extra}
          {action && (
            <a className="k-back k-act-link" href={action.href}>
              {action.label}
            </a>
          )}
          {!back && (
            <a
              className="k-btn icon"
              href={settingsHref}
              aria-label="Profilo e impostazioni"
            >
              <Glyph of={{ ui: "settings" }} size="m" />
            </a>
          )}
        </span>
      </div>
      {back && heading}
      {context && <span className="k-meta">{context}</span>}
    </header>
  );
}
