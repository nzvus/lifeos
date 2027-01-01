/**
 * Flag — whose the line it stands on is (W-271, W-284 (5); Q-696 (a), the fill): full, set by the
 * person; empty, worked out by the app. A band is a norm and has none; a line not known has none
 * either. The caller's box places it; `left`: it blows to the left, where the room is. What it
 * means is said by the tap of the thing it is in (PAT-115).
 */
import type { CSSProperties } from "react";

export function Flag({
  own,
  left = false,
  style,
}: {
  own: boolean;
  left?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      className={"k-flag" + (own ? " own" : "") + (left ? " left" : "")}
      style={style}
      aria-hidden="true"
    />
  );
}
