"use client";
/** A kit Box outside the timeline that opens on tap: its score's parts, when it has a score. */
import type { ReactNode } from "react";
import { Box, useOpenMove, type BoxEntry } from "@lifeos/kit";

export function OpenBox({ entry, children }: { entry: BoxEntry; children?: ReactNode }) {
  const { open, leaving, moved, settled, toggle } = useOpenMove();
  const moving = leaving ? "out" : moved ? "in" : undefined;
  return (
    <Box
      entry={entry}
      rail={false}
      {...(entry.score ? { expanded: open, moving, settled, onToggle: toggle } : {})}
    >
      {/* with nothing to hold it still has its place: the drawing behind stands by it */}
      {children ?? []}
    </Box>
  );
}
