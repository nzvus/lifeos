/**
 * A row a finger moves aside: what the side it uncovers says, and the row over it. The
 * caller reads the finger and says how far; Del, or Backspace on the row itself, takes it away.
 */
import type { ComponentProps, PointerEventHandler, ReactNode, Ref } from "react";
import { onHead } from "./found";
import { useRowDrag } from "./row-drag";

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
  ref?: Ref<HTMLDivElement>;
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
  };
  children: ReactNode;
}) {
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
      onPointerDown={finger.down}
      onPointerMove={finger.move}
      onPointerUp={finger.up}
      onPointerCancel={finger.up}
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

/**
 * The same, its finger read here: at each move only this frame is drawn again, never the entry
 * in it (376 ms of script and 279 of style for one short slide on the day, 23 Dec).
 */
export function DragRow({
  goes,
  onSlide,
  ...row
}: Omit<ComponentProps<typeof SwipeRow>, "by" | "finger"> & {
  /** The ways it goes: to the right it does, to the left it takes away. */
  goes: { right: boolean; left: boolean };
  /** Let go: how far it was, a part of its width, less than 0 to the left. */
  onSlide: (far: number) => void;
}) {
  const { by, down, move, up } = useRowDrag({
    ...goes,
    onEnd: (dx, width) => onSlide(dx / width),
  });
  return <SwipeRow {...row} by={by} finger={{ down, move, up }} />;
}
