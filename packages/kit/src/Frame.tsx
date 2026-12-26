/**
 * What a page is made of (PRD-18): a page, its sections, and things held
 * together in one. A page or a feature names the job; the class, the gap and the ground are
 * written here alone. They run on the server too.
 */
import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { SavedForm } from "./SavedForm";

/** What saving or asking sends: the action's own form, or a plain address asked with GET. */
export type Send = ((data: FormData) => void | Promise<void>) | { get: string };

const formOf = (send: Send) =>
  typeof send === "function"
    ? { action: send }
    : { action: send.get, method: "get" as const };

export function Page({
  still = false,
  running,
  send,
  children,
}: {
  /** A page that opens nothing over itself: made to write one thing, or only to read. */
  still?: boolean;
  /** The whole screen while a thing goes on: its family («train»). */
  running?: string;
  /** The page is one form: its fields, then its foot. */
  send?: Send;
  children: ReactNode;
}) {
  if (send)
    return (
      <form {...formOf(send)} className="k-page">
        {children}
      </form>
    );
  return (
    <main
      className={
        "k-page" + (running ? " k-liverun fam-" + running : still ? "" : " has-bd")
      }
    >
      {children}
    </main>
  );
}

/** What a section or a group holds: how far apart its things stand. */
export type Holds = "words" | "rows" | "things" | "fields";
const APART: Record<Holds, string> = {
  words: " g1",
  rows: " g2",
  things: " g3",
  fields: " g4",
};

export function Section({
  label,
  title,
  of,
  aside,
  holds = "things",
  ground = "own",
  first = false,
  id,
  children,
}: {
  /** Its name for a screen reader; without one, its title's words. */
  label?: string;
  title?: ReactNode;
  /** Its title's drawing. */
  of?: GlyphOf;
  /** Beside the title, quieter: «dal 3 al 16 dic». */
  aside?: ReactNode;
  holds?: Holds;
  /** `none`: on the page itself; `live`: the running screen's, taking what the foot leaves. */
  ground?: "own" | "none" | "live";
  /** Nothing over it on the page. */
  first?: boolean;
  id?: string;
  children?: ReactNode;
}) {
  const named = label ?? (typeof title === "string" ? title : undefined);
  const apart = holds === "words" ? "" : APART[holds];
  const cls =
    ground === "live"
      ? "k-liveground"
      : (ground === "none" ? "k-block" : "k-section") + apart + (first ? " k-top" : "");
  const inside = (
    <>
      {title !== undefined && (
        <h2>
          {of && (
            <span className="k-hicon">
              <Glyph of={of} size="m" />
            </span>
          )}
          {title}
          {aside !== undefined && (
            <>
              {" "}
              <span className="k-meta">{aside}</span>
            </>
          )}
        </h2>
      )}
      {children}
    </>
  );
  return named ? (
    <section className={cls} aria-label={named} id={id}>
      {inside}
    </section>
  ) : (
    <div className={cls} id={id}>
      {inside}
    </div>
  );
}

/**
 * Things held together. `down`: one under the other; `line`: side by side; `ends`: the first and
 * the last at the two ends; `wrap`: side by side, on more lines when they must; `keys`: a row its
 * keys fill; `foot`: the keys at a page's foot; `grid`: many short fields; `tiles`: what an open
 * box says; `panel`: one of a list being written; `window`: a search with its own scroll; `live`:
 * the same in the running screen; `fold`: shut under its title.
 */
export type Flow =
  | "down"
  | "line"
  | "ends"
  | "wrap"
  | "keys"
  | "foot"
  | "grid"
  | "tiles"
  | "panel"
  | "window"
  | "live"
  | "fold";
const FLOW: Record<Flow, (apart: string) => string> = {
  down: (g) => "k-stack" + g,
  line: (g) => "k-line" + g,
  ends: () => "k-line between",
  wrap: (g) => "k-line" + g + " wrap",
  keys: () => "k-fillrow",
  foot: () => "k-pagefoot",
  grid: () => "k-grid",
  tiles: () => "k-zones",
  panel: () => "k-panel k-stack g2",
  window: () => "k-findwin",
  live: () => "k-liveadd",
  fold: () => "k-fold",
};

export function Group({
  flow = "down",
  holds = "rows",
  label,
  send,
  children,
}: {
  flow?: Flow;
  holds?: Holds;
  /** Its name; a fold's is shown, the line that opens it. */
  label?: ReactNode;
  /** The group is a form of its own. */
  send?: Send;
  children: ReactNode;
}) {
  const cls = FLOW[flow](APART[holds]);
  if (typeof send === "function")
    return (
      <SavedForm send={send} className={cls}>
        {children}
      </SavedForm>
    );
  if (send)
    return (
      <form {...formOf(send)} className={cls}>
        {children}
      </form>
    );
  if (flow === "fold")
    return (
      <details className={cls} open>
        <summary>{label}</summary>
        {children}
      </details>
    );
  return (
    <div className={cls} aria-label={typeof label === "string" ? label : undefined}>
      {children}
    </div>
  );
}
