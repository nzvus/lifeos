"use client";
/**
 * The Box of any thing that opens in place (PAT-30 level 1, VIS-40; Deliver ③): the caller gives
 * the head and the doors its type's plan says (`core/engines/view/box.ts`), this holds the state —
 * open or shut, one door at a time — so every entry, object and goal opens the same way. A
 * tap anywhere opens it, its head closes it, «Apri» inside it leads to its page (PAT-30 level 2).
 * `MealBox` is this with a meal's doors.
 */
import { useState, type ComponentProps, type ReactNode } from "react";
import { useOpenMove } from "./leave";
import { Box, type BoxDoor, type BoxEntry } from "./Box";

/** How and where the Box sits: the same for every thing (a place passes these through). */
export type ThingBoxPlace = Pick<
  ComponentProps<typeof Box>,
  // what the Box says of them (`Box.tsx`); `lead` «shut»: a Library row (his 27 Nov)
  | "acts"
  | "verbs"
  | "lead"
  | "drawing"
  | "band"
  | "onRename"
  | "renameLabel"
  | "onTime"
  | "onTimeSave"
  | "railKey"
> & {
  /** Alone on its own page (PAT-30 level 2): open at first. */
  startOpen?: boolean;
  density?: "card" | "row";
  rail?: boolean;
  mode?: "compact" | "times";
  onRail?: () => void;
};

/**
 * The Library's row (PAT-110 the rows, his 4 Dec «perché non usi lo stesso codice?»): where a
 * list's `PlanBox` sits. One truth for the Library's boxes and `ShutBox`, so the two cannot drift.
 */
export const SHUT_ROW = {
  density: "row",
  rail: false,
  lead: "shut",
} as const satisfies ThingBoxPlace;

/**
 * A thing drawn as the Library's row shut (PAT-109, PAT-110; Q-291 (a)): what `PlanBox` gives
 * its `Box` at `SHUT_ROW` — the icon tile, the score in its cell — with no doors and no
 * toggle: the place takes the tap (the add logs it).
 */
export function ShutBox({ entry }: { entry: BoxEntry }) {
  return <Box entry={entry} {...SHUT_ROW} drawing doors={[]} />;
}

export function ThingBox({
  entry,
  doors,
  children,
  startOpen = false,
  density,
  rail = false,
  mode,
  onRail,
  acts,
  verbs,
  scoreElsewhere: scoreElsewhere = false,
  lead = true,
  drawing = false,
  band,
  onRename,
  renameLabel,
  onTime,
  onTimeSave,
  railKey,
}: ThingBoxPlace & {
  /** Open, the caller draws the score in its own zone (PlanBox). */
  scoreElsewhere?: boolean;
  entry: BoxEntry;
  /** Its level-1 doors, in its plan's order; «Voto» comes first from `entry.score`. */
  doors: BoxDoor[];
  /** Open, before the doors (a meal's four thin bars, a place's own actions). */
  children?: ReactNode;
}) {
  const { open, leaving, moved, settled, toggle } = useOpenMove(startOpen);
  // One door open at a time; a second tap on it shuts it («Oggi a livelli»).
  // what its sign means stands only where the sign itself was touched (PAT-115)
  const [told, setTold] = useState(false);
  const [door, setDoor] = useState<string | null>(null);
  return (
    <Box
      entry={entry}
      rail={rail}
      {...(density ? { density } : {})}
      {...(mode ? { mode } : {})}
      {...(onRail ? { onRail } : {})}
      {...(acts ? { acts } : {})}
      expanded={open}
      moving={leaving ? "out" : moved ? "in" : undefined}
      settled={settled}
      onToggle={toggle}
      told={told}
      onTouched={setTold}
      doors={doors}
      {...(verbs ? { verbs } : {})}
      door={door}
      onDoor={(k: string) => setDoor((d) => (d === k ? null : k))}
      scoreElsewhere={scoreElsewhere}
      lead={lead}
      drawing={drawing}
      {...(band ? { band } : {})}
      {...(onRename ? { onRename } : {})}
      {...(renameLabel ? { renameLabel } : {})}
      {...(onTime ? { onTime } : {})}
      {...(onTimeSave ? { onTimeSave } : {})}
      {...(railKey ? { railKey } : {})}
    >
      {children}
    </Box>
  );
}
