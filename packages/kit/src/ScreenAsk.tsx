/**
 * The frame of what is asked at the screen's foot: the ground is a way back, a title, words, keys.
 * `Sheet` gives it Esc, a portal and a way out; alone, it is what a running screen asks before it
 * ends («Finire l'allenamento?»), drawn where it stands.
 */
import type { ReactNode } from "react";

export function ScreenAsk({
  title,
  label = title,
  meta,
  back,
  onBack,
  modal,
  leaving = false,
  foot,
  children,
}: {
  title: string;
  /** Its name for a screen reader, when it is not the title. */
  label?: string;
  meta?: string;
  /** What the ground says it does. */
  back: string;
  onBack: () => void;
  /** Nothing behind it is reached (`Sheet`). */
  modal?: true;
  /** Its way out plays (VIS-90). */
  leaving?: boolean;
  foot?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={"k-sheet-wrap k-screen" + (leaving ? " is-leaving" : "")}>
      <button type="button" className="k-dim" aria-label={back} onClick={onBack} />
      <section className="k-sheet" role="dialog" aria-modal={modal} aria-label={label}>
        <span className="handle" />
        <div className="k-sh">
          <h2>{title}</h2>
          {meta && <span className="k-meta">{meta}</span>}
        </div>
        {children && <div className="k-sbody">{children}</div>}
        {foot && <div className="foot">{foot}</div>}
      </section>
    </div>
  );
}
