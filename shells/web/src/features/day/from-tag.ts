/**
 * A planned says where it comes from (PAT-97), as the first tile of its action row, opening it
 * (five-places §32; Q-180 (a)): the ciclo's step that holds its blocco («PPLCR · Legs»), else its
 * blocco. Put by hand, it says nothing (his 1 Dec «scritta fantasma»). Null for an entry that is not
 * a planned, or has no origin.
 */
import type { IsoDate } from "@lifeos/core/engines/time";
import { plan } from "@/i18n/plan";

type Step = {
  cycle: string;
  label: string;
  cycleId: string;
  blockIds: readonly string[];
};

export function fromTag(
  i: { status: string; blockId: string | null },
  cycles: readonly Step[] | undefined,
  date: IsoDate,
): { t: string; href: string } | null {
  if (i.status !== "planned") return null;
  const step = i.blockId
    ? cycles?.find((c) => c.blockIds.includes(i.blockId!))
    : undefined;
  if (step)
    return {
      t: step.cycle + " · " + step.label,
      href: "/oggi/ciclo/" + step.cycleId + "?giorno=" + date,
    };
  return i.blockId ? { t: plan.day.fromPlan, href: "/oggi/blocco/" + i.blockId } : null;
}
