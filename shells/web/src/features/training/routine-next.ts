/**
 * A routine's next session, not written anywhere (W-129 (24), Q-435 (a): «a scheda's box shows a
 * sessione done, not what it will ask next time» fixed): the entry `startSession` would make today,
 * as a day item with no set — so the one reader of a session (`readSessionViews`,
 * `drawnAsScheda`) proposes its set from his history, as the gym does when it opens. Pure.
 */
import type { DayItem } from "@lifeos/core/day/timeline";
import { kindRegistry } from "@lifeos/core/kinds/registry";

/** The key of «la prossima» in a routine's row of sessions; never a session's id. */
export const NEXT = "next";
/** No entry has it: the history's «all but this sessione» leaves nothing out. */
const NO_ID = "00000000-0000-4000-8000-000000000000";

const bare = (
  kind: DayItem["kind"],
  item: { id: string; name: string },
  children: DayItem[],
): DayItem => ({
  id: NO_ID,
  kind,
  family: kind.family,
  subcategory: null,
  status: "planned",
  start: null,
  end: null,
  minute: null,
  blockId: null,
  item: { ...item, drawing: {} },
  values: {},
  lines: [],
  children,
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "typed",
  confidence: "1",
  note: "",
});

export function nextSession(
  routine: {
    id: string;
    name: string;
    exercises: { exerciseId: string; name: string }[];
  },
  day: string,
): DayItem & { day: string } {
  const kinds = kindRegistry();
  return {
    ...bare(
      kinds.get("session"),
      routine,
      routine.exercises.map((e) =>
        bare(kinds.get("session_exercise"), { id: e.exerciseId, name: e.name }, []),
      ),
    ),
    day,
  };
}
