/**
 * Words on a page, by what they are for: `help` explains, `note` is quieter and
 * beside a thing, `text` is read, `number` is a value, `name` heads what is under it, `cap` a
 * day's, `tile` is a fact said in its own tile, `empty` says there is nothing, `refused` why not,
 * `waiting` holds the place of what is still read.
 */
import type { ReactNode } from "react";

export type SayAs =
  | "help"
  | "note"
  | "text"
  | "number"
  | "name"
  | "cap"
  | "tile"
  | "empty"
  | "refused"
  | "waiting";

const CLS: Record<SayAs, string> = {
  help: "k-help",
  note: "k-meta",
  text: "k-body",
  number: "k-num",
  name: "k-label",
  cap: "k-cap",
  tile: "k-infotile",
  empty: "k-empty k-meta",
  refused: "k-kinerr",
  waiting: "k-skel card",
};
/** The ones that are a paragraph of their own, unless said inside a line. */
const ALONE = new Set<SayAs>(["help", "text", "empty", "refused"]);

export function Say({
  as,
  inline = false,
  now,
  list,
  to,
  children,
}: {
  as: SayAs;
  /** Inside a line, or under a value: not a paragraph. */
  inline?: boolean;
  /** It has just come: read out at once (`alert`) or when the reader is free (`status`). */
  now?: "alert" | "status";
  /** The same words for each of a few things. */
  list?: readonly string[];
  /** A `name`: the field it names, by id. */
  to?: string;
  children?: ReactNode;
}) {
  if (as === "waiting") return <div className={CLS[as]} aria-busy="true" />;
  if (list)
    return (
      <ul className={CLS[as]} style={{ margin: 0, paddingLeft: 18 }}>
        {list.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    );
  if (to)
    return (
      <label className={CLS[as]} htmlFor={to}>
        {children}
      </label>
    );
  const Tag = ALONE.has(as) && !inline ? "p" : "span";
  return (
    <Tag className={CLS[as]} role={now}>
      {children}
    </Tag>
  );
}
