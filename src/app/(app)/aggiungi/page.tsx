/**
 * ⊕ Aggiungi (V-02; capture.md §5–§6): one search on top (features/add),
 * at most eight ranked rows
 * (features/add/rank): today's planned items not done (one tap: done, at the
 * tick's time), what is usual at this hour, the routines most trained (start
 * now), the kinds of the last seven days (water in one tap), the last meals.
 * «Tutti i tipi» folds every door, grouped by family; «La ricerca non
 * trova?»: a new food, exercise or tracker.
 */
import { Box, F } from "@lifeos/kit";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { startGym } from "../palestra/actions";
import type { AddCandidate } from "@/features/add/rank";
import { tickPlanned, tripThenBack, waterNow } from "./rank-actions";
import { CaptureSheet } from "@/features/add/CaptureSheet";
import { readAdd } from "./add-data";

export default async function AddPage({
  searchParams,
}: {
  /** `area=`: opened from Corpo, Cibo, Mente or Soldi offers that area's kinds first (ADR-0059). */
  searchParams: Promise<{
    giorno?: string | string[];
    stato?: string | string[];
    area?: string | string[];
    ora?: string | string[];
  }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const v = await readAdd(db, owner, await searchParams);
  const { day, isToday, when, ranked, groups, doors, make, targets, back, meta } = v;
  const now = v.minute;
  const row = (c: Pick<AddCandidate, "key" | "entry" | "act">) =>
    c.act.type === "open" ? (
      <a key={c.key} href={c.act.href} className="k-plain">
        <Box entry={c.entry} density="row" rail={false} />
      </a>
    ) : (
      <form
        key={c.key}
        action={
          c.act.type === "done"
            ? tickPlanned.bind(null, c.act.id, day, isToday)
            : c.act.type === "pour"
              ? waterNow.bind(null, day, c.act.ml, isToday)
              : c.act.type === "along"
                ? tripThenBack.bind(null, c.act.routeId, day, isToday)
                : startGym.bind(null, c.act.routineId)
        }
      >
        <button type="submit" className="k-pick">
          <Box entry={c.entry} density="row" rail={false} />
        </button>
      </form>
    );
  return (
    <CaptureSheet targets={targets} hour={Math.floor(now / 60)} back={back} meta={meta}>
      {ranked.length > 0 && (
        <section className="k-section" aria-label="Per te">
          <h2>
            {when === null
              ? "Per te"
              : when === "previsto"
                ? "Da prevedere"
                : "Già fatto"}{" "}
            <span className="k-meta">{isToday ? F.time(now) : F.Day(day)}</span>
          </h2>
          <div className="k-stack g2">{ranked.map(row)}</div>
        </section>
      )}
      <details className="k-section k-fold" open={ranked.length === 0}>
        <summary>
          Tutti i tipi <span className="k-meta">{doors}</span>
        </summary>
        <div className="k-foldbody">
          {groups.map((g) => (
            <div key={g.name} className="k-stack g2">
              <h3 className="k-label">{g.name}</h3>
              <div className="k-grid">
                {g.rows.map((r) =>
                  r.act ? (
                    row(r)
                  ) : (
                    <a key={r.key} href={r.href} className="k-plain">
                      <Box entry={r.entry} density="row" rail={false} />
                    </a>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      </details>
      <section className="k-section" aria-label="Non trovi">
        <h2>La ricerca non trova?</h2>
        <div className="k-stack g2">
          {make.map((r) => (
            <a key={r.key} href={r.href} className="k-plain">
              <Box entry={r.entry} density="row" rail={false} />
            </a>
          ))}
        </div>
      </section>
    </CaptureSheet>
  );
}
