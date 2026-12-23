/**
 * What a running screen asks before it ends («Finire l'allenamento?»): drawn where it stands,
 * the ground a way back that says where to. Not a `Sheet`: no Esc, no portal.
 */
import type { ReactNode } from "react";

export function ScreenAsk({
  title,
  label,
  meta,
  back,
  onBack,
  foot,
  children,
}: {
  title: string;
  /** Its name for a screen reader. */
  label: string;
  meta?: string;
  /** What the ground says it does. */
  back: string;
  onBack: () => void;
  foot: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="k-sheet-wrap k-screen">
      <button type="button" className="k-dim" aria-label={back} onClick={onBack} />
      <section className="k-sheet" role="dialog" aria-label={label}>
        <span className="handle" />
        <div className="k-sh">
          <h2>{title}</h2>
          {meta && <span className="k-meta">{meta}</span>}
        </div>
        <div className="k-sbody">{children}</div>
        <div className="foot">{foot}</div>
      </section>
    </div>
  );
}
