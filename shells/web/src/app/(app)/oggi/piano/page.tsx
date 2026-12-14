/**
 * Today · Piano (PAT-97, proposal §42–§43): what repeats in every area — the same page as an
 * area's Piano. No days: every day lives in Today (his 15 Nov «in piano a questo punto è inutile
 * avere le giornate o cose simili»). An old link to a day here (`?giorno=`) opens that day in
 * Today.
 */
import { redirect } from "next/navigation";
import { PlanList } from "../../[area]/piano/plan-list";
import { oldDayLink } from "./old-day-link";

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<{ archiviati?: string | string[]; giorno?: string | string[] }>;
}) {
  const asked = await searchParams;
  const day = oldDayLink(asked.giorno);
  if (day) redirect(day);
  return <PlanList area="oggi" archived={asked.archiviati === "1"} />;
}
