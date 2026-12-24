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
      density="row"
      rail={false}
      {...(entry.score ? { expanded: open, moving, settled, onToggle: toggle } : {})}
    >
      {children}
    </Box>
  );
}
