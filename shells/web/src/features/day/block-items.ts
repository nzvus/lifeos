/**
 * features/day/block-items.ts — what the Piano still plans on a day (PL-40; change
 * 2026-11-07-piano): each blocco or ciclo step `core/plans` `dayBlocks` left (not yet covered by
 * an entry) as a planned row «dal piano», each opening the flow that makes its entry — the gym
 * for a routine, a type's sheet with its category and time — else the object's page: a meal's
 * (on today a meal blocco is already a planned with its tick, `writeDayPlan`; his Q-284 (a)). Today only from an hour ago on: a breakfast missed at 21:00 is
 * not a plan any more; one with no time stays, at the end of the day (PL-12). Pure.
 */
import { F, readRecurrence, recurrenceText, type BoxEntry } from "@lifeos/kit";
import type { DayPart } from "@lifeos/core/entries/day-part";
import { kindAgain, startOf, type PlanItem, type PlannedBlock } from "@lifeos/core/plans";
import { writesItself } from "@lifeos/core/plans/repeat-thing";
import { plan } from "@/i18n/plan";

export type PlanRow = BoxEntry & {
  id: string;
  minute: number;
  /** Its flow is the gym's: a play on its rail, as a session planned (Q-439 (a), PAT-15). */
  session?: true;
  /** A blocco of a kind: its ring logs it in place (`logPick`, W-42), no page. */
  block?: { id: string; kind: string; repeats?: true };
  /** Its repeat's, by its id («block:<id>»): taken out, it skips this day only (`repeat-row.ts`). */
  comesBack?: true;
  /** The part of the day it is for, when it has no hour (`repeat-row.ts` places it). */
  part?: DayPart;
};

/** Where a row with no time sits: the end of the day (PL-12). */
const UNTIMED_AT = 1439;

/** The flow that makes the entry of an object, by the entry kind it makes. */
const LOG_FLOW: Record<
  string,
  (p: { day: string; id: string; at: string | null }) => string
> = {
  session: () => "/palestra",
};

export function blockItems(p: {
  day: string;
  planned: readonly PlannedBlock[];
  /** The objects the blocchi and steps hold (name, catalog). */
  items: ReadonlyMap<string, PlanItem>;
  /** The day's boundary: a clock time before it is the day's night. */
  boundaryMin: number;
  /** The minute now when the day is today; null for a day to come. */
  nowMinute: number | null;
  /** An entry kind's family (its drawing) and name: the kind registry's. */
  familyOf: (kind: string) => string;
  kindName: (kind: string) => string;
  /** An object's family and page (its catalog type's hue and address, PAT-04). */
  objectOf: (catalog: string, id: string) => { fam: string; href: string } | null;
  /** A ciclo's name by id, for the ritmo's tag («PPLCR · Legs», proposal §32). */
  cycleName?: (cycleId: string) => string | undefined;
}): PlanRow[] {
  const w = plan.day;
  return p.planned
    .map((b) => ({ b, start: startOf(b, p.boundaryMin) }))
    .filter(
      ({ start }) => p.nowMinute === null || start === null || start >= p.nowMinute - 60,
    )
    .map(({ b, start }) => {
      const minute = start ?? UNTIMED_AT;
      const at = b.minute === null ? null : F.time(b.minute);
      const item = b.itemId ? p.items.get(b.itemId) : undefined;
      const object = item && b.itemId ? p.objectOf(item.catalog, b.itemId) : null;
      const own = b.block?.title ?? b.block?.name ?? "";
      const title = item?.name ?? (b.block?.kind ? own : (b.step?.label ?? own));
      const href =
        (b.itemId && LOG_FLOW[b.kind]?.({ day: p.day, id: b.itemId, at })) ??
        (b.block?.kind ? undefined : (object?.href ?? "/oggi/" + p.day));
      return {
        id: b.key,
        minute,
        fam: object?.fam ?? p.familyOf(b.kind),
        title,
        time: at ?? "—",
        // The ritmo it comes from, as a tag that opens it (his 15 Nov: «solo un tag… toccando
        // quel tag… puoi visualizzare e configurare»).
        pills: [
          b.step
            ? {
                t: [p.cycleName?.(b.step.cycleId), b.step.label]
                  .filter(Boolean)
                  .join(" · "),
                // the line and its time too: «Sposta questa volta» moves it (PL-43)
                href:
                  "/oggi/ciclo/" +
                  b.step.cycleId +
                  "?giorno=" +
                  p.day +
                  "&riga=" +
                  (b.block?.id ?? "step") +
                  (at ? "&ora=" + at : ""),
              }
            : b.block
              ? {
                  t:
                    recurrenceText(readRecurrence(JSON.stringify(b.block.recurrence))) ||
                    w.fromPlan,
                  href: "/oggi/blocco/" + b.block.id,
                }
              : { t: w.fromPlan },
        ],
        meta: [
          // The blocco's name when the row says its object («Cena» · COD al sauce).
          item && own !== item.name ? own : "",
          b.block?.kind && !item && p.kindName(b.block.kind) !== own
            ? p.kindName(b.block.kind)
            : "",
          b.durationMin ? F.hm(b.durationMin) : "",
        ]
          .filter(Boolean)
          .join(" · "),
        planned: true,
        ...(b.itemId && LOG_FLOW[b.kind] ? { session: true as const } : {}),
        ...(b.block?.kind && !href
          ? {
              block: {
                id: b.block.id,
                kind: b.block.kind,
                ...(b.block.lines || kindAgain(b.block)
                  ? { repeats: true as const }
                  : {}),
              },
            }
          : {}),
        // a ciclo's turn is skipped by its own key; what makes no entry has no day to skip
        ...(b.block && !b.step && (!item || writesItself(b.block, item.catalog))
          ? { comesBack: true as const }
          : {}),
        ...(b.part && b.minute === null ? { part: b.part } : {}),
        ...(href ? { href } : {}),
        hrefLabel: w.open(title),
      };
    });
}
