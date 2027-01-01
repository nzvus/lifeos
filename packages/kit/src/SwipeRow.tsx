"use client";
/**
 * A row a finger moves aside: what the side it uncovers says, and the row over it. The
 * caller reads the finger and says how far; Del, or Backspace on the row itself, takes it away.
 */
import type { PointerEventHandler, ReactNode, RefObject } from "react";
import { onHead } from "./found";
import { useKeepPull } from "./keep-pull";
import { nearOwn, onSlidingRow, type Drag } from "./swipe-axis";

export function SwipeRow({
  ref,
  by,
  under,
  part,
  label,
  onRemove,
  finger,
  children,
}: {
  ref: RefObject<HTMLDivElement | null>;
  /** How far it is moved, px: right of 0 it does, left it takes away. */
  by: number;
  under: { right: string | undefined; left: string };
  /** The part of the day's bars it is, by id. */
  part?: string;
  /** With `onRemove`: its name and how the keyboard takes it away. */
  label?: string;
  /** None: it cannot be taken away. */
  onRemove?: () => void;
  finger: {
    down: PointerEventHandler<HTMLDivElement>;
    move: PointerEventHandler<HTMLDivElement>;
    up: PointerEventHandler<HTMLDivElement>;
    /** Where it landed and its axis once clear, while it is down. */
    drag: RefObject<Drag | null>;
  };
  children: ReactNode;
}) {
  useKeepPull(ref, finger.drag);
  return (
    <div
      ref={ref}
      className={"k-swipe" + (by !== 0 ? " moving" : "")}
      {...(part ? { "data-part": part } : {})}
      tabIndex={0}
      {...(onRemove ? { "aria-label": label, "aria-keyshortcuts": "Delete" } : {})}
      onKeyDown={(e) => {
        if (
          onRemove &&
          // a click leaves the focus on its head: Del is the row's there too (W-258)
          (e.target === e.currentTarget
            ? e.key === "Delete" || e.key === "Backspace"
            : e.key === "Delete" && onHead(e.target))
        )
          onRemove();
      }}
      onPointerDown={(e) => {
        // a row of tiles in it that slides: until the browser took the finger the entry moved too,
        // by a whole hard flick. A mouse slides no row
        if (
          e.pointerType !== "mouse" &&
          onSlidingRow(e.target as Element, e.currentTarget)
        )
          return;
        if (!nearOwn(e.clientX, e.clientY)) finger.down(e);
      }}
      onPointerMove={finger.move}
      onPointerUp={finger.up}
      // a finger taken away (a row in it that slides, the phone's own «back») decided nothing: begun
      // anew and let go at once, it moved by 0, or a hard flick on a row of tiles took the entry out
      onPointerCancel={(e) => {
        finger.down(e);
        finger.up(e);
      }}
    >
      <span className={"under" + (by > 0 ? " act" : "")} aria-hidden="true">
        {by > 0 ? under.right : under.left}
      </span>
      <div className="over" style={{ transform: by ? `translateX(${by}px)` : undefined }}>
        {children}
      </div>
    </div>
  );
}
