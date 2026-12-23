"use client";
/**
 * A toast with keys of the caller's («Annulla», and another way out beside it): the page holds it
 * and takes it away. A toast that ends by itself is `useToast`'s.
 */
import { Key } from "./Press";
import { ToastSlot } from "./ToastSlot";

export function KeyToast({
  stamp,
  text,
  keys,
}: {
  /** Another one: drawn over the last. */
  stamp: unknown;
  text: string;
  keys: readonly { label: string; onPress: () => void }[];
}) {
  return (
    <ToastSlot stamp={stamp}>
      <div className="k-toastbar">
        <div className="k-toast" role="status">
          <span>{text}</span>
          {keys.map((k) => (
            <Key key={k.label} rank="quiet" onPress={k.onPress}>
              {k.label}
            </Key>
          ))}
        </div>
      </div>
    </ToastSlot>
  );
}
