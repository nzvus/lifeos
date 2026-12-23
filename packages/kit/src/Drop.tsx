/** A key of the page's head that opens a few more under it, over the page («Giornata ▾»). */
import type { ReactNode } from "react";

export function Drop({
  word,
  label,
  open,
  onOpen,
  children,
}: {
  word: string;
  label: string;
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <span style={{ position: "relative", zIndex: 20 }}>
      <button
        type="button"
        className="k-back k-act-link"
        style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}
        aria-expanded={open}
        aria-label={label}
        onClick={onOpen}
      >
        {word}
      </button>
      {open && (
        <div
          className="k-panel k-stack g2"
          style={{
            position: "absolute",
            // Its right edge on the page's gutter: past the gear beside the button.
            right: -48,
            top: "calc(100% + 4px)",
            zIndex: 20,
            boxShadow: "0 8px 24px rgb(0 0 0 / 0.12)",
            width: "min(20rem, calc(100vw - 32px))",
          }}
        >
          {children}
        </div>
      )}
    </span>
  );
}
