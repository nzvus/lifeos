"use client";
/**
 * A toast with keys of the caller's («Annulla», and another way out beside it): the page holds it
 * and takes it away. One that ends by itself is `useToast`'s, drawn by this too.
 * Its keys are plain buttons: every page can say something, and `Key` would go with it to each.
 */
import { ToastSlot } from "./ToastSlot";

export function KeyToast({
  stamp,
  text,
  keys,
  leaving,
}: {
  /** Another one: drawn over the last. */
  stamp: unknown;
  text: string;
  keys: readonly { label: string; onPress: () => void }[];
  leaving?: boolean;
}) {
  return (
    <ToastSlot stamp={stamp}>
      <div className={"k-toastbar" + (leaving ? " is-leaving" : "")}>
        <div className="k-toast" role="status">
          <span>{text}</span>
          {keys.map((k) => (
            <button
              key={k.label}
              type="button"
              className="k-btn link"
              onClick={k.onPress}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
    </ToastSlot>
  );
}
