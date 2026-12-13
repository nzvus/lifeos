"use client";
/**
 * «Chiudi la giornata» (S-T28, the boards' last button on Oggi): the person
 * says whether the food log is whole; E4 trusts a closed day's kcal by it.
 * Closed, it says how and can be reopened. A day closed whole is celebrated once, on its tap
 * (W-152, Q-488 (f)): the kit's `FestaTile`; «manca qualcosa» stays plain.
 */
import { useState, useTransition } from "react";
import { FestaTile as HolidayTile } from "@lifeos/kit";
import type { Closure } from "@/core/day";

const WORDS: Record<Closure, string> = {
  complete: "ho segnato tutto",
  partial: "manca qualcosa",
};

export function DayClose({
  closed,
  close,
}: {
  closed: Closure | null;
  close: (state: Closure | null) => Promise<boolean>;
}) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  // the tap that closed it whole, in this visit: the party plays once, never on a reload
  const [party, setParty] = useState(false);
  const [pending, start] = useTransition();
  const send = (state: Closure | null) =>
    start(async () => {
      const ok = await close(state).catch(() => false);
      setFailed(!ok);
      if (ok) setAsking(false);
      setParty(ok && state === "complete");
    });

  if (closed)
    return (
      // outside the rail: one full-width row of tiles (his §333, W-11, W-12; VIS-111)
      <div className="k-fillrow">
        {closed === "complete" ? (
          <HolidayTile go={party}>Giornata chiusa: {WORDS[closed]}</HolidayTile>
        ) : (
          <span className="k-infotile">Giornata chiusa: {WORDS[closed]}</span>
        )}
        <button
          type="button"
          className="k-btn act"
          disabled={pending}
          onClick={() => send(null)}
        >
          Riapri
        </button>
      </div>
    );
  return (
    <div className="k-stack g3">
      {asking ? (
        <>
          <span className="k-infotile">Il cibo di questa giornata è tutto qui?</span>
          <div className="k-fillrow">
            <button
              type="button"
              className="k-btn act do"
              disabled={pending}
              onClick={() => send("complete")}
            >
              Ho segnato tutto
            </button>
            <button
              type="button"
              className="k-btn act"
              disabled={pending}
              onClick={() => send("partial")}
            >
              Manca qualcosa
            </button>
          </div>
          <span className="k-infotile">
            Il dispendio si calcola dai giorni chiusi: uno con qualcosa in meno conta solo
            per quello che c&apos;è.
          </span>
        </>
      ) : (
        <div className="k-fillrow">
          <button type="button" className="k-btn act do" onClick={() => setAsking(true)}>
            Chiudi la giornata
          </button>
        </div>
      )}
      {failed && <span className="k-infotile">Non è stato salvato. Riprova.</span>}
    </div>
  );
}
