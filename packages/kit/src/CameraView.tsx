/** What the camera sees, in place; a tap focuses there. The caller gives it its stream. */
import type { PointerEventHandler, Ref } from "react";

export function CameraView({
  ref,
  label,
  onFocusAt,
}: {
  ref: Ref<HTMLVideoElement>;
  label: string;
  onFocusAt: PointerEventHandler<HTMLVideoElement>;
}) {
  return (
    <video
      ref={ref}
      muted
      playsInline
      onPointerDown={onFocusAt}
      aria-label={label}
      style={{ width: "100%", borderRadius: 12 }}
    />
  );
}
