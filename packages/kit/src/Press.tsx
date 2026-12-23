/**
 * What is tapped: a key, by how much it counts, and a row of choices. A key with an
 * address is a link, one that sends is its form's, the others do. On the server only an address
 * or a send.
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

/**
 * `main`: the page's one; `side`: beside it, or alone in a form; `do`, `act`: in a row its keys
 * fill, the first the one advised; `danger`: takes something away; `quiet`: inside words;
 * `go`: leads elsewhere; `whole`: a whole box is the key; `chip`: turns a view; `scan`: the
 * code reader's, at a list's head.
 */
export type KeyRank =
  "main" | "side" | "do" | "act" | "danger" | "quiet" | "go" | "whole" | "chip" | "scan";

const RANK: Record<KeyRank, string> = {
  main: "k-btn primary",
  side: "k-btn secondary",
  do: "k-btn act do",
  act: "k-btn act",
  danger: "k-btn act danger",
  quiet: "k-btn link",
  go: "k-link",
  whole: "k-pick",
  chip: "k-chip",
  scan: "k-chip k-hchip k-bartile",
};

export function Key({
  rank = "side",
  href,
  sends,
  does,
  onPress,
  onFile,
  label,
  on,
  busy,
  off,
  wide = false,
  children,
}: {
  rank?: KeyRank;
  href?: string;
  /** It sends its form; an action of its own instead of the form's. */
  sends?: true | ((data: FormData) => void | Promise<void>);
  /** What it does on the server, with no form around it: it is one of its own. */
  does?: (data: FormData) => void | Promise<void>;
  onPress?: () => void;
  /** It asks for a photo. */
  onFile?: (file: File | undefined) => void;
  /** Its name for a screen reader, when its words do not say it alone. */
  label?: string;
  /** On or off, for a key that stays so. */
  on?: boolean;
  busy?: boolean;
  off?: boolean;
  /** It takes the width its neighbours leave. */
  wide?: boolean;
  children: ReactNode;
}) {
  const cls = RANK[rank] + (wide ? " k-grow" : "");
  if (href !== undefined)
    return (
      <a className={cls} href={href} aria-label={label}>
        {children}
      </a>
    );
  if (onFile)
    return (
      <label className={cls} aria-busy={busy}>
        {children}
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>
    );
  const key = (
    <button
      type={sends || does ? "submit" : "button"}
      className={cls}
      aria-label={label}
      aria-pressed={on}
      aria-busy={busy}
      disabled={off}
      {...(typeof sends === "function" ? { formAction: sends } : {})}
      {...(onPress ? { onClick: onPress } : {})}
    >
      {children}
    </button>
  );
  return does ? <form action={does}>{key}</form> : key;
}

export type Option = {
  key: string;
  label: string;
  /** Said by its drawing: the word goes to the screen reader. */
  of?: GlyphOf;
  /** How many it would show. */
  count?: number;
  /** None: a key of the row that is no choice («Azzera»). */
  on?: boolean;
  href?: string;
};

/**
 * One or some of a few. `page`: the page's own lists; `row`: more than fit, sideways; `filter`:
 * what a list shows; `tabs`: the ways to do one thing. A choice with an address is a page's.
 */
export function Choices({
  look = "filter",
  label,
  options,
  onPick,
}: {
  look?: "page" | "row" | "filter" | "tabs";
  label?: string;
  options: readonly Option[];
  onPick?: (key: string) => void;
}) {
  const row = look === "row";
  const keys = options.map((o) =>
    o.href !== undefined ? (
      <a
        key={o.key}
        className={"k-chip" + (o.on && !row ? " on" : "")}
        href={o.href}
        aria-current={o.on ? "page" : undefined}
        style={
          row && o.on ? { background: "var(--ink)", color: "var(--sheet)" } : undefined
        }
      >
        {o.label}
      </a>
    ) : (
      <button
        key={o.key}
        type="button"
        className={look === "tabs" ? "k-tab" : "k-chip"}
        {...(look === "tabs" ? { "aria-selected": o.on } : { "aria-pressed": o.on })}
        aria-label={o.of ? o.label + ", " + o.count : undefined}
        onClick={() => onPick?.(o.key)}
      >
        {o.of ? <Glyph of={o.of} size="s" /> : o.label}
        {o.count !== undefined && <span className="k-meta">{o.count}</span>}
      </button>
    ),
  );
  if (look === "page")
    return (
      <nav className="k-block" aria-label={label}>
        <div className="k-chips">{keys}</div>
      </nav>
    );
  const cls = { row: "k-hrow", filter: "k-chips", tabs: "k-tabs" }[look];
  return label ? (
    <nav className={cls} aria-label={label}>
      {keys}
    </nav>
  ) : (
    <div className={cls}>{keys}</div>
  );
}
