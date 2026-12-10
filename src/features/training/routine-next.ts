/**
 * A scheda's next sessione, not written anywhere (W-129 (24), Q-435 (a): «a scheda's box shows a
 * sessione done, not what it will ask next time» fixed): the voce `startSession` would make today,
 * as a day item with no serie — so the one reader of a sessione (`readSessionViews`,
 * `drawnAsScheda`) proposes its serie from his history, as the gym does when it opens. Pure.
 */
import type { DayItem } from "@/core/day/timeline";
import { kindRegistry } from "@/core/kinds/registry";

/** The key of «la prossima» in a scheda's row of sessioni; never a sessione's id. */
export const NEXT = "next";
/** No voce has it: the history's «all but this sessione» leaves nothing out. */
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
