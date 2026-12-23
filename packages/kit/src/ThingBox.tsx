"use client";
/**
 * The Box of any thing that opens in place (PAT-30 level 1, VIS-40; Deliver ③): the caller gives
 * the head and the doors its type's plan says (`core/engines/view/box.ts`), this holds the state —
 * open or shut, one door at a time — so every entry, object and goal opens the same way. A
 * tap anywhere opens it, its head closes it, «Apri» inside it leads to its page (PAT-30 level 2).
 * `MealBox` is this with a meal's doors.
 */
import { useState, type ReactNode } from "react";
import { useOpenMove } from "./leave";
import {
  Box,
  type BoxAct,
  type BoxBand,
  type BoxDoor,
  type BoxEntry,
  type RailKey,
} from "./Box";

/** How and where the Box sits: the same for every thing (a place passes these through). */
export type ThingBoxPlace = {
  /** Alone on its own page (PAT-30 level 2): open at first. */
  startOpen?: boolean;
  density?: "card" | "row";
  rail?: boolean;
  mode?: "compact" | "times";
  onRail?: () => void;
  acts?: BoxAct[];
  /** Open, the place's verbs on the doors' sideways row («Registra», «Cambia i cibi»). */
  verbs?: ReactNode;
  /** false: no icon in the head — a list of one type (his §178, VIS-30). */
  /** «shut»: the icon only while shut — a Library row (his 27 Nov). */
  lead?: boolean | "shut";
  /** Open, a band over the head: its moment and a tick (a day's meal, his §205). */
  band?: BoxBand;
  /** A long press on the title renames it (his §241 (e)): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  renameLabel?: string;
  /** A tap on the rail's time opens its clock (his §244, VIS-60). */
  onTime?: () => void;
  /** Its time typed where it stands on the rail, on a hold (W-251). */
  onTimeSave?: (time: string) => Promise<string | null>;
  /** A planned's key on its rail: tick or play (PAT-15). */
  railKey?: RailKey;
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
 * its `Box` at `SHUT_ROW` — in bands, the icon tile, the score in its cell — with no doors and no
 * toggle: the place takes the tap (the add logs it).
 */
export function ShutBox({ entry }: { entry: BoxEntry }) {
  return <Box entry={entry} {...SHUT_ROW} bands doors={[]} />;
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
  bands = false,
  lead = true,
  band,
  onRename,
  renameLabel,
  onTime,
  onTimeSave,
  railKey,
}: ThingBoxPlace & {
  /** Drawn in bands (his §169). */
  bands?: boolean;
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
      doors={doors}
      {...(verbs ? { verbs } : {})}
      door={door}
      onDoor={(k: string) => setDoor((d) => (d === k ? null : k))}
      scoreElsewhere={scoreElsewhere}
      bands={bands}
      lead={lead}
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
