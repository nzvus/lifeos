"use client";
/**
 * GroundSlot — a session as the gym draws it, in a box (W-129 (23), PAT-108): its chips and its
 * card. While it is still read (`ground: null`) its place waits at the height the last one had
 * (PAT-71, W-251), so what is under it stands still when it comes — on the first opening, and
 * each time another session is picked. The height kept is the whole stack's it sits in: the score
 * under it comes with the same answer.
 */
import { useLayoutEffect, useRef } from "react";
import { LiveCard } from "./LiveCard";
import { LiveChips } from "./LiveRun";
import type { LiveGround } from "./PlanBox";

/** Per kind of box, the stack's last height; before the first, what they measure at 360 px. */
const last = new Map([
  ["exercise", 524],
  ["routine", 614],
]);

export function GroundSlot({
  kind,
  ground,
}: {
  kind: string;
  ground: LiveGround | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const stack = el?.parentElement;
    if (!el || !stack) return;
    if (ground) return void last.set(kind, stack.offsetHeight);
    const others = stack.offsetHeight - el.offsetHeight;
    el.style.height = Math.max(72, (last.get(kind) ?? 0) - others) + "px";
  });
  return ground ? (
    <div key="ground" ref={ref} className="k-liveground">
      {ground.chips && <LiveChips {...ground.chips} />}
      <LiveCard {...ground.card} steps={ground.steps} />
    </div>
  ) : (
    // a key of its own: the height it is given is not the ground's
    <div key="wait" ref={ref} className="k-skel card" aria-busy="true" />
  );
}
